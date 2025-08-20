// pages/api/shift-assignments.js
import { DateTime } from "luxon";
import { getContainer } from "../../lib/cosmosClient";

const TZ = "America/New_York";
const DB_ID = process.env.DATABASE_ID || "shiftplanningdb";

// Try both possible containers for assignments and roster
const ASSIGNMENT_CONTAINERS = ["shift_assignments", "shiftAssignments_v2"];
const ROSTER_CONTAINERS = ["daily_roster", "roster_v2"];

// Helper: query every listed container for docs for a date
async function queryAll(database, containers, date) {
  const sql = {
    query: "SELECT * FROM c WHERE c.date = @d",
    parameters: [{ name: "@d", value: date }],
  };
  const results = [];
  for (const name of containers) {
    try {
      const cont = database.container(name);
      const { resources } = await cont.items
        .query(sql, { enableCrossPartitionQuery: true })
        .fetchAll();
      for (const doc of resources || []) {
        results.push({ container: name, doc });
      }
    } catch {
      // container might not exist; ignore
    }
  }
  return results;
}

// Prefer docs that actually have rows, and with underscore id
function pickBest(candidates) {
  if (!candidates.length) return null;

  const withData = candidates.filter(({ doc }) => {
    const len =
      (Array.isArray(doc.rows) ? doc.rows.length : 0) ||
      (Array.isArray(doc.assignments) ? doc.assignments.length : 0);
    return len > 0;
  });

  const pool = withData.length ? withData : candidates;

  pool.sort((a, b) => {
    const aId = a.doc?.id || "";
    const bId = b.doc?.id || "";
    const aScore = aId.startsWith("assignments_")
      ? 2
      : aId.startsWith("assignments-")
      ? 1
      : 0;
    const bScore = bId.startsWith("assignments_")
      ? 2
      : bId.startsWith("assignments-")
      ? 1
      : 0;
    return bScore - aScore;
  });

  return pool[0];
}

export default async function handler(req, res) {
  if (req.method !== "GET") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  try {
    const date =
      typeof req.query.date === "string" && req.query.date.length
        ? req.query.date
        : DateTime.now().setZone(TZ).toFormat("yyyy-LL-dd");

    const { database } = await getContainer(DB_ID);

    // 1) Look for an assignments doc
    const allAssignments = await queryAll(
      database,
      ASSIGNMENT_CONTAINERS,
      date
    );

    if (allAssignments.length) {
      const chosen = pickBest(allAssignments);
      const rows = Array.isArray(chosen.doc.rows)
        ? chosen.doc.rows
        : Array.isArray(chosen.doc.assignments)
        ? chosen.doc.assignments
        : [];
      return res
        .status(200)
        .json({ date, rows, containerUsed: chosen.container, seededFrom: null });
    }

    // 2) Seed from roster if no assignments doc exists
    const allRosters = await queryAll(database, ROSTER_CONTAINERS, date);
    if (!allRosters.length) {
      return res.status(200).json({
        date,
        rows: [],
        containerUsed: null,
        seededFrom: null,
        note: "No assignments or roster found.",
      });
    }

    // choose the best roster doc and build seed rows for assignments
    const rosterChoice = (() => {
      const withData = allRosters.filter(({ doc }) => {
        const len =
          (Array.isArray(doc.rows) ? doc.rows.length : 0) ||
          (Array.isArray(doc.roster) ? doc.roster.length : 0);
        return len > 0;
      });
      const pool = withData.length ? withData : allRosters;
      pool.sort((a, b) => {
        const aId = a.doc?.id || "";
        const bId = b.doc?.id || "";
        const aScore = aId.startsWith("roster_")
          ? 2
          : aId.startsWith("roster-")
          ? 1
          : 0;
        const bScore = bId.startsWith("roster_")
          ? 2
          : bId.startsWith("roster-")
          ? 1
          : 0;
        return bScore - aScore;
      });
      return pool[0];
    })();

    const rosterRows = Array.isArray(rosterChoice.doc.rows)
      ? rosterChoice.doc.rows
      : Array.isArray(rosterChoice.doc.roster)
      ? rosterChoice.doc.roster
      : [];

    const seed = rosterRows.map((r) => ({
      name: r.name || "",
      // add your assignment fields here; leaving blank defaults is safe
      assignment: "",
      area: "",
      notes: "",
    }));

    // Don’t write on GET; just return seed so the page shows names immediately
    return res.status(200).json({
      date,
      rows: seed,
      containerUsed: null,
      seededFrom: "roster",
    });
  } catch (e) {
    console.error("GET /api/shift-assignments error:", e);
    return res.status(500).json({ error: "Failed to read assignments" });
  }
}

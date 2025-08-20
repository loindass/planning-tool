// pages/api/roster.js
import { DateTime } from "luxon";
import { getContainer } from "../../lib/cosmosClient";

const TZ = "America/New_York";
const DB_ID = process.env.DATABASE_ID || "shiftplanningdb";
const CONTAINERS = ["daily_roster", "roster_v2"];

/** Same rules as the Daily Roster UI */
function hoursForRosterRow(a = {}) {
  let h = 6;
  if (a.earlyIn8) h += 2;
  if (a.earlyIn830) h += 1.5;
  if (a.earlyIn9) h += 1;
  if (a.lc1) h -= 3.3;
  if (a.lc2) h -= 1.5;
  if (a.lc3) h -= 0.9;
  if (a.lc4) h -= 0.3;
  if (a.nonStockFull) h -= 6;
  if (a.nonStockHalf) h -= 3;
  if (a.callOut) h = 0;
  return Math.max(0, Number(h.toFixed(2)));
}

async function fetchAllForDate(database, date) {
  const results = [];
  const sql = {
    query: "SELECT c.id, c.date, c.rows, c.roster, c.finalTotalHoursSummary FROM c WHERE c.date = @d",
    parameters: [{ name: "@d", value: date }],
  };
  for (const name of CONTAINERS) {
    try {
      const cont = database.container(name);
      const { resources } = await cont.items
        .query(sql, { enableCrossPartitionQuery: true })
        .fetchAll();
      for (const doc of resources || []) {
        results.push({ container: name, doc });
      }
    } catch {
      // container may not exist in this account, ignore
    }
  }
  return results;
}

function pickBest(docs) {
  if (!docs.length) return null;

  // Prefer any doc that actually has row data
  const withData = docs.filter(({ doc }) => {
    const len =
      (Array.isArray(doc.rows) ? doc.rows.length : 0) ||
      (Array.isArray(doc.roster) ? doc.roster.length : 0);
    return len > 0;
  });

  const pool = withData.length ? withData : docs;

  // Prefer underscore id, then dash id, else any
  pool.sort((a, b) => {
    const aId = a.doc?.id || "";
    const bId = b.doc?.id || "";
    const aScore = aId.startsWith("roster_") ? 2 : aId.startsWith("roster-") ? 1 : 0;
    const bScore = bId.startsWith("roster_") ? 2 : bId.startsWith("roster-") ? 1 : 0;
    return bScore - aScore; // highest first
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
    const all = await fetchAllForDate(database, date);

    if (!all.length) {
      // Return 200 with normalized empty shape so UIs don't error-toast
      return res.status(200).json({
        date,
        rows: [],
        finalTotalHoursSummary: 0,
        containerUsed: null,
        idUsed: null,
      });
    }

    const chosen = pickBest(all);

    const rows = Array.isArray(chosen.doc.rows)
      ? chosen.doc.rows
      : Array.isArray(chosen.doc.roster)
      ? chosen.doc.roster
      : [];

    // Prefer stored total if present; otherwise compute from rows
    const storedFinal = Number(chosen.doc?.finalTotalHoursSummary);
    const computedFinal = rows.reduce((s, r) => s + hoursForRosterRow(r), 0);
    const finalTotalHoursSummary = Number.isFinite(storedFinal) ? storedFinal : computedFinal;

    return res.status(200).json({
      date,
      rows,
      finalTotalHoursSummary,
      containerUsed: chosen.container,
      idUsed: chosen.doc?.id || null,
    });
  } catch (e) {
    console.error("GET /api/roster error:", e);
    return res.status(500).json({ error: "Failed to read roster" });
  }
}

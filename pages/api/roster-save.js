// pages/api/roster-save.js
import { getContainer } from "../../lib/cosmosClient";

const DB_ID = process.env.DATABASE_ID || "shiftplanningdb";
const PREFERRED_ROSTER = "daily_roster"; // new name
const FALLBACK_ROSTER  = "roster_v2";    // existing container
const SHIFTDATA        = "shiftData_v2";

async function getDb(databaseId) {
  // Your getContainer helper returns { database } in this codebase.
  const { database } = await getContainer(databaseId);
  return database;
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", ["POST"]);
    return res.status(405).end("Method Not Allowed");
  }

  try {
    const body = req.body || {};
    const date = typeof body.date === "string" ? body.date : null;
    if (!date) return res.status(400).json({ error: "Missing date in body" });

    // Accept either `rows` (new) or `roster` (legacy) from caller
    const rows = Array.isArray(body.rows)
      ? body.rows
      : Array.isArray(body.roster)
      ? body.roster
      : [];

    const finalTotalHoursSummary =
      typeof body.finalTotalHoursSummary === "number"
        ? body.finalTotalHoursSummary
        : rows.length * 6;

    const db = await getDb(DB_ID);

    // Try preferred container first; fall back to legacy if missing
    let rosterCont = db.container(PREFERRED_ROSTER);
    let containerUsed = PREFERRED_ROSTER;

    const rosterDoc = {
      id: body.id || `roster_${date}`,  // normalized underscore id
      date,
      siteId: body.siteId || "NH-01",
      rows,                             // normalized key
      finalTotalHoursSummary,
      version: body.version ?? 1,
      _ts: Date.now(),
    };

    try {
      await rosterCont.items.upsert(rosterDoc);
    } catch (err) {
      // If the preferred container doesn't exist, use the fallback
      const status = err?.code || err?.statusCode;
      const notFound = status === 404 || /Resource Not Found/i.test(String(err?.body || err?.message));
      if (!notFound) throw err;

      rosterCont = db.container(FALLBACK_ROSTER);
      containerUsed = FALLBACK_ROSTER;
      await rosterCont.items.upsert(rosterDoc);
    }

    // --- Backfill associate hours into shift data for the same date ---
    const shiftCont = db.container(SHIFTDATA);
    const { resources } = await shiftCont.items
      .query(
        {
          query: "SELECT * FROM c WHERE c.date = @d",
          parameters: [{ name: "@d", value: date }],
        },
        { enableCrossPartitionQuery: true }
      )
      .fetchAll();

    const existingSD =
      resources?.[0] ??
      {
        id: `shiftdata-${date}`,
        date,
        siteId: "NH-01",
        cph: {},
        bcph: {},
        workloadData: {},
        totals: {},
        version: 1,
      };

    const workload = Number(existingSD.totals?.workloadHours ?? 0);
    const assoc = Number(finalTotalHoursSummary ?? 0);

    const updatedSD = {
      ...existingSD,
      totals: {
        ...(existingSD.totals || {}),
        assocHours: assoc,
        workloadHours: workload,
        gap: assoc - workload,
      },
      _ts: Date.now(),
    };

    await shiftCont.items.upsert(updatedSD);

    return res.status(200).json({ ok: true, date, count: rows.length, containerUsed });
  } catch (e) {
    console.error("POST /api/roster-save failed:", e);
    return res.status(500).json({ error: "Failed to save roster", detail: String(e?.message || e) });
  }
}

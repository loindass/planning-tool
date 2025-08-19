// pages/api/roster-save.js
import { getContainer } from "../../lib/cosmosClient";
const DB_ID = process.env.DATABASE_ID || "shiftplanningdb";
const ROSTER = "roster_v2";
const SHIFTDATA = "shiftData_v2";

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", ["POST"]);
    return res.status(405).end("Method Not Allowed");
  }

  try {
    const { date, roster = [], finalTotalHoursSummary = 0 } = req.body || {};
    if (!date) return res.status(400).json({ error: "Missing date in body" });

    const { database } = await getContainer(DB_ID);
    const rosterCont = database.container(ROSTER);
    const shiftCont = database.container(SHIFTDATA);

    // Save roster for this date
    const doc = {
      id: `roster-${date}`,
      date,
      siteId: "NH-01",
      roster: Array.isArray(roster) ? roster : [],
      version: 1,
    };
    await rosterCont.items.upsert(doc);

    // Backfill associate hours onto this date’s shift data
    const { resources } = await shiftCont.items
      .query({
        query: "SELECT * FROM c WHERE c.date = @d",
        parameters: [{ name: "@d", value: date }],
      })
      .fetchAll();
    const sd = resources[0] ?? {
      id: `shiftdata-${date}`,
      date,
      siteId: "NH-01",
      cph: {},
      bcph: {},
      workloadData: {},
      totals: {},
      version: 1,
    };
    const workload = Number(sd.totals?.workloadHours ?? 0);
    const assoc = Number(finalTotalHoursSummary || 0);

    sd.totals = {
      ...(sd.totals || {}),
      assocHours: assoc,
      workloadHours: workload,
      gap: assoc - workload,
    };

    await shiftCont.items.upsert(sd);

    return res.status(200).json({ ok: true });
  } catch (e) {
    console.error("POST /api/roster-save failed:", e.message);
    return res.status(500).json({ error: "Failed to save roster" });
  }
}

// pages/api/roster-save.js
import { getContainer } from "../../lib/cosmosClient";

const DB_ID = process.env.DATABASE_ID || "shiftplanningdb";

// Write roster to both possible containers (compat)
const ROSTER_CONTAINERS = ["daily_roster", "roster_v2"];
// Update shift totals in either shift data container (compat)
const SHIFT_CONTAINERS = ["shiftData_v2", "shiftData"];

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", ["POST"]);
    return res.status(405).end("Method Not Allowed");
  }

  try {
    const body = req.body || {};
    const date = body.date;
    if (!date) return res.status(400).json({ error: "Missing date in body" });

    const siteId = body.siteId || "NH-01";

    // Accept both keys; normalize to rows
    const rows = Array.isArray(body.rows)
      ? body.rows
      : Array.isArray(body.roster)
      ? body.roster
      : [];

    // Use provided total if present; otherwise assume 6 hrs per associate
    const finalTotal = Number(
      body.finalTotalHoursSummary ?? rows.length * 6
    );

    const { database } = await getContainer(DB_ID);

    // --- 1) Save roster (both id styles, both containers) -------------------
    const wroteRoster = [];
    const rosterDocBase = {
      date,
      siteId,
      rows,          // new key
      roster: rows,  // legacy key for old readers
      version: 1,
      finalTotalHoursSummary: finalTotal,
    };
    const rosterIds = [`roster_${date}`, `roster-${date}`];

    for (const c of ROSTER_CONTAINERS) {
      try {
        const cont = database.container(c);
        for (const id of rosterIds) {
          await cont.items.upsert({ ...rosterDocBase, id });
          wroteRoster.push(`${c}:${id}`);
        }
      } catch {
        // container may not exist in this environment
      }
    }

    // --- 2) Backfill Shift Data totals.assocHours + gap ---------------------
    const wroteShift = [];
    const shiftIds = [`shiftdata_${date}`, `shiftdata-${date}`];

    for (const c of SHIFT_CONTAINERS) {
      try {
        const cont = database.container(c);

        // read existing doc by date (any id)
        const { resources } = await cont.items
          .query(
            {
              query: "SELECT * FROM c WHERE c.date = @d",
              parameters: [{ name: "@d", value: date }],
            },
            { enableCrossPartitionQuery: true }
          )
          .fetchAll();

        // start from existing or create a fresh one
        const base = resources?.[0] ?? {
          id: shiftIds[0], // will also write the dash variant below
          date,
          siteId,
          cph: {},
          bcph: {},
          workloadData: {},
          totals: {},
          version: 1,
        };

        const totals = base.totals || {};
        const workloadHours = Number(totals.workloadHours ?? 0);

        base.totals = {
          ...totals,
          assocHours: finalTotal,                // << set Associate Hours
          workloadHours,                        // keep existing workload if present
          gap: finalTotal - workloadHours,      // derive gap
        };

        // write both id styles for compatibility
        for (const id of shiftIds) {
          await cont.items.upsert({ ...base, id });
          wroteShift.push(`${c}:${id}`);
        }
      } catch {
        // container may not exist in this environment
      }
    }

    return res.status(200).json({
      ok: true,
      savedCount: rows.length,
      assocHours: finalTotal,
      wroteRoster,
      wroteShift,
    });
  } catch (e) {
    console.error("POST /api/roster-save failed:", e);
    return res.status(500).json({ error: "Failed to save roster" });
  }
}

// pages/api/shift-summary-save.js
const { getContainer } = require("../../lib/cosmosClient");

const DB_ID = process.env.DATABASE_ID || "shiftplanningdb";
const CONTAINER = "shift_summaries";

export default async function handler(req, res) {
  try {
    if (req.method !== "POST") return res.status(405).end();

    const doc = req.body || {};
    const date = String(doc.date || "");
    if (!date) return res.status(400).json({ error: "Missing date in body" });

    const { database } = await getContainer(DB_ID);

    // Pull Shift Data for the same day to fill derived stuff if the UI didn’t send it
    const { resources: sd } = await database
      .container("shiftData_v2")
      .items.query({
        query: "SELECT * FROM c WHERE c.date = @d",
        parameters: [{ name: "@d", value: date }],
      })
      .fetchNext();
    const shiftData = sd?.[0] || {};

    // Backfill totals from Shift Data if not provided
    const assoc =
      doc?.totals?.assocHours ??
      shiftData?.totals?.assocHours ??
      shiftData?.totalAssociateHours ??
      0;

    const workload =
      doc?.totals?.workloadHours ??
      shiftData?.totals?.workloadHours ??
      shiftData?.totalWorkLoadHours ??
      0;

    const gap = assoc - workload;

    // Backfill freight total from Shift Data if not provided
    const freight = shiftData?.freight || {};
    const freightTotal =
      (doc?.metrics?.totalVolume ??
        (freight.fdd || 0) +
          (freight.hdvc1 || 0) +
          (freight.hdvc2 || 0) +
          (freight.rdc1 || 0) +
          (freight.rdc2 || 0)) || 0;

    const payload = {
      id: doc.id || `summary-${date}`,
      date,
      siteId: doc.siteId || "NH-01",
      totals: { assocHours: assoc, workloadHours: workload, gap },
      metrics: {
        // callOutPercent is computed in the UI, but keep whatever is sent
        callOutPercent: doc?.metrics?.callOutPercent ?? 0,
        totalVolume: freightTotal,
      },
      notes: doc?.notes || { wins: "", opportunities: "", barriers: "", otherNotes: "" },
      selectedDepartmentsNotWorked: doc?.selectedDepartmentsNotWorked || [],
      version: doc?.version || 1,
    };

    const { resource } = await database.container(CONTAINER).items.upsert(payload);
    return res.status(200).json(resource);
  } catch (e) {
    console.error("[shift-summary-save POST]", e);
    return res.status(500).json({ error: e.message || "failed" });
  }
}

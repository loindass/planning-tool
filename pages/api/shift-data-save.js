/// pages/api/shift-data-save.js
import { CosmosClient } from "@azure/cosmos";

const endpoint   = process.env.COSMOS_DB_ENDPOINT;
const key        = process.env.COSMOS_DB_KEY;
const databaseId = process.env.COSMOS_DB_DATABASE_ID || process.env.DATABASE_ID || "shiftplanningdb";
const CONTAINER  = "shiftData_v2";
// If your roster lives elsewhere, tweak this name:
const ROSTER_CONTAINER = "roster_v2"; // or "roster" in your setup

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", ["POST"]);
    return res.status(405).end(`Method ${req.method} Not Allowed`);
  }

  try {
    const doc = req.body || {};
    const date = doc.date;
    if (!date) return res.status(400).json({ error: "Missing date in body" });
    if (!endpoint || !key) {
      return res.status(500).json({ error: "Cosmos DB env vars not set" });
    }

    const client = new CosmosClient({ endpoint, key });
    const db = client.database(databaseId);

    // If assoc hours absent, backfill from roster for that date (best effort)
    if (!Number.isFinite(Number(doc.totalAssociateHours))) {
      try {
        const { resources: ro } = await db
          .container(ROSTER_CONTAINER)
          .items.query({
            query: "SELECT TOP 1 * FROM c WHERE c.date = @d",
            parameters: [{ name: "@d", value: date }],
          })
          .fetchAll();
        const roster = ro?.[0];
        if (Number.isFinite(Number(roster?.finalTotalHoursSummary))) {
          doc.totalAssociateHours = Number(roster.finalTotalHoursSummary);
        }
      } catch {
        // ignore if roster container/name doesn’t exist
      }
    }

    // Derive & normalize totals
    const assoc = Number(doc.totalAssociateHours ?? 0) || 0;
    const work  = Number(doc.totalWorkLoadHours ?? 0) || 0;
    const gap   = assoc - work;

    doc.totalAssociateHours = assoc;
    doc.totalWorkLoadHours  = work;
    doc.associateHoursToWorkLoad = gap;

    doc.totals = {
      assocHours: assoc,
      workloadHours: work,
      gap,
    };

    // Ensure id/version
    doc.id = doc.id || `shiftdata-${date}`;
    doc.version = doc.version || 1;

    const { resource } = await db.container(CONTAINER).items.upsert(doc);
    return res.status(200).json(resource);
  } catch (e) {
    console.error("[/api/shift-data-save] error:", e);
    return res.status(500).json({ error: e.message || "shift-data-save failed" });
  }
}


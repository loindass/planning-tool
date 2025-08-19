// pages/api/shift-assignments-save.js
import { CosmosClient } from "@azure/cosmos";

const endpoint   = process.env.COSMOS_DB_ENDPOINT;
const key        = process.env.COSMOS_DB_KEY;
const databaseId = process.env.COSMOS_DB_DATABASE_ID || process.env.DATABASE_ID || "shiftplanningdb";

// Change this if your container is named differently (e.g. "shiftAssignments")
const ASSIGNMENTS_CONTAINER = process.env.SHIFT_ASSIGNMENTS_CONTAINER || "shiftAssignments_v2";

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", ["POST"]);
    return res.status(405).end(`Method ${req.method} Not Allowed`);
  }

  try {
    if (!endpoint || !key) return res.status(500).json({ error: "Cosmos DB env vars not set" });

    const { date, assignments, id, siteId, version } = req.body || {};
    if (!date) return res.status(400).json({ error: "Missing date in body" });
    if (!Array.isArray(assignments)) return res.status(400).json({ error: "assignments must be an array" });

    const client = new CosmosClient({ endpoint, key });
    const container = client.database(databaseId).container(ASSIGNMENTS_CONTAINER);

    const doc = {
      id: id || `assign-${date}`,
      date,
      siteId: siteId || "NH-01",
      assignments,
      version: version || 1,
    };

    const { resource } = await container.items.upsert(doc);
    return res.status(200).json(resource);
  } catch (e) {
    console.error("[/api/shift-assignments-save] error:", e);
    return res.status(500).json({ error: e.message || "shift-assignments-save failed" });
  }
}

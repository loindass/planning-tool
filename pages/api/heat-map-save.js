const { getContainer } = require("../../lib/cosmosClient");
const DB_ID = process.env.DATABASE_ID || "shiftplanningdb";
const CONTAINER = "heat_map_data_v2";

export default async function handler(req, res) {
  try {
    if (req.method !== "POST") return res.status(405).json({ error: "POST only" });
    const doc = req.body || {};
    if (!doc.date) return res.status(400).json({ error: "Missing 'date'" });
    doc.id = doc.id || `heatmap-${doc.date}`;
    delete doc._rid; delete doc._self; delete doc._etag; delete doc._attachments; delete doc._ts;
    const container = await getContainer(DB_ID, CONTAINER);
    const { resource } = await container.items.upsert(doc, { partitionKey: doc.date });
    res.status(200).json(resource);
  } catch (e) {
    console.error("heat-map-save error:", e);
    res.status(500).json({ error: e.message, code: e.code || null });
  }
}

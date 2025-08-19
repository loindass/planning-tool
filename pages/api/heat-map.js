const { getContainer } = require("../../lib/cosmosClient");
const DB_ID = process.env.DATABASE_ID || "shiftplanningdb";
const CONTAINER = "heat_map_data_v2";

export default async function handler(req, res) {
  try {
    const date = String(req.query.date || "").trim();
    if (!date) return res.status(400).json({ error: "date required (YYYY-MM-DD)" });
    const id = `heatmap-${date}`;
    const container = await getContainer(DB_ID, CONTAINER);
    try {
      const { resource } = await container.item(id, date).read();
      return res.status(200).json(resource ? [resource] : []);
    } catch (err) {
      if (err.code === 404) return res.status(200).json([]);
      console.error("Cosmos read error (heat-map):", err);
      return res.status(500).json({ error: err.message, code: err.code || null });
    }
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: e.message });
  }
}

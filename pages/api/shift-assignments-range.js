// pages/api/shift-assignments-range.js
const { getContainer } = require("../../lib/cosmosClient");

const DB_ID = process.env.DATABASE_ID || "shiftplanningdb";
const CONTAINER = "shiftAssignments_v2";

module.exports = async function handler(req, res) {
  try {
    const start = String(req.query.start || "").trim();
    const end = String(req.query.end || "").trim();
    if (!start || !end) return res.status(400).json({ error: "start and end required (YYYY-MM-DD)" });

    const siteId = req.query.siteId ? String(req.query.siteId) : null;
    const container = await getContainer(DB_ID, CONTAINER);

    const query = siteId
      ? {
          query: "SELECT * FROM c WHERE c.date >= @s AND c.date <= @e AND c.siteId = @siteId",
          parameters: [
            { name: "@s", value: start },
            { name: "@e", value: end },
            { name: "@siteId", value: siteId }
          ]
        }
      : {
          query: "SELECT * FROM c WHERE c.date >= @s AND c.date <= @e",
          parameters: [{ name: "@s", value: start }, { name: "@e", value: end }]
        };

    const { resources } = await container.items.query(query).fetchAll();
    res.status(200).json(resources);
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: e.message });
  }
};

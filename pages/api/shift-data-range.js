// pages/api/shift-data-range.js
const { getContainer } = require("../../lib/cosmosClient");

const DB_ID = process.env.DATABASE_ID || "shiftplanningdb";
const CONTAINER = "shiftData_v2";

module.exports = async function handler(req, res) {
  try {
    const start = String(req.query.start || "").trim();
    const end = String(req.query.end || "").trim();
    if (!start || !end) return res.status(400).json({ error: "start and end required (YYYY-MM-DD)" });

    const container = await getContainer(DB_ID, CONTAINER);
    const query = {
      query: "SELECT * FROM c WHERE c.date >= @s AND c.date <= @e",
      parameters: [
        { name: "@s", value: start },
        { name: "@e", value: end }
      ]
    };

    const { resources } = await container.items.query(query).fetchAll();
    res.status(200).json(resources);
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: e.message });
  }
};

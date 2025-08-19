// pages/api/shift-summary.js
const { getContainer } = require("../../lib/cosmosClient");

const DB_ID = process.env.DATABASE_ID || "shiftplanningdb";
const CONTAINER = "shift_summaries";

export default async function handler(req, res) {
  try {
    if (req.method !== "GET") return res.status(405).end();

    const date = String(req.query.date || "");
    if (!date) return res.status(400).json({ error: "Missing ?date=YYYY-MM-DD" });

    const { database } = await getContainer(DB_ID);
    const cont = database.container(CONTAINER);

    const { resources } = await cont.items
      .query({
        query: "SELECT * FROM c WHERE c.date = @d",
        parameters: [{ name: "@d", value: date }],
      })
      .fetchNext();

    return res.status(200).json(resources?.[0] || null);
  } catch (e) {
    console.error("[shift-summary GET]", e);
    return res.status(500).json({ error: e.message || "failed" });
  }
}

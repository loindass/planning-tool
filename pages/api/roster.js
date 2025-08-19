// pages/api/roster.js
import { getContainer } from "../../lib/cosmosClient";
const DB_ID = process.env.DATABASE_ID || "shiftplanningdb";
const CONTAINER = "roster_v2"; // use the container you created for per-day rosters

export default async function handler(req, res) {
  if (req.method !== "GET") {
    res.setHeader("Allow", ["GET"]);
    return res.status(405).end("Method Not Allowed");
  }

  try {
    const date = String(req.query.date || "").slice(0, 10);
    if (!date) return res.status(400).json({ error: "Missing ?date" });

    const { database } = await getContainer(DB_ID);
    const cont = database.container(CONTAINER);

    const { resources } = await cont.items
      .query({
        query: "SELECT * FROM c WHERE c.date = @d",
        parameters: [{ name: "@d", value: date }],
      })
      .fetchAll();

    return res.status(200).json(
      resources[0] ?? {
        id: `roster-${date}`,
        date,
        siteId: "NH-01",
        roster: [],
        version: 1,
      }
    );
  } catch (e) {
    console.error("GET /api/roster failed:", e.message);
    return res.status(500).json({ error: "Failed to load roster" });
  }
}

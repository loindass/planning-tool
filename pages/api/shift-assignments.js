// pages/api/shift-assignments.js
import { CosmosClient } from "@azure/cosmos";

const endpoint   = process.env.COSMOS_DB_ENDPOINT;
const key        = process.env.COSMOS_DB_KEY;
const databaseId = process.env.COSMOS_DB_DATABASE_ID || process.env.DATABASE_ID || "shiftplanningdb";
const ASSIGNMENTS_CONTAINER = process.env.SHIFT_ASSIGNMENTS_CONTAINER || "shiftAssignments_v2";

export default async function handler(req, res) {
  if (req.method !== "GET") {
    res.setHeader("Allow", ["GET"]);
    return res.status(405).end(`Method ${req.method} Not Allowed`);
  }

  try {
    const { date } = req.query;
    if (!date || typeof date !== "string") {
      return res.status(400).json({ error: "Missing ?date=YYYY-MM-DD" });
    }
    if (!endpoint || !key) return res.status(500).json({ error: "Cosmos DB env vars not set" });

    const client = new CosmosClient({ endpoint, key });
    const container = client.database(databaseId).container(ASSIGNMENTS_CONTAINER);

    const { resources } = await container.items
      .query({
        query: "SELECT TOP 1 * FROM c WHERE c.date = @d ORDER BY c._ts DESC",
        parameters: [{ name: "@d", value: date }],
      })
      .fetchAll();

    return res.status(200).json(resources[0] ?? []);
  } catch (e) {
    console.error("[/api/shift-assignments] error:", e);
    return res.status(500).json({ error: e.message || "Failed to fetch assignments" });
  }
}

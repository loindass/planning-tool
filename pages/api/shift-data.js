// pages/api/shift-data.js
import { CosmosClient } from "@azure/cosmos";

const endpoint   = process.env.COSMOS_DB_ENDPOINT;
const key        = process.env.COSMOS_DB_KEY;
const databaseId = process.env.COSMOS_DB_DATABASE_ID || process.env.DATABASE_ID || "shiftplanningdb";
const CONTAINER  = "shiftData_v2";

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
    if (!endpoint || !key) {
      return res.status(500).json({ error: "Cosmos DB env vars not set" });
    }

    const client = new CosmosClient({ endpoint, key });
    const container = client.database(databaseId).container(CONTAINER);

    const { resources } = await container.items
      .query({
        query:
          "SELECT TOP 1 * FROM c WHERE c.date = @d ORDER BY c._ts DESC",
        parameters: [{ name: "@d", value: date }],
      })
      .fetchAll();

    // Your UI can handle object OR array; return the object if found, else []
    return res.status(200).json(resources[0] ?? []);
  } catch (e) {
    console.error("[/api/shift-data] error:", e);
    return res.status(500).json({ error: e.message || "Failed to fetch shift data" });
  }
}

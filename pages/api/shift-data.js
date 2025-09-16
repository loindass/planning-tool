// pages/api/shift-data.js
import { CosmosClient } from "@azure/cosmos";

const ENDPOINT = process.env.COSMOSDB_ENDPOINT || process.env.COSMOS_DB_ENDPOINT;
const KEY      = process.env.COSMOSDB_KEY      || process.env.COSMOS_DB_KEY;
const DB_ID    = process.env.DATABASE_ID || process.env.COSMOS_DB_DATABASE_ID || "shiftplanningdb";

const NAME_CANDIDATES = [
  process.env.SHIFT_DATA_CONTAINER,    // preferred from env
  "shiftdata_v2",
  "shiftData_v2",
  "shift_data_v2",
  "shift_data",
].filter(Boolean);

function cors(res, methods="GET, OPTIONS") {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", methods);
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
}

const iso = (s) => {
  if (!s) return null;
  const d = String(s).slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(d) ? d : null;
};

async function pickContainer(db) {
  const tried = [];
  for (const name of NAME_CANDIDATES) {
    try { await db.container(name).read(); return db.container(name); }
    catch (e) { if (e?.code === 404) { tried.push(name); continue; } throw e; }
  }
  throw new Error(`No shift data container found. Tried: ${tried.join(", ")}`);
}

export default async function handler(req, res) {
  if (req.method === "OPTIONS") { cors(res); return res.status(200).end(); }
  if (req.method !== "GET")      { cors(res); return res.status(405).json({ error: "Method not allowed" }); }

  try {
    const date = iso(req.query.date);
    if (!date) return res.status(400).json({ error: "Missing/invalid date (YYYY-MM-DD)" });
    if (!ENDPOINT || !KEY) return res.status(500).json({ error: "Cosmos DB env vars not set" });

    const client    = new CosmosClient({ endpoint: ENDPOINT, key: KEY });
    const db        = client.database(DB_ID);
    const container = await pickContainer(db);

    // Fetch latest doc for that /date partition
    const { resources } = await container.items
      .query({
        query: "SELECT TOP 1 * FROM c WHERE c.date = @d ORDER BY c._ts DESC",
        parameters: [{ name: "@d", value: date }],
      }, { partitionKey: date })
      .fetchAll();

    cors(res);
    return res.status(200).json(resources?.[0] || null);
  } catch (e) {
    console.error("[/api/shift-data] error:", e);
    cors(res);
    return res.status(500).json({ error: e?.message || "shift-data failed" });
  }
}

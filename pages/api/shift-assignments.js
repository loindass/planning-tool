// pages/api/shift-assignments.js
import { CosmosClient } from "@azure/cosmos";

const ENDPOINT = process.env.COSMOSDB_ENDPOINT || process.env.COSMOS_DB_ENDPOINT;
const KEY      = process.env.COSMOSDB_KEY      || process.env.COSMOS_DB_KEY;
const DB_ID    = process.env.DATABASE_ID || process.env.COSMOS_DB_DATABASE_ID || "shiftplanningdb";

const ASSIGN_CANDS = [
  process.env.SHIFT_ASSIGN_CONTAINER,
  "shiftassignments_v2",
  "shiftAssignments_v2",
  "shift_assignments_v2",
  "shift_assignments",
  "assignments_v2",
].filter(Boolean);

const ROSTER_CANDS = [
  process.env.ROSTER_CONTAINER,
  "roster_v2",
  "roster",
].filter(Boolean);

function cors(res, methods = "GET, OPTIONS") {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", methods);
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
}

const iso = (s) => {
  if (!s) return null;
  const d = String(s).slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(d) ? d : null;
};

async function pick(db, names) {
  const tried = [];
  for (const n of names) {
    try { await db.container(n).read(); return db.container(n); }
    catch (e) { if (e?.code === 404) { tried.push(n); continue; } throw e; }
  }
  throw new Error(`No container found. Tried: ${tried.join(", ")}`);
}

export default async function handler(req, res) {
  if (req.method === "OPTIONS") { cors(res); return res.status(200).end(); }
  if (req.method !== "GET") { cors(res); return res.status(405).json({ error: "Method not allowed" }); }
  if (!ENDPOINT || !KEY) { cors(res); return res.status(500).json({ error: "Cosmos DB env vars not set" }); }

  try {
    const date = iso(req.query.date);
    if (!date) { cors(res); return res.status(400).json({ error: "Missing/invalid date (YYYY-MM-DD)" }); }

    const client = new CosmosClient({ endpoint: ENDPOINT, key: KEY });
    const db = client.database(DB_ID);

    // 1) Try to read saved assignments
    try {
      const c = await pick(db, ASSIGN_CANDS);
      const { resources } = await c.items.query({
        query: "SELECT TOP 1 * FROM c WHERE c.date = @d ORDER BY c._ts DESC",
        parameters: [{ name: "@d", value: date }],
      }, { partitionKey: date }).fetchAll();

      cors(res);
      return res.status(200).json(resources?.[0] || { date, rows: [] });
    } catch (e) {
      // fall through to roster seeding only if we truly couldn't find the container
      if (e?.message?.startsWith("No container found.")) {
        // Try to seed from roster (so the page still loads with names)
        try {
          const rC = await pick(db, ROSTER_CANDS);
          const { resources } = await rC.items.query({
            query: "SELECT TOP 1 * FROM c WHERE c.date = @d ORDER BY c._ts DESC",
            parameters: [{ name: "@d", value: date }],
          }, { partitionKey: date }).fetchAll();

          const roster = resources?.[0] || {};
          const rows = (Array.isArray(roster.rows) ? roster.rows :
                        Array.isArray(roster.roster) ? roster.roster : [])
            .map(r => ({ name: (r?.name || "").trim(), assignment1: "", assignment2: "", assignment3: "" }))
            .filter(r => r.name);

          cors(res);
          return res.status(200).json({ date, rows });
        } catch {
          cors(res);
          return res.status(200).json({ date, rows: [] });
        }
      }
      throw e;
    }
  } catch (e) {
    console.error("[/api/shift-assignments] error:", e);
    cors(res);
    // never block the page on NotFound
    return res.status(200).json({ date: iso(req.query.date) || null, rows: [] });
  }
}

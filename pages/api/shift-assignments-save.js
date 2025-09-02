// pages/api/shift-assignments-save.js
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

function cors(res, methods="POST, OPTIONS"){
  res.setHeader("Access-Control-Allow-Origin","*");
  res.setHeader("Access-Control-Allow-Methods", methods);
  res.setHeader("Access-Control-Allow-Headers","Content-Type");
}

const iso = (d)=> (d && /^\d{4}-\d{2}-\d{2}$/.test(String(d).slice(0,10))) ? String(d).slice(0,10) : null;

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
  if (req.method !== "POST") { cors(res); return res.status(405).json({ error: "Method not allowed" }); }
  if (!ENDPOINT || !KEY)   { cors(res); return res.status(500).json({ error: "Cosmos DB env vars not set" }); }

  try {
    const b = req.body || {};
    const date = iso(b.date);
    if (!date) { cors(res); return res.status(400).json({ error: "Missing/invalid date (YYYY-MM-DD)" }); }

    const client = new CosmosClient({ endpoint: ENDPOINT, key: KEY });
    const db = client.database(DB_ID);
    const c  = await pick(db, ASSIGN_CANDS);

    const normalized = Array.isArray(b.rows) ? b.rows :
                       Array.isArray(b.assignments) ? b.assignments.map(a => ({
                         name: a.associateName || a.name || "",
                         assignment1: a.primary || a.assignment1 || "",
                         assignment2: a.secondary || a.assignment2 || "",
                         assignment3: a.tertiary || a.assignment3 || "",
                       })) : [];

    const doc = {
      id: b.id || `assignments_${date}`,
      date,
      siteId: b.siteId || "NH-01",
      rows: normalized,
      version: b.version || 1,
      _updatedAt: new Date().toISOString(),
    };

    const { resource } = await c.items.upsert(doc, { partitionKey: date });
    cors(res);
    return res.status(200).json({ ok: true, id: resource.id, date: resource.date });
  } catch (e) {
    console.error("[/api/shift-assignments-save] error:", e);
    cors(res);
    return res.status(500).json({ error: e?.message || "assignments-save failed" });
  }
}

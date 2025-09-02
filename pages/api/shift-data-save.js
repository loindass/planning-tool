// pages/api/shift-data-save.js
import { CosmosClient } from "@azure/cosmos";

const ENDPOINT = process.env.COSMOSDB_ENDPOINT || process.env.COSMOS_DB_ENDPOINT;
const KEY      = process.env.COSMOSDB_KEY      || process.env.COSMOS_DB_KEY;
const DB_ID    = process.env.DATABASE_ID || process.env.COSMOS_DB_DATABASE_ID || "shiftplanningdb";

const NAME_CANDIDATES = [
  process.env.SHIFT_DATA_CONTAINER,
  "shiftdata_v2",
  "shiftData_v2",
  "shift_data_v2",
  "shift_data",
].filter(Boolean);

function cors(res, methods="POST, OPTIONS") {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", methods);
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
}

function iso(d) {
  if (!d || typeof d !== "string") return null;
  const m = d.trim().slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(m) ? m : null;
}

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
  if (req.method !== "POST")    { cors(res); return res.status(405).json({ error: "Method not allowed" }); }
  if (!ENDPOINT || !KEY)        { cors(res); return res.status(500).json({ error: "Cosmos DB env vars not set" }); }

  try {
    const body = req.body || {};
    const date = iso(body.date);
    if (!date) { cors(res); return res.status(400).json({ error: "Missing/invalid date (YYYY-MM-DD)" }); }

    const client    = new CosmosClient({ endpoint: ENDPOINT, key: KEY });
    const db        = client.database(DB_ID);
    const container = await pickContainer(db);

    // Normalize totals
    const assoc = Number(body.totalAssociateHours ?? body?.totals?.assocHours ?? 0) || 0;
    const work  = Number(body.totalWorkLoadHours  ?? body?.totals?.workloadHours ?? 0) || 0;

    const merged = {
      ...body,
      id: body.id || `shiftdata-${date}`,
      date,
      totals: { ...(body.totals || {}), assocHours: assoc, workloadHours: work, gap: assoc - work },
      totalAssociateHours: assoc,
      totalWorkLoadHours: work,
      _updatedAt: new Date().toISOString(),
      version: body.version || 1,
    };

    const { resource } = await container.items.upsert(merged, { partitionKey: date });
    cors(res);
    return res.status(200).json({ ok: true, id: resource.id, date: resource.date, updatedAt: resource._updatedAt });
  } catch (e) {
    console.error("[/api/shift-data-save] error:", e);
    cors(res);
    return res.status(500).json({ error: e?.message || "shift-data-save failed" });
  }
}

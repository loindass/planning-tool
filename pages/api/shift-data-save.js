// pages/api/shift-data-save.js
import { CosmosClient } from "@azure/cosmos";

const ENDPOINT =
  process.env.COSMOSDB_ENDPOINT || process.env.COSMOS_DB_ENDPOINT;
const KEY =
  process.env.COSMOSDB_KEY || process.env.COSMOS_DB_KEY;
const DB_ID =
  process.env.COSMOS_DB_DATABASE_ID || process.env.DATABASE_ID || "shiftplanningdb";

// MUST match the reader route. Set in .env.local: SHIFT_DATA_CONTAINER=shiftdata_v2
const CONTAINER = process.env.SHIFT_DATA_CONTAINER || "shiftdata_v2";

// Optional: if you backfill assoc hours from roster
const ROSTER_CONTAINER = process.env.ROSTER_CONTAINER || "roster_v2";

export default async function handler(req, res) {
  if (req.method === "OPTIONS") {
    cors(res, "POST, OPTIONS"); return res.status(200).end();
  }
  if (req.method !== "POST") {
    res.setHeader("Allow", ["POST", "OPTIONS"]);
    return res.status(405).json({ error: `Method ${req.method} Not Allowed` });
  }
  if (!ENDPOINT || !KEY) {
    return res.status(500).json({ error: "Cosmos DB env vars not set" });
  }

  try {
    const body = req.body || {};
    const date = normalizeISO(body.date);
    if (!date) return res.status(400).json({ error: "Missing/invalid date (YYYY-MM-DD)" });

    const client = new CosmosClient({ endpoint: ENDPOINT, key: KEY });
    const db = client.database(DB_ID);
    const container = db.container(CONTAINER);

    // Optionally backfill assoc hours from roster if missing
    if (!Number.isFinite(Number(body.totalAssociateHours))) {
      try {
        const { resources } = await db.container(ROSTER_CONTAINER).items.query({
          query: "SELECT TOP 1 c.finalTotalHoursSummary FROM c WHERE c.date = @d ORDER BY c._ts DESC",
          parameters: [{ name: "@d", value: date }],
        }, { partitionKey: date }).fetchAll();
        const hours = Number(resources?.[0]?.finalTotalHoursSummary);
        if (Number.isFinite(hours)) body.totalAssociateHours = hours;
      } catch { /* ignore if roster not present */ }
    }

    // Pull latest existing doc for this /date partition (id-agnostic)
    const { resources: existingList } = await container.items.query({
      query: "SELECT TOP 1 * FROM c WHERE c.date = @d ORDER BY c._ts DESC",
      parameters: [{ name: "@d", value: date }],
    }, { partitionKey: date }).fetchAll();

    const existing = existingList?.[0] || null;

    // Normalize totals
    const assoc = Number(body.totalAssociateHours ?? existing?.totalAssociateHours ?? 0) || 0;
    const work  = Number(body.totalWorkLoadHours  ?? existing?.totalWorkLoadHours  ?? 0) || 0;
    const gap   = assoc - work;

    // Merge (payload wins), keep id/date, recompute totals
    const merged = {
      ...(existing || {}),
      ...(body || {}),
      id: body.id || existing?.id || `shiftdata_${date}`,
      date,
      siteId: body.siteId || existing?.siteId || "NH-01",
      totalAssociateHours: assoc,
      totalWorkLoadHours: work,
      associateHoursToWorkLoad: gap,
      totals: {
        ...(existing?.totals || {}),
        ...(body?.totals || {}),
        assocHours: assoc,
        workloadHours: work,
        gap,
      },
      _updatedAt: new Date().toISOString(),
      version: existing?.version || body?.version || 1,
    };

    const { resource } = await container.items.upsert(merged, { partitionKey: date });
    cors(res, "POST");
    return res.status(200).json({ ok: true, id: resource.id, date: resource.date, updatedAt: resource._updatedAt });
  } catch (e) {
    console.error("[/api/shift-data-save] error:", e);
    return res.status(500).json({ error: e?.message || "shift-data-save failed" });
  }
}

/* helpers */
function normalizeISO(d) {
  if (!d || typeof d !== "string") return null;
  const m = d.trim().slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(m) ? m : null;
}
function cors(res, methods){ res.setHeader("Access-Control-Allow-Origin","*"); res.setHeader("Access-Control-Allow-Methods",methods); res.setHeader("Access-Control-Allow-Headers","Content-Type"); }

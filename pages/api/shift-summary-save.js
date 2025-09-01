// pages/api/shift-summary-save.js
import { CosmosClient } from "@azure/cosmos";

/* --- Env & constants --- */
const ENDPOINT =
  process.env.COSMOSDB_ENDPOINT || process.env.COSMOS_DB_ENDPOINT;
const KEY =
  process.env.COSMOSDB_KEY || process.env.COSMOS_DB_KEY;
const DB_ID =
  process.env.COSMOS_DB_DATABASE_ID || process.env.DATABASE_ID || "shiftplanningdb";

/** Optionally pin the container from .env.local:
 * SHIFT_SUMMARY_CONTAINER=shift_summaries_v2
 */
const PREFERRED = (process.env.SHIFT_SUMMARY_CONTAINER || "").trim();

/** Common container name candidates (first existing wins) */
const SUMMARY_CANDIDATES = [
  PREFERRED || null,
  "shift_summaries_v2",
  "shift_summaries",
  "shiftSummary_v2",
  "shift_summary_v2",
  "shiftsummaries_v2",
  "shift-summaries",
  "shift_summaries_range",
].filter(Boolean);

/* --- Helpers --- */
function cors(res, methods = "POST, OPTIONS") {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", methods);
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
}

function normalizeISO(d) {
  if (!d || typeof d !== "string") return null;
  const m = d.trim().slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(m) ? m : null;
}

async function pickContainer(client) {
  const db = client.database(DB_ID);
  const tried = [];
  for (const name of SUMMARY_CANDIDATES) {
    try {
      await db.container(name).read(); // 404 if container doesn't exist
      return db.container(name);
    } catch (e) {
      if (e?.code === 404) { tried.push(name); continue; }
      throw e;
    }
  }
  const err = new Error(`No shift-summary container found. Tried: ${tried.join(", ")}`);
  err.status = 500;
  throw err;
}

/* --- API --- */
export default async function handler(req, res) {
  if (req.method === "OPTIONS") {
    cors(res);
    return res.status(200).end();
  }
  if (req.method !== "POST") {
    cors(res);
    res.setHeader("Allow", "POST, OPTIONS");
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
    const container = await pickContainer(client);

    // Pull the most recent existing summary for this /date (if any)
    const { resources: existingList } = await container.items
      .query(
        {
          query: "SELECT TOP 1 * FROM c WHERE c.date = @d ORDER BY c._ts DESC",
          parameters: [{ name: "@d", value: date }],
        },
        { partitionKey: date }
      )
      .fetchAll();

    const existing = existingList?.[0] || null;

    // Compute/merge fields
    const totals = body.totals || {};
    const merged = {
      ...(existing || {}),
      ...(body || {}),
      id: body.id || existing?.id || `summary_${date}`,
      date,
      siteId: body.siteId || existing?.siteId || "NH-01",
      totals: {
        ...(existing?.totals || {}),
        ...(totals || {}),
      },
      metrics: {
        ...(existing?.metrics || {}),
        ...(body?.metrics || {}),
      },
      selectedDepartmentsNotWorked: Array.isArray(body?.selectedDepartmentsNotWorked)
        ? body.selectedDepartmentsNotWorked
        : (existing?.selectedDepartmentsNotWorked || []),
      notes: {
        ...(existing?.notes || { wins: "", opportunities: "", barriers: "", otherNotes: "" }),
        ...(body?.notes || {}),
      },
      version: existing?.version || body?.version || 1,
      _updatedAt: new Date().toISOString(),
    };

    // Upsert with correct partition key (/date)
    const { resource } = await container.items.upsert(merged, { partitionKey: date });

    cors(res, "POST");
    return res.status(200).json({
      ok: true,
      id: resource.id,
      date: resource.date,
      updatedAt: resource._updatedAt,
      containerUsed: container.id,
    });
  } catch (e) {
    console.error("[/api/shift-summary-save] error:", e);
    cors(res);
    return res.status(e.status || 500).json({ error: e.message || "shift-summary-save failed" });
  }
}

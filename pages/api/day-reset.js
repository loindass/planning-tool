// pages/api/day-reset.js
import { CosmosClient } from "@azure/cosmos";

/**
 * Robust env picking (supports both naming schemes you’ve used)
 */
const ENDPOINT =
  process.env.COSMOSDB_ENDPOINT || process.env.COSMOS_DB_ENDPOINT;
const KEY =
  process.env.COSMOSDB_KEY || process.env.COSMOS_DB_KEY;
const DB_ID =
  process.env.COSMOS_DB_DATABASE_ID || process.env.DATABASE_ID || "shiftplanningdb";

/**
 * Containers that store day-scoped docs (partitionKey = /date)
 * We include multiple candidates to tolerate small name differences.
 */
const CONTAINERS = [
  // shift data
  process.env.SHIFT_DATA_CONTAINER || "shiftdata_v2",
  "shift_data_v2",

  // roster
  process.env.ROSTER_CONTAINER || "roster_v2",

  // daily assignments
  process.env.SHIFT_ASSIGN_CONTAINER || "shiftassignments_v2",
  "shift_assignments_v2",

  // heat map
  process.env.HEATMAP_CONTAINER || "heat_map_data_v2",
  "heatmap_data_v2",

  // shift summary (try a few possibilities)
  process.env.SHIFT_SUMMARIES_CONTAINER || "shift_summaries_v2",
  "shiftsummaries_v2",
  "shiftsummaris_v2", // seen typo in earlier messages; include just in case
];

function cors(res, methods = "POST, OPTIONS") {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", methods);
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
}

function normalizeISO(d) {
  if (!d || typeof d !== "string") return null;
  const trimmed = d.trim().slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(trimmed) ? trimmed : null;
}

export default async function handler(req, res) {
  if (req.method === "OPTIONS") {
    cors(res);
    return res.status(200).end();
  }

  if (!ENDPOINT || !KEY) {
    return res.status(500).json({ error: "Cosmos DB env vars not set" });
  }

  // support POST body or GET query (handy for quick browser tests)
  const rawDate = req.method === "POST" ? req.body?.date : req.query?.date;
  const date = normalizeISO(rawDate);
  if (!date) {
    return res.status(400).json({ error: "Missing/invalid date (YYYY-MM-DD)" });
  }

  try {
    const client = new CosmosClient({ endpoint: ENDPOINT, key: KEY });
    const db = client.database(DB_ID);

    const results = {};
    for (const name of CONTAINERS) {
      if (!name) continue;
      try {
        const container = db.container(name);

        // Query ids for this partition (date)
        const { resources } = await container.items
          .query(
            {
              query: "SELECT c.id FROM c WHERE c.date = @d",
              parameters: [{ name: "@d", value: date }],
            },
            { partitionKey: date }
          )
          .fetchAll();

        let deleted = 0;
        for (const doc of resources || []) {
          try {
            await container.item(doc.id, date).delete();
            deleted++;
          } catch (e) {
            // ignore per-item delete errors; continue
          }
        }
        results[name] = { deleted, ok: true };
      } catch (e) {
        // Most common is 404 if the container doesn’t exist; just report and continue
        results[name] = { ok: false, error: e.message };
      }
    }

    cors(res, "POST, GET, OPTIONS");
    return res.status(200).json({ ok: true, date, results });
  } catch (e) {
    console.error("[/api/day-reset] error:", e);
    return res.status(500).json({ error: e.message || "day-reset failed" });
  }
}

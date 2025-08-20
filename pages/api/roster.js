// pages/api/roster.js
import { DateTime } from "luxon";
import { CosmosClient } from "@azure/cosmos";

const TZ = "America/New_York";
const DB_ID = process.env.DATABASE_ID || "shiftplanningdb";
const CONTAINERS = ["roster_v2", "daily_roster"]; // prefer v2 first

function pickBest(docs) {
  if (!docs.length) return null;

  // Prefer docs that actually have rows/roster data
  const withData = docs.filter(({ doc }) => {
    const len =
      (Array.isArray(doc?.rows) ? doc.rows.length : 0) ||
      (Array.isArray(doc?.roster) ? doc.roster.length : 0);
    return len > 0;
  });

  const pool = withData.length ? withData : docs;

  // Prefer underscore id e.g. "roster_YYYY-MM-DD", then dash "roster-..."
  pool.sort((a, b) => {
    const aId = a.doc?.id || "";
    const bId = b.doc?.id || "";
    const aScore = aId.startsWith("roster_") ? 2 : aId.startsWith("roster-") ? 1 : 0;
    const bScore = bId.startsWith("roster_") ? 2 : bId.startsWith("roster-") ? 1 : 0;
    return bScore - aScore;
  });

  return pool[0];
}

export default async function handler(req, res) {
  if (req.method !== "GET") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  // Validate env early so the error is obvious in prod
  const endpoint = process.env.COSMOSDB_ENDPOINT;
  const key = process.env.COSMOSDB_KEY;
  if (!endpoint || !key) {
    return res.status(500).json({
      error:
        "CosmosDB configuration missing. Ensure COSMOSDB_ENDPOINT and COSMOSDB_KEY are set in Azure Static Web App Application settings.",
      haveEndpoint: !!endpoint,
      haveKey: !!key,
      databaseId: DB_ID,
    });
  }

  try {
    const date =
      typeof req.query.date === "string" && req.query.date.length
        ? req.query.date
        : DateTime.now().setZone(TZ).toFormat("yyyy-LL-dd");

    const client = new CosmosClient({ endpoint, key });
    const database = client.database(DB_ID);

    // Query both containers
    const sql = {
      query: "SELECT c.id, c.date, c.rows, c.roster FROM c WHERE c.date = @d",
      parameters: [{ name: "@d", value: date }],
    };

    const found = [];
    for (const name of CONTAINERS) {
      try {
        const container = database.container(name);
        const { resources } = await container.items
          .query(sql, { enableCrossPartitionQuery: true })
          .fetchAll();
        for (const doc of resources || []) {
          found.push({ container: name, doc });
        }
      } catch (err) {
        // If container does not exist, just skip; include info for debugging
        if (err?.code === 404 || err?.message?.includes("NotFound")) {
          found.push({ container: name, error: "container_not_found" });
        } else {
          // Record the error so you can see it in prod responses
          found.push({
            container: name,
            error: "query_failed",
            message: err?.message || String(err),
          });
        }
      }
    }

    // Filter to real docs (ignore the diagnostic entries we pushed above)
    const docs = found.filter((x) => x.doc);

    if (!docs.length) {
      return res.status(404).json({
        error: `No roster found for ${date}`,
        date,
        databaseId: DB_ID,
        containersTried: CONTAINERS,
        diagnostics: found.filter((x) => !x.doc), // shows missing containers / query errors
        rows: [],
      });
    }

    const chosen = pickBest(docs);
    const rows = Array.isArray(chosen.doc.rows)
      ? chosen.doc.rows
      : Array.isArray(chosen.doc.roster)
      ? chosen.doc.roster
      : [];

    return res.status(200).json({
      date,
      rows,
      containerUsed: chosen.container,
      idUsed: chosen.doc?.id || null,
      candidates: docs.map((x) => ({ container: x.container, id: x.doc?.id || null })),
    });
  } catch (e) {
    console.error("GET /api/roster error:", e);
    return res.status(500).json({
      error: "Failed to read roster",
      message: e?.message || String(e),
    });
  }
}

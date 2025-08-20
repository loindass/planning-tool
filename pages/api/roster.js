// pages/api/roster.js
import { DateTime } from "luxon";
import { CosmosClient } from "@azure/cosmos";

const TZ = "America/New_York";
const DB_ID = process.env.DATABASE_ID || "shiftplanningdb";
// Prefer v2 first; fallback to legacy if present
const CONTAINERS = ["roster_v2", "daily_roster"];

function pickBest(docs) {
  if (!docs.length) return null;

  // Prefer docs that actually have data
  const withData = docs.filter(({ doc }) => {
    const len =
      (Array.isArray(doc?.rows) ? doc.rows.length : 0) ||
      (Array.isArray(doc?.roster) ? doc.roster.length : 0);
    return len > 0;
  });

  const pool = withData.length ? withData : docs;

  // Prefer underscore id "roster_YYYY-MM-DD", then dash "roster-..."
  pool.sort((a, b) => {
    const aId = a.doc?.id || "";
    const bId = b.doc?.id || "";
    const score = (id) => (id.startsWith("roster_") ? 2 : id.startsWith("roster-") ? 1 : 0);
    return score(bId) - score(aId);
  });

  return pool[0];
}

export default async function handler(req, res) {
  if (req.method !== "GET") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  // Make missing env super obvious in prod
  const endpoint = process.env.COSMOSDB_ENDPOINT;
  const key = process.env.COSMOSDB_KEY;
  if (!endpoint || !key) {
    return res.status(500).json({
      error:
        "CosmosDB configuration missing. Set COSMOSDB_ENDPOINT and COSMOSDB_KEY in the Static Web App environment (Production).",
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

    const sql = {
      query: "SELECT c.id, c.date, c.rows, c.roster, c.finalTotalHoursSummary FROM c WHERE c.date = @d",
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
        // record diagnostics, but keep going
        found.push({
          container: name,
          error:
            err?.code === 404 || err?.message?.includes("NotFound")
              ? "container_not_found"
              : "query_failed",
          message: err?.message || String(err),
        });
      }
    }

    const docs = found.filter((x) => x.doc);
    if (!docs.length) {
      return res.status(404).json({
        error: `No roster found for ${date}`,
        date,
        databaseId: DB_ID,
        containersTried: CONTAINERS,
        diagnostics: found.filter((x) => !x.doc),
        rows: [],
        finalTotalHoursSummary: 0,
      });
    }

    const chosen = pickBest(docs);
    const rows = Array.isArray(chosen.doc.rows)
      ? chosen.doc.rows
      : Array.isArray(chosen.doc.roster)
      ? chosen.doc.roster
      : [];

    // Derived conveniences for the UI
    const active = rows.filter((r) => (r?.name || "").trim() !== "");
    const callOuts = active.filter((r) => r.callOut);
    const finalTotalHoursSummary =
      Number(chosen.doc.finalTotalHoursSummary) ||
      0; // front-end expects this for Total Associate Hours backfill

    return res.status(200).json({
      date,
      rows,
      finalTotalHoursSummary,          // important for Shift Data backfill
      totalAssociates: active.length,
      callOutCount: callOuts.length,
      callOutNames: callOuts.map((r) => r.name).filter(Boolean),

      // debug/trace info (helpful in prod)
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

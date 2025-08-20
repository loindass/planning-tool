// pages/api/_diag-cosmos.js
import { CosmosClient } from "@azure/cosmos";

const DB_ID = process.env.DATABASE_ID || "shiftplanningdb";
const EXPECTED = ["roster_v2", "daily_roster", "shiftData_v2"];

export default async function handler(req, res) {
  try {
    const endpoint = process.env.COSMOSDB_ENDPOINT;
    const key = process.env.COSMOSDB_KEY;

    if (!endpoint || !key) {
      return res.status(500).json({
        ok: false,
        issue: "missing_env",
        haveEndpoint: !!endpoint,
        haveKey: !!key,
        note: "Set COSMOSDB_ENDPOINT and COSMOSDB_KEY in SWA Application settings.",
      });
    }

    const client = new CosmosClient({ endpoint, key });
    const db = client.database(DB_ID);

    // list containers
    const { resources: containers } = await db.containers.readAll().fetchAll();
    const containerNames = containers.map((c) => c.id);

    const missing = EXPECTED.filter((name) => !containerNames.includes(name));

    return res.status(200).json({
      ok: true,
      databaseId: DB_ID,
      containers: containerNames,
      expectedMissing: missing,
    });
  } catch (e) {
    return res.status(500).json({
      ok: false,
      issue: "exception",
      message: e?.message || String(e),
    });
  }
}

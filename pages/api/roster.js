// pages/api/roster-save.js
import { CosmosClient } from '@azure/cosmos';

const DB_ID = process.env.DATABASE_ID || 'shiftplanningdb';
const CONTAINER = 'roster_v2'; // <-- write where Daily Roster reads from

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const endpoint = process.env.COSMOSDB_ENDPOINT;
  const key = process.env.COSMOSDB_KEY;
  if (!endpoint || !key) {
    return res.status(500).json({
      error:
        'CosmosDB configuration missing. Set COSMOSDB_ENDPOINT and COSMOSDB_KEY in Static Web App → Configuration → Application settings.',
      haveEndpoint: !!endpoint,
      haveKey: !!key,
      databaseId: DB_ID,
    });
  }

  try {
    const { id, date, rows, siteId, finalTotalHoursSummary, version } = req.body || {};
    if (!date || !Array.isArray(rows)) {
      return res.status(400).json({ error: 'Missing required fields: date (string) and rows (array)' });
    }

    const client = new CosmosClient({ endpoint, key });
    const database = client.database(DB_ID);
    const container = database.container(CONTAINER);

    // Build the document in the normalized shape Daily Roster expects
    const doc = {
      id: id || `roster_${date}`,               // e.g. roster_2025-08-20
      date,                                     // partition key value (/date)
      siteId: siteId || 'NH-01',
      rows,                                     // normalized key (not "roster")
      finalTotalHoursSummary:
        Number.isFinite(Number(finalTotalHoursSummary))
          ? Number(finalTotalHoursSummary)
          : rows.length * 6,                    // safe default
      version: version || 1,
      _updatedAt: new Date().toISOString(),
    };

    // IMPORTANT: pass the partition key (date)
    const { resource } = await container.items.upsert(doc, { partitionKey: date });

    return res.status(200).json({
      ok: true,
      id: resource.id,
      container: CONTAINER,
      date,
      count: rows.length,
    });
  } catch (e) {
    console.error('POST /api/roster-save error:', e);
    return res.status(500).json({ error: 'Failed to save roster', message: e?.message || String(e) });
  }
}

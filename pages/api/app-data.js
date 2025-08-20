// pages/api/app-data.js
import { CosmosClient } from '@azure/cosmos';

const DB_ID = process.env.DATABASE_ID || 'shiftplanningdb';
const CONTAINER = 'app_data';
const DOC_ID = 'schedule_templates';

export default async function handler(req, res) {
  const endpoint = process.env.COSMOSDB_ENDPOINT;
  const key = process.env.COSMOSDB_KEY;
  if (!endpoint || !key) {
    return res.status(500).json({
      error: 'Cosmos settings missing (COSMOSDB_ENDPOINT/COSMOSDB_KEY).',
      haveEndpoint: !!endpoint,
      haveKey: !!key,
    });
  }

  try {
    const client = new CosmosClient({ endpoint, key });
    const db = client.database(DB_ID);
    const container = db.container(CONTAINER);

    if (req.method === 'GET') {
      // Return templates doc if it exists; otherwise empty object
      try {
        const { resource } = await container.item(DOC_ID, DOC_ID).read();
        return res.status(200).json(resource || {});
      } catch {
        return res.status(200).json({});
      }
    }

    if (req.method === 'POST') {
      const { type, data } = req.body || {};
      if (type === 'schedule') {
        const doc = {
          id: DOC_ID,
          partition: DOC_ID,   // simple logical partition
          scheduleData: data || {},
          _updatedAt: new Date().toISOString(),
        };
        const { resource } = await container.items.upsert(doc, { partitionKey: DOC_ID });
        return res.status(200).json({ ok: true, id: resource.id });
      }

      if (type === 'reset_all_data') {
        // your existing reset flow may do more; keep if you already have one
        return res.status(200).json({ ok: true });
      }

      return res.status(400).json({ error: 'Unknown POST type' });
    }

    if (req.method === 'OPTIONS') {
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
      return res.status(200).end();
    }

    return res.status(405).json({ error: 'Method not allowed' });
  } catch (e) {
    console.error('app-data error:', e);
    return res.status(500).json({ error: 'Failed to handle app-data', message: e?.message || String(e) });
  }
}

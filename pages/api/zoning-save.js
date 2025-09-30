//pages/api/zoning-save.js

import { CosmosClient } from '@azure/cosmos';

const DB_ID     = process.env.DATABASE_ID || process.env.COSMOS_DB_DATABASE_ID || 'shiftplanningdb';
const ENDPOINT  = process.env.COSMOSDB_ENDPOINT || process.env.COSMOS_DB_ENDPOINT;
const KEY       = process.env.COSMOSDB_KEY || process.env.COSMOS_DB_KEY;
const CONTAINER = process.env.ZONING_CONTAINER || 'zoning';   // << zoning container (PK: /date)

const client = new CosmosClient({ endpoint: ENDPOINT, key: KEY });
const getContainer = () => client.database(DB_ID).container(CONTAINER);

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Use POST' });

  try {
    const {
      date,
      siteId = 'NH-01',
      minutesAvailable = 0,
      minutesPerAisle = 0,
      crewAvailable = 0,
      zones = [],
    } = req.body || {};

    if (!date) return res.status(400).json({ error: 'Missing date' });

    const doc = {
      id: `zoning_${date}`,
      type: 'zoning',
      date,                 // <-- matches partition key path /date
      siteId,
      minutesAvailable: Number(minutesAvailable) || 0,
      minutesPerAisle: Number(minutesPerAisle) || 0,
      crewAvailable: Number(crewAvailable) || 0,
      zones: (Array.isArray(zones) ? zones : []),
      version: 1,
      updatedAt: new Date().toISOString(),
    };

    const container = getContainer();
    // PK is inferred from doc.date; no need to pass options
    await container.items.upsert(doc);

    res.status(200).json({ ok: true, id: doc.id });
  } catch (e) {
    console.error('zoning-save POST error', e);
    res.status(500).json({ error: 'Failed to save zoning map.' });
  }
}

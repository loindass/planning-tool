// pages/api/zoning.js

import { CosmosClient } from '@azure/cosmos';

const DB_ID     = process.env.DATABASE_ID || process.env.COSMOS_DB_DATABASE_ID || 'shiftplanningdb';
const ENDPOINT  = process.env.COSMOSDB_ENDPOINT || process.env.COSMOS_DB_ENDPOINT;
const KEY       = process.env.COSMOSDB_KEY || process.env.COSMOS_DB_KEY;
const CONTAINER = process.env.ZONING_CONTAINER || 'zoning';   // << zoning container (PK: /date)

const client = new CosmosClient({ endpoint: ENDPOINT, key: KEY });
const getContainer = () => client.database(DB_ID).container(CONTAINER);

export default async function handler(req, res) {
  try {
    const { date } = req.query;
    if (!date) return res.status(400).json({ error: 'Missing ?date' });

    const container = getContainer();
    const id = `zoning_${date}`;

    try {
      // second arg must be the PK value (date), because PK is /date
      const { resource } = await container.item(id, date).read();
      return res.status(200).json(resource || null);
    } catch {
      return res.status(200).json(null); // not found is OK
    }
  } catch (e) {
    console.error('zoning GET error', e);
    return res.status(500).json({ error: 'Failed to load zoning map.' });
  }
}

// pages/api/roster.js
import { CosmosClient } from '@azure/cosmos';
import cors from './_util/cors';

const DB_ID     = process.env.DATABASE_ID || process.env.COSMOS_DB_DATABASE_ID || 'shiftplanningdb';
const ENDPOINT  = process.env.COSMOSDB_ENDPOINT || process.env.COSMOS_DB_ENDPOINT;
const KEY       = process.env.COSMOSDB_KEY || process.env.COSMOS_DB_KEY;
const CONTAINER = process.env.ROSTER_CONTAINER || 'roster_v2';

export default async function handler(req, res) {
  if (req.method === 'OPTIONS') { cors(res, 'GET, OPTIONS'); return res.status(200).end(); }
  if (req.method !== 'GET')     { res.setHeader('Allow', ['GET','OPTIONS']); return res.status(405).json({ error:'Method Not Allowed' }); }
  if (!ENDPOINT || !KEY) {
    const fallbackDate = normalizeISO(Array.isArray(req.query?.date) ? req.query.date[0] : req.query?.date);
    cors(res, 'GET');
    return res.status(200).json({
      id: `roster_${fallbackDate}`,
      date: fallbackDate,
      siteId: 'NH-01',
      rows: [],
      finalTotalHoursSummary: 0,
      version: 1,
      containerUsed: 'local-dev-mock',
    });
  }

  const date = normalizeISO(Array.isArray(req.query?.date) ? req.query.date[0] : req.query?.date);
  const id   = `roster_${date}`;

  try {
    const client = new CosmosClient({ endpoint: ENDPOINT, key: KEY });
    const container = client.database(DB_ID).container(CONTAINER);

    try {
      const { resource } = await container.item(id, date).read(); // id + partitionKey (/date)
      cors(res, 'GET'); 
      return res.status(200).json(resource);
    } catch (e) {
      if (e?.code !== 404) throw e;
      cors(res, 'GET');
      return res.status(200).json({ id, date, siteId: 'NH-01', rows: [], finalTotalHoursSummary: 0, version: 1 });
    }
  } catch (e) {
    console.error('GET /api/roster error:', e);
    return res.status(500).json({ error: 'Failed to load roster', message: e?.message || String(e) });
  }
}

function normalizeISO(d){ 
  if (!d) return new Date().toISOString().slice(0,10);
  const t = new Date(d); 
  return Number.isNaN(+t) ? new Date().toISOString().slice(0,10) : d.slice(0,10);
}

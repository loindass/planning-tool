// pages/api/roster-save.js
import { CosmosClient } from '@azure/cosmos';

const DB_ID     = process.env.DATABASE_ID || process.env.COSMOS_DB_DATABASE_ID || 'shiftplanningdb';
const ENDPOINT  = process.env.COSMOSDB_ENDPOINT || process.env.COSMOS_DB_ENDPOINT;
const KEY       = process.env.COSMOSDB_KEY || process.env.COSMOS_DB_KEY;
const CONTAINER = process.env.ROSTER_CONTAINER || 'roster_v2';

export default async function handler(req, res) {
  if (req.method === 'OPTIONS') { cors(res, 'POST, OPTIONS'); return res.status(200).end(); }
  if (req.method !== 'POST')     { res.setHeader('Allow', ['POST','OPTIONS']); return res.status(405).json({ error:'Method Not Allowed' }); }
  if (!ENDPOINT || !KEY)         { return res.status(500).json({ error:'CosmosDB configuration missing.' }); }

  try {
    const { id, date, rows = [], siteId, finalTotalHoursSummary, version } = req.body || {};
    if (!date) return res.status(400).json({ error: 'Missing required field: date (YYYY-MM-DD).' });

    const docId = id || `roster_${date}`; // any id is fine; PK is /date
    const doc = {
      id: docId,
      date,                                        // <-- PK value
      siteId: siteId || 'NH-01',
      rows: Array.isArray(rows) ? rows : [],
      finalTotalHoursSummary: Number.isFinite(+finalTotalHoursSummary) ? +finalTotalHoursSummary : rows.length * 6,
      version: version || 1,
      _updatedAt: new Date().toISOString(),
    };

    const client = new CosmosClient({ endpoint: ENDPOINT, key: KEY });
    const container = client.database(DB_ID).container(CONTAINER);

    const { resource } = await container.items.upsert(doc, { partitionKey: date }); // <-- use /date
    cors(res, 'POST');
    return res.status(200).json({ ok: true, id: resource.id, date: resource.date });
  } catch (e) {
    console.error('POST /api/roster-save error:', e);
    return res.status(500).json({ error: 'Failed to save roster', message: e?.message || String(e) });
  }
}

function cors(res, methods='GET'){ 
  res.setHeader('Access-Control-Allow-Origin','*'); 
  res.setHeader('Access-Control-Allow-Methods',methods); 
  res.setHeader('Access-Control-Allow-Headers','Content-Type'); 
}

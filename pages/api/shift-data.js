// pages/api/shift-data.js
import { CosmosClient } from '@azure/cosmos';

const DB_ID =
  process.env.DATABASE_ID ||
  process.env.COSMOS_DB_DATABASE_ID ||
  'shiftplanningdb';

const ENDPOINT =
  process.env.COSMOSDB_ENDPOINT ||
  process.env.COSMOS_DB_ENDPOINT;

const KEY =
  process.env.COSMOSDB_KEY ||
  process.env.COSMOS_DB_KEY;

// We’ll auto-detect the correct container.
const DATA_CANDIDATES = [
  process.env.SHIFT_DATA_CONTAINER,   // optional override via .env.local
  'shiftdata_v2',
  'shift_data_v2',
  'shift_data',
].filter(Boolean);

const SITE_ID = 'NH-01';

export default async function handler(req, res) {
  if (req.method === 'OPTIONS') return cors(res, 'GET, OPTIONS');
  if (req.method !== 'GET') {
    res.setHeader('Allow', ['GET', 'OPTIONS']);
    return res.status(405).json({ error: 'Method Not Allowed' });
  }
  if (!ENDPOINT || !KEY) {
    return res.status(500).json({ error: 'CosmosDB configuration missing.' });
  }

  const date = normISO(Array.isArray(req.query?.date) ? req.query.date[0] : req.query?.date);

  try {
    const client = new CosmosClient({ endpoint: ENDPOINT, key: KEY });
    const db = client.database(DB_ID);
    const container = await pickContainer(db, DATA_CANDIDATES, 'shift data');

    const querySpec = {
      query: `
        SELECT TOP 1 * FROM c
        WHERE c.date = @date
        ORDER BY c._updatedAt DESC
      `,
      parameters: [{ name: '@date', value: date }],
    };

    const { resources } = await container.items.query(querySpec, { partitionKey: date }).fetchAll();
    const doc = resources?.[0] ?? defaultData(date);

    cors(res, 'GET');
    return res.status(200).json(doc);
  } catch (e) {
    console.error('GET /api/shift-data error:', e);
    return res.status(500).json({
      error: 'Failed to load shift data',
      message: e?.message || String(e),
    });
  }
}

/* helpers */
function defaultData(date){
  return {
    id:`shiftdata_${date}`,
    date,
    siteId: SITE_ID,
    totals:{ assocHours:0, workloadHours:0, gap:0 },
    workloadData:{},
    freight:{},
    departments:[],
    totalAssociateHours:0,
    totalWorkLoadHours:0,
    version:1,
    _updatedAt:new Date().toISOString()
  };
}
function normISO(d){ if(!d) return new Date().toISOString().slice(0,10); const t=new Date(d); return Number.isNaN(+t)?new Date().toISOString().slice(0,10):d.slice(0,10); }
async function pickContainer(db, names, label){
  const tried = [];
  for (const name of names) {
    try { await db.container(name).read(); return db.container(name); }
    catch (e) { if (e?.code === 404) { tried.push(name); continue; } throw e; }
  }
  throw new Error(`No ${label} container found. Tried: ${tried.join(', ')}`);
}
function cors(res, methods){
  res.setHeader('Access-Control-Allow-Origin','*');
  res.setHeader('Access-Control-Allow-Methods',methods);
  res.setHeader('Access-Control-Allow-Headers','Content-Type');
  return res.status(200).end();
}

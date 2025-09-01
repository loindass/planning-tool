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

// Pin the container name (exact ID in Cosmos)
const CONTAINER = process.env.SHIFT_DATA_CONTAINER || 'shiftdata_v2';

export default async function handler(req, res){
  if (req.method === 'OPTIONS') { cors(res,'GET, OPTIONS'); return res.status(200).end(); }
  if (req.method !== 'GET') { res.setHeader('Allow',['GET','OPTIONS']); return res.status(405).json({ error:'Method Not Allowed' }); }
  if (!ENDPOINT || !KEY) return res.status(500).json({ error:'CosmosDB configuration missing.' });

  const date = normISO(Array.isArray(req.query?.date) ? req.query.date[0] : req.query?.date);

  try {
    const client = new CosmosClient({ endpoint: ENDPOINT, key: KEY });
    const container = client.database(DB_ID).container(CONTAINER);

    const querySpec = {
      query: `
        SELECT TOP 1 * FROM c
        WHERE c.date = @date
        ORDER BY c._ts DESC
      `,
      parameters: [{ name: '@date', value: date }],
    };

    const { resources } = await container.items.query(querySpec, { partitionKey: date }).fetchAll();
    const raw = resources?.[0] ?? defaultDoc(date);
    const doc = normalizeDoc(raw);

    cors(res,'GET'); 
    return res.status(200).json(doc);
  } catch(e){
    console.error('GET /api/shift-data error:', e);
    return res.status(500).json({ error:'Failed to load shift data', message:e?.message || String(e) });
  }
}

/* ---------- helpers ---------- */
function defaultDoc(date){
  return {
    id:`shiftdata_${date}`,
    date,
    siteId: 'NH-01',
    totals:{ assocHours:0, workloadHours:0, gap:0 },
    workloadData:{},
    freight:{},      // e.g. fdd, hdvc1, hdvc2, rdc1, rdc2
    totalAssociateHours:0,
    totalWorkLoadHours:0,
    associateHoursToWorkLoad:0,
    version:1,
    _updatedAt:new Date().toISOString()
  };
}

// Make sure legacy & new fields are always present and in-sync
function normalizeDoc(d){
  const assoc = num(d?.totals?.assocHours ?? d?.totalAssociateHours);
  const work  = num(d?.totals?.workloadHours ?? d?.totalWorkLoadHours);
  const gap   = assoc - work;

  return {
    ...d,
    totals: {
      ...(d?.totals || {}),
      assocHours: assoc,
      workloadHours: work,
      gap,
    },
    totalAssociateHours: assoc,
    totalWorkLoadHours: work,
    associateHoursToWorkLoad: gap,
    workloadData: d?.workloadData || {},
    freight: d?.freight || {},
  };
}

function num(v){ const n = Number(v); return Number.isFinite(n) ? n : 0; }
function normISO(d){ if(!d) return localISO(); const m = String(d).slice(0,10); return /^\d{4}-\d{2}-\d{2}$/.test(m) ? m : localISO(); }
function localISO(dt=new Date()){ const t = new Date(dt.getTime() - dt.getTimezoneOffset()*60000); return t.toISOString().slice(0,10); }
function cors(res, methods){ res.setHeader('Access-Control-Allow-Origin','*'); res.setHeader('Access-Control-Allow-Methods',methods); res.setHeader('Access-Control-Allow-Headers','Content-Type'); }

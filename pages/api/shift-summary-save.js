import { CosmosClient } from '@azure/cosmos';

const DB_ID = process.env.DATABASE_ID || process.env.COSMOS_DB_DATABASE_ID || 'shiftplanningdb';
const ENDPOINT = process.env.COSMOSDB_ENDPOINT || process.env.COSMOS_DB_ENDPOINT;
const KEY = process.env.COSMOSDB_KEY || process.env.COSMOS_DB_KEY;
const CONTAINER = process.env.SHIFT_SUMMARY_CONTAINER || 'shiftsummaris_v2'; // your container name

export default async function handler(req,res){
  if (req.method === 'OPTIONS') return allow(res,'POST, OPTIONS');
  if (req.method !== 'POST') { res.setHeader('Allow',['POST','OPTIONS']); return res.status(405).json({ error:'Method Not Allowed' }); }
  if (!ENDPOINT || !KEY) return res.status(500).json({ error:'CosmosDB configuration missing.' });

  try {
    const body = req.body || {};
    if (!body.date) return res.status(400).json({ error:'Missing date (YYYY-MM-DD).' });

    const doc = {
      id: body.id || `summary_${body.date}`,
      date: body.date,                   // <-- PK value (container is /date)
      siteId: body.siteId || 'NH-01',
      totals: body.totals || { assocHours:0, workloadHours:0, gap:0 },
      metrics: body.metrics || {},
      selectedDepartmentsNotWorked: body.selectedDepartmentsNotWorked || [],
      notes: body.notes || {},
      version: body.version || 1,
      _updatedAt: new Date().toISOString(),
    };

    const client = new CosmosClient({ endpoint: ENDPOINT, key: KEY });
    const container = client.database(DB_ID).container(CONTAINER);

    const { resource } = await container.items.upsert(doc, { partitionKey: doc.date }); // PK = date
    allow(res,'POST'); return res.status(200).json({ ok:true, id: resource.id, date: resource.date });
  } catch(e){
    console.error('POST /api/shift-summary-save error:', e);
    return res.status(500).json({ error:'Failed to save summary', message:e?.message || String(e) });
  }
}
function allow(res, methods){ res.setHeader('Access-Control-Allow-Origin','*'); res.setHeader('Access-Control-Allow-Methods',methods); res.setHeader('Access-Control-Allow-Headers','Content-Type'); }

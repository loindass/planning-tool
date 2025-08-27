// pages/api/roster-range.js
import { CosmosClient } from '@azure/cosmos';

const DB_ID     = process.env.DATABASE_ID || process.env.COSMOS_DB_DATABASE_ID || 'shiftplanningdb';
const ENDPOINT  = process.env.COSMOSDB_ENDPOINT || process.env.COSMOS_DB_ENDPOINT;
const KEY       = process.env.COSMOSDB_KEY || process.env.COSMOS_DB_KEY;
const CONTAINER = process.env.ROSTER_CONTAINER || 'roster_v2';

export default async function handler(req, res) {
  if (req.method === 'OPTIONS') { cors(res, 'GET, OPTIONS'); return res.status(200).end(); }
  if (req.method !== 'GET')     { res.setHeader('Allow', ['GET','OPTIONS']); return res.status(405).json({ error:'Method Not Allowed' }); }
  if (!ENDPOINT || !KEY)        { return res.status(500).json({ error:'CosmosDB configuration missing.' }); }

  try {
    const weekStart = startOfWeekSat(Array.isArray(req.query?.weekStart) ? req.query.weekStart[0] : req.query?.weekStart);
    const dates = buildWeek(weekStart);

    const client = new CosmosClient({ endpoint: ENDPOINT, key: KEY });
    const container = client.database(DB_ID).container(CONTAINER);

    const days = await Promise.all(dates.map(async (d) => {
      const id = `roster_${d}`;
      try {
        const { resource } = await container.item(id, d).read(); // point-read with PK=/date
        const rows = Array.isArray(resource?.rows) ? resource.rows : [];
        return shapeDay(d, id, rows, resource?.finalTotalHoursSummary, resource?._updatedAt);
      } catch (e) {
        if (e?.code !== 404) throw e;
        return shapeDay(d, id, [], 0, null);
      }
    }));

    cors(res, 'GET');
    return res.status(200).json({ ok: true, weekStart, days });
  } catch (e) {
    console.error('GET /api/roster-range error:', e);
    return res.status(500).json({ error: 'Failed to load weekly rosters', message: e?.message || String(e) });
  }
}

function shapeDay(date, id, rows, fths, updatedAt){
  return {
    date, id, hasRoster: rows.length>0,
    totalAssociates: rows.filter(r => (r?.name||'').trim() !== '').length,
    overnightCount: rows.filter(r =>
      r?.overnight === true ||
      r?.isOvernight === true ||
      (typeof r?.department === 'string' && r.department.toLowerCase().includes('overnight')) ||
      (typeof r?.shift === 'string' && /overnight/i.test(r.shift))
    ).length,
    finalTotalHoursSummary: Number(fths||0),
    _updatedAt: updatedAt || null,
    rows,
  };
}
function startOfWeekSat(input){ const base=input?new Date(input):new Date(); const day=base.getDay(); const back=(day-6+7)%7; base.setDate(base.getDate()-back); return base.toISOString().slice(0,10); }
function buildWeek(startISO){ const out=[]; const b=new Date(startISO); for(let i=0;i<7;i++){ const d=new Date(b); d.setDate(b.getDate()+i); out.push(d.toISOString().slice(0,10)); } return out; }
function cors(res, methods='GET'){ res.setHeader('Access-Control-Allow-Origin','*'); res.setHeader('Access-Control-Allow-Methods',methods); res.setHeader('Access-Control-Allow-Headers','Content-Type'); }

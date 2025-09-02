// pages/api/heat-map.js
import { CosmosClient } from "@azure/cosmos";

const ENDPOINT = process.env.COSMOSDB_ENDPOINT || process.env.COSMOS_DB_ENDPOINT;
const KEY      = process.env.COSMOSDB_KEY      || process.env.COSMOS_DB_KEY;
const DB_ID    = process.env.DATABASE_ID || process.env.COSMOS_DB_DATABASE_ID || "shiftplanningdb";

const HEAT_CANDS = [
  process.env.HEATMAP_CONTAINER,
  "heat_map_data_v2",
  "heatmap_data_v2",
  "heat_map_v2",
  "heatmap_v2",
].filter(Boolean);

function cors(res, methods="GET, OPTIONS"){
  res.setHeader("Access-Control-Allow-Origin","*");
  res.setHeader("Access-Control-Allow-Methods", methods);
  res.setHeader("Access-Control-Allow-Headers","Content-Type");
}

const iso = (s)=> (s && /^\d{4}-\d{2}-\d{2}$/.test(String(s).slice(0,10))) ? String(s).slice(0,10) : null;

async function pick(db, names){
  const tried=[];
  for (const n of names){
    try { await db.container(n).read(); return db.container(n); }
    catch(e){ if(e?.code===404){ tried.push(n); continue; } throw e; }
  }
  throw new Error(`No container found. Tried: ${tried.join(", ")}`);
}

export default async function handler(req,res){
  if (req.method === "OPTIONS") { cors(res); return res.status(200).end(); }
  if (req.method !== "GET")     { cors(res); return res.status(405).json({ error: "Method not allowed" }); }
  if (!ENDPOINT || !KEY)        { cors(res); return res.status(500).json({ error: "Cosmos DB env vars not set" }); }

  try{
    const date = iso(req.query.date);
    if(!date){ cors(res); return res.status(400).json({ error:"Missing/invalid date (YYYY-MM-DD)" }); }

    const client = new CosmosClient({ endpoint: ENDPOINT, key: KEY });
    const db = client.database(DB_ID);

    try{
      const c = await pick(db, HEAT_CANDS);
      const { resources } = await c.items.query({
        query: "SELECT TOP 1 * FROM c WHERE c.date = @d ORDER BY c._ts DESC",
        parameters: [{ name: "@d", value: date }],
      }, { partitionKey: date }).fetchAll();

      cors(res);
      return res.status(200).json(resources ?? []);
    }catch(e){
      if (e?.message?.startsWith("No container found.")) {
        cors(res);
        return res.status(200).json([]);  // let the page load with blanks
      }
      throw e;
    }
  }catch(e){
    console.error("[/api/heat-map] error:", e);
    cors(res);
    return res.status(200).json([]); // never block UI
  }
}

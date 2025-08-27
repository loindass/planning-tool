// pages/api/app-data.js
import { CosmosClient } from '@azure/cosmos';

// Env (supports both COSMOSDB_* and COSMOS_DB_*)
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

// Your schedules container + PK=/id, single doc id=weeklyTemplate
const CONTAINER = process.env.SCHEDULES_CONTAINER || 'schedules';
const DOC_ID = 'weeklyTemplate'; // partition value is the id itself

export default async function handler(req, res) {
  // CORS / preflight
  if (req.method === 'OPTIONS') {
    cors(res, 'GET, POST, OPTIONS');
    return res.status(200).end();
  }

  if (!ENDPOINT || !KEY) {
    return res.status(500).json({
      error:
        'Cosmos settings missing. Set COSMOSDB_ENDPOINT/COSMOSDB_KEY or COSMOS_DB_ENDPOINT/COSMOS_DB_KEY.',
      haveEndpoint: !!ENDPOINT,
      haveKey: !!KEY,
      databaseId: DB_ID,
    });
  }

  try {
    const client = new CosmosClient({ endpoint: ENDPOINT, key: KEY });
    const container = client.database(DB_ID).container(CONTAINER);

    if (req.method === 'GET') {
      // Doc shape in DB is top-level: { id: "weeklyTemplate", overnightAssociate: [...], ... }
      // API returns { scheduleData: {...} } to match the UI.
      try {
        const { resource } = await container.item(DOC_ID, DOC_ID).read(); // PK=/id
        const scheduleData = toScheduleData(resource);
        cors(res, 'GET');
        return res.status(200).json({ scheduleData });
      } catch (e) {
        if (e?.code === 404) {
          cors(res, 'GET');
          return res.status(200).json({ scheduleData: defaultSchedule() });
        }
        throw e;
      }
    }

    if (req.method === 'POST') {
      // Expect { type: 'schedule', data: { overnightAssociate:[], ... } }
      const { type, data } = req.body || {};
      if (type !== 'schedule' || typeof data !== 'object') {
        return res
          .status(400)
          .json({ error: "Expected payload: { type: 'schedule', data: {...} }" });
      }

      // Store BOTH top-level fields (for your existing doc style) AND scheduleData mirror
      const doc = {
        id: DOC_ID, // also the partition key value
        ...sanitizeSchedule(data),
        scheduleData: sanitizeSchedule(data),
        _updatedAt: new Date().toISOString(),
      };

      const { resource } = await container.items.upsert(doc, { partitionKey: DOC_ID });
      cors(res, 'POST');
      return res.status(200).json({ ok: true, id: resource.id, updatedAt: resource._updatedAt });
    }

    res.setHeader('Allow', ['GET', 'POST', 'OPTIONS']);
    return res.status(405).json({ error: 'Method Not Allowed' });
  } catch (e) {
    console.error('API /app-data error:', e);
    return res
      .status(500)
      .json({ error: 'Failed to handle app-data', message: e?.message || String(e) });
  }
}

/* helpers */
function cors(res, methods = 'GET') {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', methods);
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
}

function defaultSchedule() {
  return {
    overnightAssociate: [],
    overnightMaintenance: [],
    modTeam: [],
    apparel: [],
    teamLead: [],
  };
}

function toScheduleData(resource) {
  if (!resource) return defaultSchedule();
  // If your doc already has scheduleData, prefer it; otherwise lift top-level arrays.
  const src =
    (resource.scheduleData && typeof resource.scheduleData === 'object')
      ? resource.scheduleData
      : resource;

  return {
    overnightAssociate: Array.isArray(src.overnightAssociate) ? src.overnightAssociate : [],
    overnightMaintenance: Array.isArray(src.overnightMaintenance) ? src.overnightMaintenance : [],
    modTeam: Array.isArray(src.modTeam) ? src.modTeam : [],
    apparel: Array.isArray(src.apparel) ? src.apparel : [],
    teamLead: Array.isArray(src.teamLead) ? src.teamLead : [],
  };
}

function sanitizeSchedule(obj) {
  const d = toScheduleData(obj);
  return {
    overnightAssociate: d.overnightAssociate,
    overnightMaintenance: d.overnightMaintenance,
    modTeam: d.modTeam,
    apparel: d.apparel,
    teamLead: d.teamLead,
  };
}

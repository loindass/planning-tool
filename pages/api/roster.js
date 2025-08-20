// pages/api/roster.js
import { DateTime } from 'luxon';
import { getContainer } from '../../lib/cosmosClient';

const TZ = 'America/New_York';
const PRIMARY_CONTAINER = 'daily_roster';
const FALLBACK_CONTAINER = 'roster_v2';

async function readRosterFrom(containerName, date) {
  try {
    const container = await getContainer(containerName); // in your codebase this returns the container
    const { resources } = await container.items
      .query(
        {
          query: 'SELECT * FROM c WHERE c.date = @d',
          parameters: [{ name: '@d', value: date }],
        },
        { enableCrossPartitionQuery: true }
      )
      .fetchAll();

    // No doc for that date in this container
    if (!resources || resources.length === 0) return null;

    return resources[0];
  } catch (err) {
    // If the container doesn't exist or is not readable, treat as "not found" so we can try the fallback
    const code = err?.code || err?.statusCode;
    const msg = String(err?.message || err?.body || '');
    const isNotFound = code === 404 || /Resource Not Found/i.test(msg);
    if (isNotFound) return null;
    // Any other error should surface
    throw err;
  }
}

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const date =
      typeof req.query.date === 'string' && req.query.date.length
        ? req.query.date
        : DateTime.now().setZone(TZ).toFormat('yyyy-LL-dd');

    // 1) Try primary container
    let doc = await readRosterFrom(PRIMARY_CONTAINER, date);

    // 2) Fall back to legacy container if needed
    let containerUsed = PRIMARY_CONTAINER;
    if (!doc) {
      doc = await readRosterFrom(FALLBACK_CONTAINER, date);
      containerUsed = doc ? FALLBACK_CONTAINER : PRIMARY_CONTAINER;
    }

    if (!doc) {
      return res.status(404).json({ error: `No roster found for ${date}`, rows: [], containerUsed: null });
    }

    // Normalize: prefer `rows`, accept legacy `roster`
    const rows = Array.isArray(doc.rows)
      ? doc.rows
      : Array.isArray(doc.roster)
      ? doc.roster
      : [];

    return res.status(200).json({ date, rows, containerUsed });
  } catch (e) {
    console.error('GET /api/roster error:', e);
    return res.status(500).json({ error: 'Failed to read roster' });
  }
}

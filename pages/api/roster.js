// pages/api/roster.js
import { DateTime } from 'luxon';
import { getContainer } from '../../lib/cosmosClient';

const TZ = 'America/New_York';
const DB_ID = process.env.DATABASE_ID || 'shiftplanningdb';
const PRIMARY_CONTAINER = 'daily_roster';
const FALLBACK_CONTAINER = 'roster_v2';

async function fetchRoster(container, date) {
  // Use string SQL to satisfy helpers that reject object query specs
  const sql = `SELECT * FROM c WHERE c.date = "${date}"`;
  const { resources } = await container.items
    .query(sql, { enableCrossPartitionQuery: true })
    .fetchAll();
  return resources && resources.length ? resources[0] : null;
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

    // Get DB then containers explicitly (most robust across wrappers)
    const { database } = await getContainer(DB_ID);

    let containerUsed = PRIMARY_CONTAINER;
    let doc = null;

    try {
      doc = await fetchRoster(database.container(PRIMARY_CONTAINER), date);
    } catch (e) {
      // swallow "container not found" style errors; try fallback next
      containerUsed = PRIMARY_CONTAINER;
    }

    if (!doc) {
      try {
        doc = await fetchRoster(database.container(FALLBACK_CONTAINER), date);
        if (doc) containerUsed = FALLBACK_CONTAINER;
      } catch {
        // ignore, we'll 404 below if still no doc
      }
    }

    if (!doc) {
      return res
        .status(404)
        .json({ error: `No roster found for ${date}`, rows: [], containerUsed: null });
    }

    // Normalize field: prefer `rows`, accept legacy `roster`
    const rows = Array.isArray(doc.rows) ? doc.rows : Array.isArray(doc.roster) ? doc.roster : [];

    return res.status(200).json({ date, rows, containerUsed });
  } catch (e) {
    console.error('GET /api/roster error:', e);
    return res.status(500).json({ error: 'Failed to read roster' });
  }
}

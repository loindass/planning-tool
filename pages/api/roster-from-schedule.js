// pages/api/roster-from-schedule.js
import { DateTime } from 'luxon';
import { getContainer } from '../../lib/cosmosClient';

const TZ = 'America/New_York';
const SCHEDULES = 'schedules';
const ROSTERS = 'daily_roster';

// Map your schedule doc to roster rows
function scheduleToRosterRows(schedule) {
  const list = Array.isArray(schedule?.associates) ? schedule.associates : [];
  return list.map((a, i) => ({
    associateId: a.id ?? a.associateId ?? a.empId ?? `row_${i}`,
    name: a.name ?? `${a.firstName ?? ''} ${a.lastName ?? ''}`.trim(),
    dept: a.dept ?? a.department ?? 'Unassigned',
    role: a.role ?? 'Associate',
    shiftStart: a.shift?.start ?? a.shiftStart ?? null,
    shiftEnd: a.shift?.end ?? a.shiftEnd ?? null,
    notes: '',
    assigned: Boolean(a.assigned) || false,
  }));
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  try {
    const date = typeof req.body?.date === 'string' && req.body.date.length
      ? req.body.date
      : DateTime.now().setZone(TZ).toFormat('yyyy-LL-dd');

    const schedules = await getContainer(SCHEDULES);
    const rosters = await getContainer(ROSTERS);

    const { resources: schedDocs } = await schedules.items.query({
      query: 'SELECT * FROM c WHERE c.date = @d',
      parameters: [{ name: '@d', value: date }],
    }, { enableCrossPartitionQuery: true }).fetchAll();

    const schedule = schedDocs?.[0];
    if (!schedule) return res.status(404).json({ error: `No schedule found for ${date}` });

    const rows = scheduleToRosterRows(schedule);
    await rosters.items.upsert({ id: `roster_${date}`, date, rows, _ts: Date.now() });

    res.status(200).json({ ok: true, date, count: rows.length });
  } catch (e) {
    console.error('roster-from-schedule', e);
    res.status(500).json({ error: 'Failed to load roster from schedule' });
  }
}

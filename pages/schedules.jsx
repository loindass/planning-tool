// pages/Schedules.jsx
import React, { useState, useEffect, useMemo } from 'react';
import axios from 'axios';
import { toast } from 'react-toastify';
import { useRouter } from 'next/router';
import { Bar } from 'react-chartjs-2';
import { Chart, CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend } from 'chart.js';
import styles from './Schedules.module.css';
import { addDays, toISODate } from '../src/utils/date';

Chart.register(CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend);

// Saturday -> Friday scheduling
const DAYS_OF_WEEK = ['saturday', 'sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday'];
const DAY_OFFSETS = { saturday: 0, sunday: 1, monday: 2, tuesday: 3, wednesday: 4, thursday: 5, friday: 6 };

// Saturday of the week containing dateOrIso
const startOfWeekSat = (dateOrIso) => {
  const d = new Date(dateOrIso);
  const day = d.getDay(); // 0..6
  const back = (day - 6 + 7) % 7; // to previous Saturday
  d.setDate(d.getDate() - back);
  return toISODate(d);
};

export default function SchedulesPage() {
  const router = useRouter();

  // Week anchor (Saturday)
  const [weekBase, setWeekBase] = useState(() => startOfWeekSat(new Date()));

  // Template editor data (local “who works which day” grid)
  const [teamSchedules, setTeamSchedules] = useState({
    overnightAssociate: [],
    overnightMaintenance: [],
    modTeam: [],
    teamLead: [],
  });

  // Locking per team
  const initialLockState = {
    overnightAssociate: true,
    overnightMaintenance: true,
    modTeam: true,
    teamLead: true,
  };
  const [isLocked, setIsLocked] = useState(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('scheduleLocks');
      return saved ? JSON.parse(saved) : initialLockState;
    }
    return initialLockState;
  });

  // Weekly roster snapshot (what's actually in Cosmos for this week)
  const [weekRosters, setWeekRosters] = useState({ weekStart: weekBase, days: [] });

  // Teams to render (Apparel removed)
  const TEAMS = [
    { id: 'overnightAssociate', name: 'Overnight Associate', targetHeadcount: 5 },
    { id: 'overnightMaintenance', name: 'Overnight Maintenance', targetHeadcount: 2 },
    { id: 'modTeam', name: 'Mod Team', targetHeadcount: 3 },
    { id: 'teamLead', name: 'Team Lead', targetHeadcount: 1 },
  ];

  // Load saved schedule templates (local app-data)
  useEffect(() => {
    (async () => {
      try {
        const { data } = await axios.get('/api/app-data');
        const scheduleData = data.scheduleData || {};
        setTeamSchedules({
          overnightAssociate: scheduleData.overnightAssociate || [],
          overnightMaintenance: scheduleData.overnightMaintenance || [],
          modTeam: scheduleData.modTeam || [],
          teamLead: scheduleData.teamLead || [],
        });
      } catch {
        console.warn("Couldn't load schedule templates from /api/app-data");
      }
    })();
  }, []);

  // Load weekly roster snapshot to prefill charts
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await axios.get('/api/roster-range', { params: { weekStart: weekBase } });
        if (!cancelled) setWeekRosters(res.data || { weekStart: weekBase, days: [] });
      } catch (e) {
        console.error('Load weekly rosters failed', e?.response?.data || e);
        if (!cancelled) toast.error('Could not load weekly rosters.');
        if (!cancelled) setWeekRosters({ weekStart: weekBase, days: [] });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [weekBase]);

  const addAssociate = (teamName) => {
    if (isLocked[teamName]) return toast.info('Cannot add members while this schedule is locked.');
    const newAssociate = {
      id: Date.now().toString(),
      name: '',
      schedule: DAYS_OF_WEEK.reduce((acc, day) => ({ ...acc, [day]: false }), {}),
    };
    setTeamSchedules((prev) => ({ ...prev, [teamName]: [...prev[teamName], newAssociate] }));
  };

  const removeAssociate = (teamName, idx) => {
    if (isLocked[teamName]) return toast.info('Cannot remove members while this schedule is locked.');
    setTeamSchedules((prev) => ({
      ...prev,
      [teamName]: prev[teamName].filter((_, i) => i !== idx),
    }));
  };

  const handleNameChange = (teamName, idx, newName) => {
    if (isLocked[teamName]) return toast.info('Cannot edit names while locked.');
    setTeamSchedules((prev) => {
      const list = [...prev[teamName]];
      list[idx].name = newName;
      return { ...prev, [teamName]: list };
    });
  };

  const handleCheckboxChange = (teamName, idx, day) => {
    if (isLocked[teamName]) return toast.info('Cannot edit schedule while locked.');
    setTeamSchedules((prev) => {
      const list = [...prev[teamName]];
      list[idx].schedule[day] = !list[idx].schedule[day];
      return { ...prev, [teamName]: list };
    });
  };

  const handleSaveTemplate = async () => {
    try {
      const payload = {};
      Object.keys(teamSchedules).forEach((team) => {
        payload[team] = teamSchedules[team]
          .filter((a) => a.name.trim())
          .sort((a, b) => a.name.localeCompare(b.name));
      });
      await axios.post('/api/app-data', { type: 'schedule', data: payload });
      toast.success('Weekly schedule templates saved.');
    } catch {
      toast.error('Failed to save schedule templates.');
    }
  };

  // Compute real YYYY-MM-DD for a given day in the current week
  const dateForDay = (day) => addDays(weekBase, DAY_OFFSETS[day]);

  // Create/overwrite a day’s roster from the template (Overnight Associate only)
  const handleLoadRoster = async (day) => {
    if (isLocked.overnightAssociate) return toast.info('Cannot load roster while locked.');

    const names = teamSchedules.overnightAssociate
      .filter((a) => a.schedule[day] && (a.name || '').trim())
      .map((a) => a.name.trim());

    if (!names.length) return toast.info(`No associates on ${day}.`);

    const date = dateForDay(day);
    if (!window.confirm(`Create or overwrite roster for ${date} from the ${day} schedule?`)) return;

    const rows = names.map((n) => ({
      name: n,
      earlyIn8: false,
      earlyIn830: false,
      earlyIn9: false,
      callOut: false,
      nonStockFull: false,
      nonStockHalf: false,
      lc1: false,
      lc2: false,
      lc3: false,
      lc4: false,
    }));

    try {
      await axios.post('/api/roster-save', {
        id: `roster_${date}`,
        date,
        siteId: 'NH-01',
        rows,
        roster: rows,
        finalTotalHoursSummary: rows.length * 6,
        version: 1,
      });
      toast.success(`Roster loaded for ${date}`);

      // Refresh charts
      const refreshed = await axios.get('/api/roster-range', { params: { weekStart: weekBase } });
      setWeekRosters(refreshed.data || { weekStart: weekBase, days: [] });

      router.push(`/roster?date=${encodeURIComponent(date)}`);
    } catch (err) {
      console.error(err);
      toast.error(`Failed to load roster for ${date}`);
    }
  };

  const handleLockToggle = (teamName) => {
    setIsLocked((prev) => {
      const newState = { ...prev, [teamName]: !prev[teamName] };
      if (typeof window !== 'undefined') {
        localStorage.setItem('scheduleLocks', JSON.stringify(newState));
      }
      toast.info(`${teamName} schedule is now ${newState[teamName] ? 'locked' : 'unlocked'}.`);
      return newState;
    });
  };

  const sorted = useMemo(() => {
    const out = {};
    TEAMS.forEach(({ id }) => {
      out[id] = [...teamSchedules[id]];
    });
    return out;
  }, [teamSchedules]);

  const dayLabels = useMemo(() => DAYS_OF_WEEK.map((d) => d.charAt(0).toUpperCase() + d.slice(1)), []);

  // Build OA chart series from actual rosters if we have them
  const rosterCounts = useMemo(() => {
    const days = Array.isArray(weekRosters.days) ? weekRosters.days : [];
    return days.map((d) =>
      typeof d?.overnightCount === 'number'
        ? d.overnightCount
        : typeof d?.totalAssociates === 'number'
        ? d.totalAssociates
        : 0
    );
  }, [weekRosters]);

  const uniqueOANamesFromRosters = useMemo(() => {
    const set = new Set();
    (weekRosters.days || []).forEach((d) => {
      (d.rows || []).forEach((r) => {
        const n = (r?.name || '').trim().toLowerCase();
        if (n) set.add(n);
      });
    });
    return set.size;
  }, [weekRosters]);

  return (
    <div className={styles.container}>
      {/* ===== Weekly Schedule Header ===== */}
      <div className={styles.headerCard}>
        <div className={styles.headerTop}>
          <h1 className={styles.pageTitle}>Weekly Schedule Templates</h1>
          <span className={styles.headerMeta}>Week of {weekBase} (Sat–Fri)</span>
        </div>

        <div className={styles.toolbar}>
          <div className={styles.weekControls}>
            <button className={styles.navButton} onClick={() => setWeekBase(addDays(weekBase, -7))}>
              ◀
            </button>
            <input
              type="date"
              className={styles.datePicker}
              value={weekBase}
              onChange={(e) => setWeekBase(startOfWeekSat(e.target.value))}
              title="Pick any date; we use that week Sat–Fri"
            />
            <button className={styles.navButton} onClick={() => setWeekBase(addDays(weekBase, 7))}>
              ▶
            </button>
          </div>

          <button className={styles.addButton} onClick={handleSaveTemplate}>
            Save Templates
          </button>
        </div>
      </div>

      {/* ===== Team Sections ===== */}
      {TEAMS.map((team) => {
        const dailyTemplateCounts = DAYS_OF_WEEK.map(
          (day) => teamSchedules[team.id].filter((a) => a.schedule[day]).length
        );

        const isOvernight = team.id === 'overnightAssociate';
        let labels = dayLabels;
        let dataValues = dailyTemplateCounts;

        if (isOvernight) {
          const haveRosterCounts = rosterCounts.length === 7 && rosterCounts.some((n) => n > 0);
          dataValues = haveRosterCounts ? rosterCounts : dailyTemplateCounts;

          const totalAssociates = haveRosterCounts
            ? uniqueOANamesFromRosters
            : new Set(
                teamSchedules.overnightAssociate
                  .filter(
                    (a) =>
                      (a.name || '').trim() &&
                      DAYS_OF_WEEK.some((d) => a.schedule[d])
                  )
                  .map((a) => (a.name || '').trim().toLowerCase())
              ).size;

          labels = [...dayLabels, 'Total Associates'];
          dataValues = [...dataValues, totalAssociates];
        }

        const suggestedMax = Math.max(team.targetHeadcount + 2, ...dataValues);

        return (
          <div key={team.id} className={styles.teamSection}>
            <div className={styles.tableWrapper}>
              <table className={styles.scheduleTable}>
                <thead>
                  <tr>
                    <th className={styles.associateColumn}>{team.name}</th>
                    {dayLabels.map((lbl, i) => (
                      <th key={lbl}>
                        {lbl}
                        <div style={{ fontSize: 12, opacity: 0.7, marginTop: 2 }}>
                          {dateForDay(DAYS_OF_WEEK[i])}
                        </div>
                      </th>
                    ))}
                    <th className={styles.actionCell}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {sorted[team.id].map((assoc, idx) => (
                    <tr key={assoc.id}>
                      <td className={styles.associateColumn}>
                        <input
                          type="text"
                          value={assoc.name}
                          onChange={(e) => handleNameChange(team.id, idx, e.target.value)}
                          placeholder="Enter Name"
                          disabled={isLocked[team.id]}
                        />
                      </td>
                      {DAYS_OF_WEEK.map((d) => (
                        <td key={d}>
                          <input
                            type="checkbox"
                            checked={assoc.schedule[d]}
                            onChange={() => handleCheckboxChange(team.id, idx, d)}
                            disabled={isLocked[team.id]}
                          />
                        </td>
                      ))}
                      <td className={styles.actionCell}>
                        <button
                          onClick={() => removeAssociate(team.id, idx)}
                          className={styles.removeButton}
                          disabled={isLocked[team.id]}
                        >
                          Remove
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr>
                    <td>
                      <button
                        onClick={() => addAssociate(team.id)}
                        className={styles.addButton}
                        disabled={isLocked[team.id]}
                      >
                        + Add {team.name}
                      </button>
                    </td>
                    {team.id === 'overnightAssociate'
                      ? DAYS_OF_WEEK.map((d) => (
                          <td key={d}>
                            <button
                              className={styles.loadButton}
                              onClick={() => handleLoadRoster(d)}
                              disabled={isLocked[team.id]}
                            >
                              Load Roster
                            </button>
                          </td>
                        ))
                      : dayLabels.map((lbl) => <td key={lbl} />)}
                    <td className={styles.lockButtonCell}>
                      <button
                        className={`${styles.lockButton} ${isLocked[team.id] ? styles.locked : ''}`}
                        onClick={() => handleLockToggle(team.id)}
                      >
                        {isLocked[team.id] ? 'Locked' : 'Lock'}
                      </button>
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>

            <div className={styles.chartContainer}>
              <Bar
                data={{
                  labels,
                  datasets: [
                    {
                      label: `Scheduled ${team.name} Headcount`,
                      data: dataValues,
                      backgroundColor: 'rgba(59, 130, 246, 0.7)',
                      borderColor: 'rgba(59, 130, 246, 1)',
                      borderWidth: 1,
                    },
                  ],
                }}
                options={{
                  responsive: true,
                  maintainAspectRatio: false,
                  scales: { y: { beginAtZero: true, suggestedMax } },
                }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}

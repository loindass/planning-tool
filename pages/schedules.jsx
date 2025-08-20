// pages/schedules.jsx
import React, { useState, useEffect, useMemo } from 'react';
import axios from 'axios';
import { toast } from 'react-toastify';
import { useRouter } from 'next/router';
import { Bar } from 'react-chartjs-2';
import { Chart, CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend } from 'chart.js';
import Tabs from '../components/Tabs';
import styles from './Schedules.module.css';

Chart.register(CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend);

// We schedule Saturday -> Friday
const DAYS_OF_WEEK = ['saturday', 'sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday'];
const DAY_OFFSETS = { saturday: 0, sunday: 1, monday: 2, tuesday: 3, wednesday: 4, thursday: 5, friday: 6 };

const iso = (d) => new Date(d).toISOString().split('T')[0];
const addDays = (isoStr, n) => { const d = new Date(isoStr); d.setDate(d.getDate() + n); return iso(d); };

// Compute the Saturday of the week that contains the given date
const startOfWeekSat = (dateOrIso) => {
  const d = new Date(dateOrIso);
  const day = d.getDay();               // 0=Sun .. 6=Sat
  const back = (day - 6 + 7) % 7;       // how many days to go back to Saturday
  d.setDate(d.getDate() - back);
  return iso(d);
};

export default function SchedulesPage() {
  const router = useRouter();

  // Week anchor (Saturday)
  const [weekBase, setWeekBase] = useState(() => startOfWeekSat(new Date()));

  const [teamSchedules, setTeamSchedules] = useState({
    overnightAssociate: [],
    overnightMaintenance: [],
    modTeam: [],
    apparel: [],
    teamLead: [],
  });

  const initialLockState = {
    overnightAssociate: false,
    overnightMaintenance: false,
    modTeam: false,
    apparel: false,
    teamLead: false,
  };

  const [isLocked, setIsLocked] = useState(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('scheduleLocks');
      return saved ? JSON.parse(saved) : initialLockState;
    }
    return initialLockState;
  });

  const TEAMS = [
    { id: 'overnightAssociate', name: 'Overnight Associate', targetHeadcount: 5 },
    { id: 'overnightMaintenance', name: 'Overnight Maintenance', targetHeadcount: 2 },
    { id: 'modTeam', name: 'Mod Team', targetHeadcount: 3 },
    { id: 'apparel', name: 'Apparel', targetHeadcount: 4 },
    { id: 'teamLead', name: 'Team Lead', targetHeadcount: 1 },
  ];

  useEffect(() => {
    const fetchData = async () => {
      try {
        const response = await axios.get('/api/app-data');
        const scheduleData = response.data.scheduleData || {};
        setTeamSchedules({
          overnightAssociate: scheduleData.overnightAssociate || [],
          overnightMaintenance: scheduleData.overnightMaintenance || [],
          modTeam: scheduleData.modTeam || [],
          apparel: scheduleData.apparel || [],
          teamLead: scheduleData.teamLead || [],
        });
      } catch {
        toast.error("Couldn't load initial data.");
      }
    };
    fetchData();
  }, []);

  const addAssociate = (teamName) => {
    if (isLocked[teamName]) {
      toast.info('Cannot add members while this schedule is locked.');
      return;
    }
    const newAssociate = {
      id: Date.now().toString(),
      name: '',
      schedule: DAYS_OF_WEEK.reduce((acc, day) => ({ ...acc, [day]: false }), {}),
    };
    setTeamSchedules((prev) => ({ ...prev, [teamName]: [...prev[teamName], newAssociate] }));
  };

  const removeAssociate = (teamName, idx) => {
    if (isLocked[teamName]) {
      toast.info('Cannot remove members while this schedule is locked.');
      return;
    }
    setTeamSchedules((prev) => ({
      ...prev,
      [teamName]: prev[teamName].filter((_, i) => i !== idx),
    }));
  };

  const handleNameChange = (teamName, idx, newName) => {
    if (isLocked[teamName]) {
      toast.info('Cannot edit names while locked.');
      return;
    }
    setTeamSchedules((prev) => {
      const list = [...prev[teamName]];
      list[idx].name = newName;
      return { ...prev, [teamName]: list };
    });
  };

  const handleCheckboxChange = (teamName, idx, day) => {
    if (isLocked[teamName]) {
      toast.info('Cannot edit schedule while locked.');
      return;
    }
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

  // Use weekBase + day offset to compute the real YYYY-MM-DD for each day
  const dateForDay = (day /* 'monday' etc. */) => addDays(weekBase, DAY_OFFSETS[day]);

  // Load the roster for the computed date and save it with the normalized shape
  const handleLoadRoster = async (day) => {
    if (isLocked.overnightAssociate) {
      toast.info('Cannot load roster while locked.');
      return;
    }

    const names = teamSchedules.overnightAssociate
      .filter((a) => a.schedule[day] && (a.name || '').trim())
      .map((a) => a.name.trim());

    if (!names.length) {
      toast.info(`No associates on ${day}.`);
      return;
    }

    const date = dateForDay(day); // YYYY-MM-DD

    if (window.confirm(`Create or overwrite roster for ${date} from the ${day} schedule?`)) {
      try {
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

        await axios.post('/api/roster-save', {
          id: `roster_${date}`,      // normalized id
          date,
          siteId: 'NH-01',
          rows,                      // normalized key
          finalTotalHoursSummary: rows.length * 6,
          version: 1,
        });

        toast.success(`Roster loaded for ${date}`);
        router.push(`/roster?date=${encodeURIComponent(date)}`);
      } catch (err) {
        console.error(err);
        toast.error(`Failed to load roster for ${date}`);
      }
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

  const dayLabels = useMemo(
    () => DAYS_OF_WEEK.map((d) => d.charAt(0).toUpperCase() + d.slice(1)),
    []
  );

  return (
    <div className={styles.container}>
      <Tabs onSaveSchedule={handleSaveTemplate} />

      {/* Week toolbar (Saturday-based) */}
      <div style={{ display: 'flex', gap: 8, alignItems: 'center', margin: '10px 0 18px' }}>
        <button onClick={() => setWeekBase(addDays(weekBase, -7))}>◀</button>
        <input
          type="date"
          value={weekBase}
          onChange={(e) => setWeekBase(startOfWeekSat(e.target.value))}
          title="Pick any date; we use that week Sat–Fri"
        />
        <button onClick={() => setWeekBase(addDays(weekBase, 7))}>▶</button>
        <span style={{ opacity: 0.8 }}>Week of {weekBase} (Sat–Fri)</span>
      </div>

      {TEAMS.map((team) => {
        const dailyCounts = DAYS_OF_WEEK.map(
          (day) => teamSchedules[team.id].filter((a) => a.schedule[day]).length
        );

        const isOvernight = team.id === 'overnightAssociate';

        let labels = dayLabels;
        let dataValues = dailyCounts;

        if (isOvernight) {
          const uniqueScheduled = new Set(
            teamSchedules.overnightAssociate
              .filter((a) => (a.name || '').trim() && DAYS_OF_WEEK.some((d) => a.schedule[d]))
              .map((a) => (a.name || '').trim().toLowerCase())
          ).size;

          labels = [...dayLabels, 'Total Associates'];
          dataValues = [...dailyCounts, uniqueScheduled];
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
                    <td className={styles.buttonRow}>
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
                            <button className={styles.loadButton} onClick={() => handleLoadRoster(d)}>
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
                  scales: {
                    y: { beginAtZero: true, suggestedMax },
                  },
                }}
              />
            </div>

            <hr className={styles.sectionSeparator} />
          </div>
        );
      })}
    </div>
  );
}

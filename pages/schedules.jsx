// pages/schedules.jsx
import React, { useState, useEffect, useMemo } from 'react';
import axios from 'axios';
import { toast } from 'react-toastify';
import { Bar } from 'react-chartjs-2';
import { Chart, CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend } from 'chart.js';
import Tabs from '../components/Tabs';
import styles from './Schedules.module.css';

Chart.register(CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend);

const DAYS_OF_WEEK = ['saturday', 'sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday'];

export default function SchedulesPage() {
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
      toast.info("Cannot add members while this schedule is locked.");
      return;
    }
    const newAssociate = {
      id: Date.now().toString(),
      name: '',
      schedule: DAYS_OF_WEEK.reduce((acc, day) => ({ ...acc, [day]: false }), {}),
    };
    setTeamSchedules(prev => ({ ...prev, [teamName]: [...prev[teamName], newAssociate] }));
  };

  const removeAssociate = (teamName, idx) => {
    if (isLocked[teamName]) {
      toast.info("Cannot remove members while this schedule is locked.");
      return;
    }
    setTeamSchedules(prev => ({
      ...prev,
      [teamName]: prev[teamName].filter((_, i) => i !== idx),
    }));
  };

  const handleNameChange = (teamName, idx, newName) => {
    if (isLocked[teamName]) { toast.info("Cannot edit names while locked."); return; }
    setTeamSchedules(prev => {
      const list = [...prev[teamName]];
      list[idx].name = newName;
      return { ...prev, [teamName]: list };
    });
  };

  const handleCheckboxChange = (teamName, idx, day) => {
    if (isLocked[teamName]) { toast.info("Cannot edit schedule while locked."); return; }
    setTeamSchedules(prev => {
      const list = [...prev[teamName]];
      list[idx].schedule[day] = !list[idx].schedule[day];
      return { ...prev, [teamName]: list };
    });
  };

  const handleSaveTemplate = async () => {
    try {
      const payload = {};
      Object.keys(teamSchedules).forEach(team => {
        payload[team] = teamSchedules[team]
          .filter(a => a.name.trim())
          .sort((a, b) => a.name.localeCompare(b.name));
      });
      await axios.post('/api/app-data', { type: 'schedule', data: payload });
      toast.success('Weekly schedule templates saved!');
    } catch {
      toast.error('Failed to save schedule templates.');
    }
  };

  const handleLoadRoster = async (day) => {
    if (isLocked.overnightAssociate) {
      toast.info("Cannot load roster while locked.");
      return;
    }
    const names = teamSchedules.overnightAssociate
      .filter(a => a.schedule[day])
      .map(a => a.name);
    if (!names.length) {
      toast.info(`No associates on ${day}.`);
      return;
    }
    if (window.confirm(`Overwrite roster with ${day} schedule?`)) {
      try {
        const newRoster = names.map(n => ({
          name: n,
          earlyIn8: false, earlyIn830: false, earlyIn9: false,
          callOut: false, lc1: false, lc2: false, lc3: false, lc4: false
        }));
        const total = newRoster.length * 6;
        await axios.post('/api/app-data', {
          type: 'roster',
          data: { roster: newRoster, finalTotalHoursSummary: total }
        });
        toast.success(`${day} roster loaded!`);
      } catch {
        toast.error(`Failed to load ${day} roster.`);
      }
    }
  };

  const handleLockToggle = teamName => {
    setIsLocked(prev => {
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
    TEAMS.forEach(({ id }) => { out[id] = [...teamSchedules[id]]; });
    return out;
  }, [teamSchedules]);

  // Capitalized day labels for chart headers
  const dayLabels = useMemo(
    () => DAYS_OF_WEEK.map(d => d.charAt(0).toUpperCase() + d.slice(1)),
    []
  );

  return (
    <div className={styles.container}>
      <Tabs onSaveSchedule={handleSaveTemplate} />
      {TEAMS.map(team => {
        // Build counts per day for this team
        const dailyCounts = DAYS_OF_WEEK.map(day =>
          teamSchedules[team.id].filter(a => a.schedule[day]).length
        );

        const isOvernight = team.id === 'overnightAssociate';

        // For Overnight Associate: final bar shows UNIQUE associates scheduled at least once this week
        let labels = dayLabels;
        let dataValues = dailyCounts;

        if (isOvernight) {
          const uniqueScheduled = new Set(
            teamSchedules.overnightAssociate
              .filter(a => (a.name || '').trim() && DAYS_OF_WEEK.some(d => a.schedule[d]))
              .map(a => (a.name || '').trim().toLowerCase())
          ).size;

          labels = [...dayLabels, 'Total Associates'];
          dataValues = [...dailyCounts, uniqueScheduled];
        }

        // Smart Y-axis (adapts to largest value in this dataset)
        const suggestedMax = Math.max(team.targetHeadcount + 2, ...dataValues);

        return (
          <div key={team.id} className={styles.teamSection}>
            <div className={styles.tableWrapper}>
              <table className={styles.scheduleTable}>
                <thead>
                  <tr>
                    <th className={styles.associateColumn}>{team.name}</th>
                    {dayLabels.map(lbl => <th key={lbl}>{lbl}</th>)}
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
                          onChange={e => handleNameChange(team.id, idx, e.target.value)}
                          placeholder="Enter Name"
                          disabled={isLocked[team.id]}
                        />
                      </td>
                      {DAYS_OF_WEEK.map(d => (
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
                      ? DAYS_OF_WEEK.map(d => (
                          <td key={d}>
                            <button
                              className={styles.loadButton}
                              onClick={() => handleLoadRoster(d)}
                            >
                              Load Roster
                            </button>
                          </td>
                        ))
                      : dayLabels.map(lbl => <td key={lbl} />)}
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
                    y: {
                      beginAtZero: true,
                      suggestedMax,
                    },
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

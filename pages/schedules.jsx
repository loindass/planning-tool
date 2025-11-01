// pages/schedules.jsx
import React, { useState, useEffect, useMemo } from "react";
import axios from "axios";
import { toast } from "react-toastify";
import { useRouter } from "next/router";
import { Bar } from "react-chartjs-2";
import {
  Chart,
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  Tooltip,
  Legend,
} from "chart.js";
import Tabs from "../components/Tabs";
import styles from "./Schedules.module.css";
import { addDays, toISODate } from "../src/utils/date";

Chart.register(CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend);

const DAYS_OF_WEEK = [
  "saturday",
  "sunday",
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
];

const DAY_OFFSETS = {
  saturday: 0,
  sunday: 1,
  monday: 2,
  tuesday: 3,
  wednesday: 4,
  thursday: 5,
  friday: 6,
};

const startOfWeekSat = (dateOrIso) => {
  const d = new Date(dateOrIso);
  const day = d.getDay();
  // Move back to Saturday of the current week
  const back = (day - 6 + 7) % 7;
  d.setDate(d.getDate() - back);
  return toISODate(d);
};

export default function SchedulesPage() {
  const router = useRouter();

  // Week base is the ISO date of the Saturday starting this schedule
  const [weekBase, setWeekBase] = useState(() => startOfWeekSat(new Date()));

  const [teamSchedules, setTeamSchedules] = useState({
    overnightAssociate: [],
    overnightMaintenance: [],
    modTeam: [],
    teamLead: [],
  });

  const initialLockState = {
    overnightAssociate: true,
    overnightMaintenance: true,
    modTeam: true,
    teamLead: true,
  };

  const [isLocked, setIsLocked] = useState(() => {
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem("scheduleLocks");
      return saved ? JSON.parse(saved) : initialLockState;
    }
    return initialLockState;
  });

  const [weekRosters, setWeekRosters] = useState({
    weekStart: weekBase,
    days: [],
  });

  const TEAMS = [
    { id: "overnightAssociate", name: "Overnight Associate", targetHeadcount: 5 },
    { id: "overnightMaintenance", name: "Overnight Maintenance", targetHeadcount: 2 },
    { id: "modTeam", name: "Mod Team", targetHeadcount: 3 },
    { id: "teamLead", name: "Team Lead", targetHeadcount: 1 },
  ];

  // Load template data
  useEffect(() => {
    (async () => {
      try {
        const { data } = await axios.get("/api/app-data");
        const scheduleData = data?.scheduleData || {};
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

  // Load week rosters for the selected week
  useEffect(() => {
    let cancelled = false;

    (async () => {
      try {
        const res = await axios.get("/api/roster-range", {
          params: { weekStart: weekBase },
        });
        if (!cancelled) {
          setWeekRosters(res.data || { weekStart: weekBase, days: [] });
        }
      } catch (e) {
        console.error("Load weekly rosters failed", e);
        toast.error("Could not load weekly rosters.");
        if (!cancelled) {
          setWeekRosters({ weekStart: weekBase, days: [] });
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [weekBase]);

  const addAssociate = (teamName) => {
    if (isLocked[teamName]) return toast.info("Cannot add members while locked.");

    const newAssociate = {
      id: Date.now().toString(),
      name: "",
      schedule: DAYS_OF_WEEK.reduce((acc, day) => ({ ...acc, [day]: false }), {}),
    };

    setTeamSchedules((prev) => ({
      ...prev,
      [teamName]: [...prev[teamName], newAssociate],
    }));
  };

  const removeAssociate = (teamName, idx) => {
    if (isLocked[teamName]) return toast.info("Cannot remove members while locked.");

    setTeamSchedules((prev) => ({
      ...prev,
      [teamName]: prev[teamName].filter((_, i) => i !== idx),
    }));
  };

  const handleNameChange = (teamName, idx, newName) => {
    if (isLocked[teamName]) return toast.info("Cannot edit names while locked.");

    setTeamSchedules((prev) => {
      const list = [...prev[teamName]];
      list[idx].name = newName;
      return { ...prev, [teamName]: list };
    });
  };

  const handleCheckboxChange = (teamName, idx, day) => {
    if (isLocked[teamName]) return toast.info("Cannot edit schedule while locked.");

    setTeamSchedules((prev) => {
      const list = [...prev[teamName]];
      list[idx].schedule[day] = !list[idx].schedule[day];
      return { ...prev, [teamName]: list };
    });
  };

  const dateForDay = (day) => addDays(weekBase, DAY_OFFSETS[day]);

  // ✅ Fixed and properly balanced version
  const handleLockToggle = (teamName) => {
    setIsLocked((prev) => {
      const newState = { ...prev, [teamName]: !prev[teamName] };

      if (typeof window !== "undefined") {
        localStorage.setItem("scheduleLocks", JSON.stringify(newState));
      }

      toast.info(
        `${teamName} schedule is now ${newState[teamName] ? "locked" : "unlocked"}.`
      );

      return newState;
    });
  };

  const sorted = useMemo(() => {
    const out = {};
    TEAMS.forEach(({ id }) => {
      out[id] = [...(teamSchedules[id] || [])];
    });
    return out;
  }, [teamSchedules]);

  const dayLabels = useMemo(
    () => DAYS_OF_WEEK.map((d) => d.charAt(0).toUpperCase() + d.slice(1)),
    []
  );

  return (
    <div className={styles.container}>
      <Tabs />

      <div className={styles.headerCard}>
        <div className={styles.headerTop}>
          <h1 className={styles.pageTitle}>Weekly Schedule Template</h1>
          <div className={styles.headerMeta}>Week of {weekBase}</div>
        </div>

        <div className={styles.toolbar}>
          <div className={styles.weekControls}>
            <button
              className={styles.navButton}
              onClick={() => setWeekBase(addDays(weekBase, -7))}
              aria-label="Previous week"
            >
              ◀
            </button>

            <input
              type="date"
              value={weekBase}
              onChange={(e) => setWeekBase(startOfWeekSat(e.target.value))}
              className={styles.datePicker}
            />

            <button
              className={styles.navButton}
              onClick={() => setWeekBase(addDays(weekBase, 7))}
              aria-label="Next week"
            >
              ▶
            </button>
          </div>

          <button className={styles.addButton}>Save Template</button>
        </div>
      </div>

      {/* Example team blocks (skeleton) */}
      <div className={styles.teamsWrapper}>
        {TEAMS.map((team) => (
          <div key={team.id} className={styles.teamCard}>
            <div className={styles.teamHeader}>
              <h2 className={styles.teamTitle}>{team.name}</h2>
              <div className={styles.teamActions}>
                <button
                  className={styles.smallButton}
                  onClick={() => handleLockToggle(team.id)}
                >
                  {isLocked[team.id] ? "Unlock" : "Lock"}
                </button>
                <button
                  className={styles.smallButton}
                  onClick={() => addAssociate(team.id)}
                  disabled={isLocked[team.id]}
                >
                  + Add
                </button>
              </div>
            </div>

            <div className={styles.table}>
              <div className={styles.tableRowHeader}>
                <div className={styles.cellName}>Name</div>
                {dayLabels.map((label) => (
                  <div key={label} className={styles.cellDay}>
                    {label}
                  </div>
                ))}
              </div>

              {(sorted[team.id] || []).map((member, idx) => (
                <div key={member.id} className={styles.tableRow}>
                  <div className={styles.cellName}>
                    <input
                      type="text"
                      value={member.name}
                      onChange={(e) =>
                        handleNameChange(team.id, idx, e.target.value)
                      }
                      disabled={isLocked[team.id]}
                      className={styles.nameInput}
                    />
                    <button
                      className={styles.removeButton}
                      onClick={() => removeAssociate(team.id, idx)}
                      disabled={isLocked[team.id]}
                      aria-label="Remove"
                    >
                      ×
                    </button>
                  </div>

                  {DAYS_OF_WEEK.map((day) => (
                    <div key={day} className={styles.cellDay}>
                      <input
                        type="checkbox"
                        checked={!!member.schedule[day]}
                        onChange={() =>
                          handleCheckboxChange(team.id, idx, day)
                        }
                        disabled={isLocked[team.id]}
                      />
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
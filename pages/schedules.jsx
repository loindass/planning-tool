"use client"; // ensures client rendering if you’re on Next 13+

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
  const back = (day - 6 + 7) % 7;
  d.setDate(d.getDate() - back);
  return toISODate(d);
};

export default function SchedulesPage() {
  const router = useRouter();
  const [isClient, setIsClient] = useState(false);
  const [weekBase, setWeekBase] = useState("");
  const [teamSchedules, setTeamSchedules] = useState({
    overnightAssociate: [],
    overnightMaintenance: [],
    modTeam: [],
    teamLead: [],
  });
  const [isLocked, setIsLocked] = useState({
    overnightAssociate: true,
    overnightMaintenance: true,
    modTeam: true,
    teamLead: true,
  });
  const [weekRosters, setWeekRosters] = useState({
    weekStart: "",
    days: [],
  });

  const TEAMS = [
    { id: "overnightAssociate", name: "Overnight Associate", targetHeadcount: 5 },
    { id: "overnightMaintenance", name: "Overnight Maintenance", targetHeadcount: 2 },
    { id: "modTeam", name: "Mod Team", targetHeadcount: 3 },
    { id: "teamLead", name: "Team Lead", targetHeadcount: 1 },
  ];

  // Initialize client-only values
  useEffect(() => {
    setIsClient(true);
    setWeekBase(startOfWeekSat(new Date()));

    // Load lock states from localStorage
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem("scheduleLocks");
      if (saved) setIsLocked(JSON.parse(saved));
    }
  }, []);

  // Only run effects after client mount
  useEffect(() => {
    if (!isClient || !weekBase) return;
    (async () => {
      try {
        const { data } = await axios.get("/api/app-data");
        const s = data.scheduleData || {};
        setTeamSchedules({
          overnightAssociate: s.overnightAssociate || [],
          overnightMaintenance: s.overnightMaintenance || [],
          modTeam: s.modTeam || [],
          teamLead: s.teamLead || [],
        });
      } catch {
        console.warn("Couldn't load schedule templates.");
      }
    })();
  }, [isClient, weekBase]);

  useEffect(() => {
    if (!isClient || !weekBase) return;
    let cancelled = false;
    (async () => {
      try {
        const res = await axios.get("/api/roster-range", {
          params: { weekStart: weekBase },
        });
        if (!cancelled)
          setWeekRosters(res.data || { weekStart: weekBase, days: [] });
      } catch {
        if (!cancelled) toast.error("Could not load weekly rosters.");
      }
    })();
    return () => (cancelled = true);
  }, [isClient, weekBase]);

  // Helpers
  const dateForDay = (day) => addDays(weekBase, DAY_OFFSETS[day]);

  const addAssociate = (team) => {
    if (isLocked[team]) return toast.info("Unlock this team to add a member.");
    const row = {
      id: Date.now().toString(),
      name: "",
      schedule: DAYS_OF_WEEK.reduce((a, d) => ({ ...a, [d]: false }), {}),
    };
    setTeamSchedules((p) => ({ ...p, [team]: [...p[team], row] }));
  };

  const removeAssociate = (team, idx) => {
    if (isLocked[team]) return toast.info("Unlock this team to remove a member.");
    setTeamSchedules((p) => ({
      ...p,
      [team]: p[team].filter((_, i) => i !== idx),
    }));
  };

  const handleNameChange = (team, idx, newName) => {
    if (isLocked[team]) return toast.info("Unlock to edit names.");
    setTeamSchedules((p) => {
      const list = [...p[team]];
      list[idx].name = newName;
      return { ...p, [team]: list };
    });
  };

  const handleCheckboxChange = (team, idx, day) => {
    if (isLocked[team]) return toast.info("Unlock to edit schedule.");
    setTeamSchedules((p) => {
      const list = [...p[team]];
      list[idx].schedule[day] = !list[idx].schedule[day];
      return { ...p, [team]: list };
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
      await axios.post("/api/app-data", { type: "schedule", data: payload });
      toast.success("Weekly schedule saved.");
    } catch {
      toast.error("Failed to save schedule.");
    }
  };

  const handleLockToggle = (team) => {
    setIsLocked((p) => {
      const next = { ...p, [team]: !p[team] };
      if (typeof window !== "undefined")
        localStorage.setItem("scheduleLocks", JSON.stringify(next));
      toast.info(`${team} schedule is now ${next[team] ? "locked" : "unlocked"}.`);
      return next;
    });
  };

  const handleLoadRoster = async (day) => {
    if (isLocked.overnightAssociate)
      return toast.info("Unlock Overnight Associate to load rosters.");
    const names = teamSchedules.overnightAssociate
      .filter((a) => a.schedule[day] && (a.name || "").trim())
      .map((a) => a.name.trim());
    if (!names.length) return toast.info(`No associates on ${day}.`);
    const date = dateForDay(day);
    if (!window.confirm(`Overwrite roster for ${date}?`)) return;
    const rows = names.map((n) => ({
      name: n,
      callOut: false,
      lc1: false,
      lc2: false,
      lc3: false,
      lc4: false,
    }));
    try {
      await axios.post("/api/roster-save", {
        id: `roster_${date}`,
        date,
        siteId: "NH-01",
        rows,
        roster: rows,
        finalTotalHoursSummary: rows.length * 6,
        version: 1,
      });
      toast.success(`Roster loaded for ${date}`);
      const refreshed = await axios.get("/api/roster-range", {
        params: { weekStart: weekBase },
      });
      setWeekRosters(refreshed.data || { weekStart: weekBase, days: [] });
      router.push(`/roster?date=${encodeURIComponent(date)}`);
    } catch {
      toast.error(`Failed to load roster for ${date}`);
    }
  };

  // Derived data
  const sorted = useMemo(() => {
    const out = {};
    TEAMS.forEach(({ id }) => (out[id] = [...teamSchedules[id]]));
    return out;
  }, [teamSchedules]);

  const dayLabels = useMemo(
    () => DAYS_OF_WEEK.map((d) => d.charAt(0).toUpperCase() + d.slice(1)),
    []
  );

  const rosterCounts = useMemo(() => {
    const days = Array.isArray(weekRosters.days) ? weekRosters.days : [];
    return days.map((d) =>
      typeof d?.overnightCount === "number"
        ? d.overnightCount
        : typeof d?.totalAssociates === "number"
        ? d.totalAssociates
        : 0
    );
  }, [weekRosters]);

  const uniqueOANames = useMemo(() => {
    const set = new Set();
    (weekRosters.days || []).forEach((d) =>
      (d.rows || []).forEach((r) => {
        const n = (r?.name || "").trim().toLowerCase();
        if (n) set.add(n);
      })
    );
    return set.size;
  }, [weekRosters]);

  if (!isClient || !weekBase) return null;

  // Header banner
  const HeaderBar = () => (
    <div className={styles.headerBanner}>
      <h1 className={styles.headerTitle}>Weekly Schedule</h1>
      <p className={styles.headerSub}>
        Coordinate and monitor weekly shift schedules across all teams.
      </p>
    </div>
  );

  const WeekRibbon = () => (
    <div className={styles.adjustWeekCard}>
      <div className={styles.adjustWeekControls}>
        <button
          className={styles.navIconBtn}
          aria-label="Previous week"
          onClick={() => setWeekBase(addDays(weekBase, -7))}
        >
          ◀
        </button>
        <input
          type="date"
          value={weekBase}
          onChange={(e) => setWeekBase(startOfWeekSat(e.target.value))}
        />
        <button
          className={styles.navIconBtn}
          aria-label="Next week"
          onClick={() => setWeekBase(addDays(weekBase, 7))}
        >
          ▶
        </button>
        <span className={styles.weekBadge}>Week of {weekBase} (Sat–Fri)</span>
      </div>
    </div>
  );

  return (
    <div className={styles.pageRoot}>
      <Tabs onSaveSchedule={handleSaveTemplate} />
      <HeaderBar />
      <WeekRibbon />

      {TEAMS.map((team) => {
        const templateCounts = DAYS_OF_WEEK.map(
          (d) => teamSchedules[team.id].filter((a) => a.schedule[d]).length
        );

        let labels = dayLabels;
        let values = templateCounts;

        if (team.id === "overnightAssociate") {
          const validRosters =
            rosterCounts.length === 7 && rosterCounts.some((n) => n > 0);
          values = validRosters ? rosterCounts : templateCounts;
          const total = validRosters
            ? uniqueOANames
            : new Set(
                teamSchedules.overnightAssociate
                  .filter((a) => (a.name || "").trim())
                  .map((a) => a.name.trim().toLowerCase())
              ).size;
          labels = [...dayLabels, "Total Associates"];
          values = [...values, total];
        }

        const suggestedMax = Math.max(team.targetHeadcount + 2, ...values);

        return (
          <section key={team.id} className={styles.teamCard}>
            <div className={styles.cardHeader}>
              <span className={styles.cardTitle}>{team.name}</span>
              <button
                className={`${styles.lockBtn} ${
                  isLocked[team.id] ? styles.locked : styles.unlocked
                }`}
                onClick={() => handleLockToggle(team.id)}
              >
                {isLocked[team.id] ? "Locked" : "Unlock"}
              </button>
            </div>

            <div className={styles.tableWrapper}>
              <table className={styles.scheduleTable}>
                <thead>
                  <tr>
                    <th className={styles.associateCol}>Associate</th>
                    {dayLabels.map((lbl, i) => (
                      <th key={lbl}>
                        <div className={styles.dayHeaderText}>{lbl}</div>
                        <div className={styles.dayHeaderDate}>
                          {dateForDay(DAYS_OF_WEEK[i])}
                        </div>
                      </th>
                    ))}
                    <th className={styles.actionCol}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {sorted[team.id].map((row, idx) => (
                    <tr key={row.id}>
                      <td>
                        <input
                          type="text"
                          value={row.name}
                          placeholder="Enter name"
                          onChange={(e) =>
                            handleNameChange(team.id, idx, e.target.value)
                          }
                          disabled={isLocked[team.id]}
                        />
                      </td>
                      {DAYS_OF_WEEK.map((d) => (
                        <td key={d}>
                          <input
                            type="checkbox"
                            checked={row.schedule[d]}
                            onChange={() =>
                              handleCheckboxChange(team.id, idx, d)
                            }
                            disabled={isLocked[team.id]}
                          />
                        </td>
                      ))}
                      <td>
                        <button
                          className={styles.removeBtn}
                          onClick={() => removeAssociate(team.id, idx)}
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
                        className={styles.addBtn}
                        onClick={() => addAssociate(team.id)}
                        disabled={isLocked[team.id]}
                      >
                        + Add {team.name}
                      </button>
                    </td>
                    {team.id === "overnightAssociate"
                      ? DAYS_OF_WEEK.map((d) => (
                          <td key={d}>
                            <button
                              className={styles.loadBtn}
                              onClick={() => handleLoadRoster(d)}
                              disabled={isLocked[team.id]}
                            >
                              Load Roster
                            </button>
                          </td>
                        ))
                      : dayLabels.map((lbl) => <td key={lbl} />)}
                    <td>
                      <button
                        className={`${styles.lockBtn} ${
                          isLocked[team.id] ? styles.locked : styles.unlocked
                        }`}
                        onClick={() => handleLockToggle(team.id)}
                      >
                        {isLocked[team.id] ? "Locked" : "Unlock"}
                      </button>
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>

            <div className={styles.chartCard}>
              <Bar
                data={{
                  labels,
                  datasets: [
                    {
                      label: `Scheduled ${team.name} Headcount`,
                      data: values,
                      backgroundColor: "rgba(28, 100, 242, 0.75)",
                      borderColor: "rgba(28, 100, 242, 1)",
                      borderWidth: 1,
                    },
                  ],
                }}
                options={{
                  responsive: true,
                  maintainAspectRatio: false,
                  scales: { y: { beginAtZero: true, suggestedMax } },
                  plugins: { legend: { display: true } },
                }}
              />
            </div>
          </section>
        );
      })}
    </div>
  );
}

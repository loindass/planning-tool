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

export default function SchedulePage() {
  const router = useRouter();
  const [weekBase, setWeekBase] = useState(() => startOfWeekSat(new Date()));
  const [teamSchedules, setTeamSchedules] = useState({
    overnightAssociate: [],
  });
  const [isLocked, setIsLocked] = useState({ overnightAssociate: true });
  const [weekRosters, setWeekRosters] = useState({
    weekStart: weekBase,
    days: [],
  });

  // Load weekly rosters
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await axios.get("/api/roster-range", {
          params: { weekStart: weekBase },
        });
        if (!cancelled)
          setWeekRosters(res.data || { weekStart: weekBase, days: [] });
      } catch (e) {
        toast.error("Could not load weekly rosters.");
        if (!cancelled) setWeekRosters({ weekStart: weekBase, days: [] });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [weekBase]);

  const addAssociate = () => {
    if (isLocked.overnightAssociate)
      return toast.info("Cannot add members while locked.");
    const newAssoc = {
      id: Date.now().toString(),
      name: "",
      schedule: DAYS_OF_WEEK.reduce((a, d) => ({ ...a, [d]: false }), {}),
    };
    setTeamSchedules((p) => ({
      ...p,
      overnightAssociate: [...p.overnightAssociate, newAssoc],
    }));
  };

  const handleNameChange = (idx, val) => {
    if (isLocked.overnightAssociate)
      return toast.info("Cannot edit names while locked.");
    setTeamSchedules((p) => {
      const list = [...p.overnightAssociate];
      list[idx].name = val;
      return { ...p, overnightAssociate: list };
    });
  };

  const handleCheckboxChange = (idx, day) => {
    if (isLocked.overnightAssociate)
      return toast.info("Cannot edit schedule while locked.");
    setTeamSchedules((p) => {
      const list = [...p.overnightAssociate];
      list[idx].schedule[day] = !list[idx].schedule[day];
      return { ...p, overnightAssociate: list };
    });
  };

  const handleRemove = (idx) => {
    if (isLocked.overnightAssociate)
      return toast.info("Cannot remove while locked.");
    setTeamSchedules((p) => ({
      ...p,
      overnightAssociate: p.overnightAssociate.filter((_, i) => i !== idx),
    }));
  };

  const handleLoadRoster = async (day) => {
    if (isLocked.overnightAssociate)
      return toast.info("Cannot load roster while locked.");
    const names = teamSchedules.overnightAssociate
      .filter((a) => a.schedule[day] && a.name.trim())
      .map((a) => a.name.trim());
    if (!names.length) return toast.info(`No associates on ${day}.`);
    const date = addDays(weekBase, DAY_OFFSETS[day]);
    if (
      !window.confirm(
        `Create or overwrite roster for ${date} from the ${day} schedule?`
      )
    )
      return;
    const rows = names.map((n) => ({ name: n }));
    try {
      await axios.post("/api/roster-save", {
        id: `roster_${date}`,
        date,
        siteId: "NH-01",
        rows,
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

  const handleLockToggle = () =>
    setIsLocked((p) => ({ overnightAssociate: !p.overnightAssociate }));

  const dayLabels = useMemo(
    () => DAYS_OF_WEEK.map((d) => d[0].toUpperCase() + d.slice(1)),
    []
  );

  const rosterCounts = useMemo(() => {
    const days = Array.isArray(weekRosters.days) ? weekRosters.days : [];
    return days.map((d) =>
      typeof d?.overnightCount === "number"
        ? d.overnightCount
        : d?.rows?.length || 0
    );
  }, [weekRosters]);

  return (
    <div className={styles.screen}>
      {/* HEADER */}
      <header className={styles.pageHeader}>
        <h1 className={styles.title}>Weekly Schedule</h1>
        <div className={styles.headerMeta}>
          Week of {weekBase || "Select date"}
        </div>
      </header>

      {/* WEEK CONTROLS */}
      <section className={styles.toolbarCard}>
        <div className={styles.toolbarContent}>
          <div className={styles.weekControls}>
            <button
              className={styles.navButton}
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
              className={styles.navButton}
              onClick={() => setWeekBase(addDays(weekBase, 7))}
            >
              ▶
            </button>
          </div>
          <button
            className={`${styles.inlineButton} ${styles.addButton}`}
            onClick={addAssociate}
          >
            + Add Overnight Associate
          </button>
        </div>
      </section>

      {/* TABLE */}
      <section className={styles.tableArea}>
        <div className={styles.tableScroll}>
          <table className={styles.scheduleTable}>
            <thead>
              <tr>
                <th className={`${styles.stickyColumn} ${styles.associateColumn}`}>
                  Associate
                </th>
                {dayLabels.map((lbl) => (
                  <th key={lbl} className={styles.dayColumn}>
                    {lbl}
                  </th>
                ))}
                <th className={styles.stickyAction}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {teamSchedules.overnightAssociate.map((assoc, idx) => (
                <tr key={assoc.id}>
                  <td className={`${styles.stickyColumn} ${styles.associateColumn}`}>
                    <input
                      type="text"
                      value={assoc.name}
                      onChange={(e) => handleNameChange(idx, e.target.value)}
                      placeholder="Enter Name"
                      disabled={isLocked.overnightAssociate}
                    />
                  </td>
                  {DAYS_OF_WEEK.map((d) => (
                    <td key={d}>
                      <input
                        type="checkbox"
                        checked={assoc.schedule[d]}
                        onChange={() => handleCheckboxChange(idx, d)}
                        disabled={isLocked.overnightAssociate}
                      />
                    </td>
                  ))}
                  <td className={styles.stickyAction}>
                    <button
                      className={`${styles.inlineButton} ${styles.removeButton}`}
                      onClick={() => handleRemove(idx)}
                    >
                      Remove
                    </button>
                  </td>
                </tr>
              ))}
              <tr>
                <td colSpan={1}>
                  <button
                    className={`${styles.inlineButton} ${styles.addButton}`}
                    onClick={addAssociate}
                  >
                    + Add Overnight Associate
                  </button>
                </td>
                {DAYS_OF_WEEK.map((d) => (
                  <td key={d}>
                    <button
                      className={styles.loadButton}
                      onClick={() => handleLoadRoster(d)}
                    >
                      Load Roster
                    </button>
                  </td>
                ))}
                <td className={styles.stickyAction}>
                  <button
                    className={`${styles.inlineButton} ${styles.lockButton} ${
                      isLocked.overnightAssociate ? styles.locked : ""
                    }`}
                    onClick={handleLockToggle}
                  >
                    {isLocked.overnightAssociate ? "Locked" : "Lock"}
                  </button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      {/* CHART */}
      <section className={styles.chartWrapper}>
        <div className={styles.chartHeader}>
          <h3>Coverage Preview</h3>
          <p>Scheduled Associate Headcount</p>
        </div>
        <div className={styles.chartSurface}>
          <Bar
            data={{
              labels: dayLabels,
              datasets: [
                {
                  label: "Scheduled Overnight Associates",
                  data: rosterCounts,
                  backgroundColor: "rgba(59,130,246,0.7)",
                  borderColor: "rgba(59,130,246,1)",
                  borderWidth: 1,
                },
              ],
            }}
            options={{
              responsive: true,
              maintainAspectRatio: false,
              scales: {
                y: { beginAtZero: true, ticks: { stepSize: 1 } },
              },
            }}
          />
        </div>
      </section>
    </div>
  );
}

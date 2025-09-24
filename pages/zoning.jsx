// pages/zoning.jsx
import React, { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/router";
import Tabs from "../components/Tabs";
import styles from "./Zoning.module.css";
import axios from "axios";
import { isoToday, parseISODate, addDays } from "../src/utils/date";

/** peopleNeeded = ceil(aisles * minutesPerAisle / minutesAvailable) */
const peopleNeeded = (units, minutesPerAisle, minutesAvailable) => {
  const u = Number(units) || 0;
  const mpa = Number(minutesPerAisle) || 0;
  const ma = Number(minutesAvailable) || 0;
  if (ma <= 0 || mpa <= 0) return 0;
  return Math.max(0, Math.ceil((u * mpa) / ma));
};

// ───────────────────────────────────────────────────────────────────────────────
// ZONES (original single Grocery + single Frozen; slotCount controls how many
// name dropdown boxes show inside each card: Grocery=5, Frozen=2, others=1)
// ───────────────────────────────────────────────────────────────────────────────
const ZONES = [
  /* Left wall & foods */
  { id: "dairy",   name: "Dairy",   top: 6,   left: 7,  width: 12,  height: 10, units: 1, slotCount: 1 },
  { id: "grocery", name: "Grocery", top: 30,  left: 7,  width: 12,  height: 25, units: 17, slotCount: 5 },
  { id: "frozen",  name: "Frozen",  top: 58,  left: 7,  width: 12,  height: 16, units: 6,  slotCount: 2 },

  { id: "liquids", name: "Liquids", top: 17.5, left: 7,  width: 12, height: 10, units: 1, slotCount: 1 },
  { id: "paper",   name: "Paper",   top: 15.5, left: 23, width: 11, height: 10, units: 0, slotCount: 1 },
  { id: "chem",    name: "Chem",    top: 15.5, left: 36, width: 11, height: 10, units: 0, slotCount: 1 },
  { id: "pets",    name: "Pets",    top: 15.5, left: 51, width: 11, height: 10, units: 0, slotCount: 1 },

  { id: "infants", name: "Infants", top: 30.5, left: 23, width: 12, height: 12, units: 0, slotCount: 1 },

  { id: "arts",     name: "Arts & Crafts",  top: 30, left: 51, width: 10, height:  8, units: 0, slotCount: 1 },
  { id: "party",    name: "Party Supplies", top: 40, left: 51, width: 10, height: 12, units: 0, slotCount: 1 },
  { id: "seasonal", name: "Seasonal",       top: 55, left: 51, width: 10, height: 13, units: 0, slotCount: 1 },

  { id: "home",     name: "Home",    top: 30, left: 63, width: 10, height: 18, units: 0, slotCount: 1 },
  { id: "kitchen",  name: "Kitchen", top: 50, left: 63, width: 10, height: 16, units: 0, slotCount: 1 },

  { id: "auto",     name: "Auto",     top: 15.5, left: 71, width: 7, height: 10, units: 0, slotCount: 1 },
  { id: "hardware", name: "Hardware", top: 15.5, left: 79, width: 9, height: 10, units: 0, slotCount: 1 },

  { id: "paint",    name: "Paint",   top: 30.5, left: 78, width: 10, height:  8, units: 0, slotCount: 1 },
  { id: "sports",   name: "Sports",  top: 44,   left: 78, width: 10, height: 12, units: 0, slotCount: 1 },
  { id: "toys",     name: "Toys",    top: 58,   left: 78, width: 10, height: 18, units: 0, slotCount: 1 },
  { id: "garden",   name: "Garden",  top: 82,   left: 88, width: 10, height: 12, units: 0, slotCount: 1 },

  /* Front smalls */
  { id: "pharmacy",  name: "Pharmacy",  top: 82, left: 58, width: 10, height: 12, units: 0, slotCount: 1 },
  { id: "hba",       name: "HBA",       top: 82, left: 70, width:  9, height: 12, units: 0, slotCount: 1 },
  { id: "cosmetics", name: "Cosmetics", top: 82, left: 80, width:  7, height: 12, units: 0, slotCount: 1 },
];

export default function ZoningPage() {
  const router = useRouter();
  const today = isoToday();
  const queryDate = typeof router.query.date === "string" ? router.query.date : today;

  const [date, setDate] = useState(queryDate);
  const [minutesAvailable, setMinutesAvailable] = useState(120);
  const [minutesPerAisle, setMinutesPerAisle]   = useState(10);
  const [crewAvailable, setCrewAvailable]       = useState(0);
  const [showTable, setShowTable]               = useState(false);

  // Roster names from Daily Roster tab (API: GET /api/roster?date=YYYY-MM-DD → [{name:"..."}, ...])
  const [roster, setRoster] = useState([]);      // ["Alice", "Bob", ...]

  // Zoning data
  const [zones, setZones] = useState(
    ZONES.map(z => ({
      ...z,
      units: z.units,
      assigned: 0,
      assignees: Array.from({ length: z.slotCount }).map(() => ""),
    }))
  );

  // Push router date on change
  useEffect(() => {
    if (date) router.replace({ pathname: router.pathname, query: { date } }, undefined, { shallow: true });
  }, [date]);

  // Load roster for date (robust to different API shapes and waits for router)
  useEffect(() => {
    if (!router.isReady || !date) return;

    const extractNames = (data) => {
      const pickName = (r) => {
        if (typeof r === "string") return r.trim();
        if (!r || typeof r !== "object") return "";
        return (
          r.name || r.fullName || r.displayName ||
          [r.firstName, r.lastName].filter(Boolean).join(" ") || ""
        ).trim();
      };

      const tryArrays = [
        Array.isArray(data) ? data : null,
        data && Array.isArray(data?.roster) ? data.roster : null,
        data && Array.isArray(data?.results) ? data.results : null,
        data && Array.isArray(data?.items) ? data.items : null,
        data && Array.isArray(data?.data) ? data.data : null,
      ].filter(Boolean);

      for (const arr of tryArrays) {
        const names = arr.map(pickName).filter(Boolean);
        if (names.length) return [...new Set(names)].sort((a,b)=>a.localeCompare(b));
      }
      return [];
    };

    let ignore = false;
    async function loadRoster() {
      const endpoints = [
        { url: "/api/roster", params: { date } },
        { url: "/api/daily-roster", params: { date } },
      ];
      try {
        let names = [];
        for (const ep of endpoints) {
          try {
            const res = await axios.get(ep.url, { params: ep.params });
            names = extractNames(res.data);
            if (names.length) break;
          } catch (e) {
            // try next endpoint
          }
        }
        if (!ignore) setRoster(names);
      } catch (e) {
        if (!ignore) setRoster([]);
        console.error("Roster load error", e);
      }
    }
    loadRoster();
    return () => { ignore = true; };
  }, [router.isReady, date]);

  const withSuggestions = useMemo(
    () => zones.map(z => ({
      ...z,
      suggested: peopleNeeded(z.units, minutesPerAisle, minutesAvailable),
    })),
    [zones, minutesPerAisle, minutesAvailable]
  );

  const totals = useMemo(
    () => withSuggestions.reduce(
      (acc, z) => {
        acc.units += Number(z.units) || 0;
        acc.suggested += z.suggested;
        acc.assigned += z.assigned || 0;
        return acc;
      },
      { units: 0, suggested: 0, assigned: 0 }
    ),
    [withSuggestions]
  );

  const setUnits = (id, units) =>
    setZones(prev => prev.map(z => (z.id === id ? { ...z, units } : z)));

  const setAssignee = (id, idx, name) =>
    setZones(prev => prev.map(z => (
      z.id !== id ? z : { ...z, assignees: z.assignees.map((v, i) => (i === idx ? name : v)) }
    )));

  const bump = (id, delta) =>
    setZones(prev => prev.map(z => (
      z.id === id ? { ...z, assigned: Math.max(0, (z.assigned || 0) + delta) } : z
    )));

  const handleSave = async () => {
    const payload = {
      date,
      minutesAvailable,
      minutesPerAisle,
      crewAvailable,
      zones: zones.map(({ id, name, units, assigned, assignees, top, left, width, height, slotCount }) => ({
        id, name, units, assigned, assignees, top, left, width, height, slotCount,
      })),
    };
    try {
      await axios.post("/api/zoning/save", payload);
      alert("Zoning saved.");
    } catch (e) {
      console.error(e);
      alert("Failed to save zoning.");
    }
  };

  const goDay = (n) => setDate(isoToday(parseISODate(addDays(parseISODate(date), n))));

  return (
    <div className={styles.page}>
      {/* Tabs with right-aligned Save button */}
      <Tabs onSaveZoning={handleSave} />

      {/* Date strip ABOVE the title, matching your other pages */}
      <div className={styles.dateBar}>
        <button className={styles.navBtn} onClick={() => goDay(-1)} aria-label="Previous Day">◀</button>
        <input
          type="date"
          value={date}
          onChange={(e) => setDate(e.target.value)}
          className={styles.dateInput}
        />
        <button className={styles.navBtn} onClick={() => goDay(+1)} aria-label="Next Day">▶</button>
      </div>

      <h1>Zoning</h1>

      {/* Top controls */}
      <section className={styles.controls}>
        <div className={styles.row}>
          <label>
            Minutes available
            <input
              type="number"
              min={0}
              value={minutesAvailable}
              onChange={e => setMinutesAvailable(Number(e.target.value))}
            />
          </label>
          <label>
            Minutes per aisle
            <input
              type="number"
              min={0}
              value={minutesPerAisle}
              onChange={e => setMinutesPerAisle(Number(e.target.value))}
            />
          </label>
          <label>
            Associates available
            <input
              type="number"
              min={0}
              value={crewAvailable}
              onChange={e => setCrewAvailable(Number(e.target.value))}
            />
          </label>

          <div className={styles.summaryPills}>
            <span>Aisles: <b>{totals.units}</b></span>
            <span>Suggested: <b>{totals.suggested}</b></span>
            <span>Assigned: <b>{totals.assigned}</b></span>
            <span>
              Remaining Associates: <b className={totals.assigned > crewAvailable ? styles.warn : ""}>{crewAvailable - totals.assigned}</b>
            </span>
          </div>
        </div>
      </section>

      {/* Map */}
      <section className={styles.mapCard}>
        <div className={styles.mapHeader}>Store Map</div>

        <div className={styles.canvasWrap}>
          <div className={styles.canvas}>
            <div className={styles.mapBg} aria-hidden="true" />

            {withSuggestions.map((z) => (
              <div
                key={z.id}
                className={styles.zone}
                style={{ top: `${z.top}%`, left: `${z.left}%`, width: `${z.width}%`, height: `${z.height}%` }}
              >
                <div className={styles.zoneHeader}>{z.name}</div>

                <div className={styles.zoneBody}>
                  <label className={styles.aisleRow}>
                    <span>Aisle:</span>
                    <input
                      className={styles.aisleInput}
                      type="number"
                      min={0}
                      value={z.units}
                      onChange={(e) => setUnits(z.id, Number(e.target.value))}
                    />
                  </label>

                  {/* Fixed number of select boxes per zone based on slotCount (map only) */}
                  {z.assignees.map((name, idx) => (
                    <select
                      key={idx}
                      className={styles.personSelect}
                      value={name}
                      onChange={(e) => setAssignee(z.id, idx, e.target.value)}
                    >
                      <option value="">— Select —</option>
                      {roster.map((r) => (
                        <option key={r} value={r}>{r}</option>
                      ))}
                    </select>
                  ))}

                  <div className={styles.suggestText}>
                    Suggested: <b>{z.suggested}</b>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Collapsible table (UNCHANGED layout: includes Assigned +/- and Gap; NO dropdowns) */}
      <section className={styles.tableCard} aria-label="Zoning Table">
        <div className={styles.cardHeader}>
          <button
            type="button"
            className={styles.collapseBtn}
            aria-expanded={showTable}
            onClick={() => setShowTable(s => !s)}
          >
            {showTable ? "Hide Table ▲" : "Show Table ▼"}
          </button>

          <div className={styles.pillsRight}>
            <span>Aisles: <b>{totals.units}</b></span>
            <span>Suggested: <b>{totals.suggested}</b></span>
            <span>Assigned: <b>{totals.assigned}</b></span>
            <span className={totals.assigned > crewAvailable ? styles.warn : ""}>
              Remaining Associates: <b>{crewAvailable - totals.assigned}</b>
            </span>
          </div>
        </div>

        {showTable && (
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Zone</th>
                  <th>Aisles</th>
                  <th>Suggested</th>
                  <th>Assigned</th>
                  <th>Gap</th>
                </tr>
              </thead>
              <tbody>
                {withSuggestions.map(z => (
                  <tr key={z.id}>
                    <td>{z.name}</td>
                    <td>
                      <input
                        type="number"
                        min={0}
                        value={z.units}
                        onChange={e => setUnits(z.id, Number(e.target.value))}
                        className={styles.inputCell}
                      />
                    </td>
                    <td className={styles.centerBold}>{z.suggested}</td>
                    <td>
                      <div className={styles.inlineAssign}>
                        <button onClick={() => bump(z.id, -1)} className={styles.smallBtn}>−</button>
                        <span className={styles.assignedNum}>{z.assigned}</span>
                        <button onClick={() => bump(z.id, +1)} className={styles.smallBtn}>＋</button>
                      </div>
                    </td>
                    <td className={z.assigned < z.suggested ? styles.neg : styles.pos}>
                      {z.assigned - z.suggested}
                    </td>
                  </tr>
                ))}
                <tr className={styles.totalRow}>
                  <td>Total</td>
                  <td>{totals.units}</td>
                  <td className={styles.centerBold}>{totals.suggested}</td>
                  <td>{totals.assigned}</td>
                  <td className={totals.assigned < totals.suggested ? styles.neg : styles.pos}>
                    {totals.assigned - totals.suggested}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
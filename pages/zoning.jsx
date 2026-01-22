// pages/zoning.jsx
import React, { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/router";
import axios from "axios";
import { toast } from "react-toastify";
import Tabs from "../components/Tabs";
import styles from "./Zoning.module.css";
import { isoToday, addDays } from "../src/utils/date";

/** peopleNeeded = ceil(aisles * minutesPerAisle / minutesAvailable) */
const peopleNeeded = (units, minutesPerAisle, minutesAvailable) => {
  const u = Number(units) || 0;
  const mpa = Number(minutesPerAisle) || 0;
  const ma = Number(minutesAvailable) || 0;
  if (ma <= 0 || mpa <= 0) return 0;
  return Math.max(0, Math.ceil((u * mpa) / ma));
};

// ───────────────────────────────────────────────────────────────────────────────
// ZONES (slotCount = how many dropdowns appear in the map card)
// ───────────────────────────────────────────────────────────────────────────────
const ZONES = [
  /* Left wall & foods */
  { id: "dairy", name: "Dairy", top: 1, left: 1, width: 12, height: 18, units: 0, slotCount: 1 },
  { id: "grocery", name: "Grocery", top: 38.5, left: 7, width: 12, height: 35, units: 0, slotCount: 5 },
  { id: "frozen", name: "Frozen", top: 75, left: 7, width: 12, height: 21, units: 0, slotCount: 2 },

  { id: "liquids", name: "Liquids", top: 19.5, left: 1, width: 12, height: 18, units: 0, slotCount: 1 },
  { id: "paper", name: "Paper", top: 15.5, left: 23, width: 11, height: 18, units: 0, slotCount: 1 },
  { id: "chem", name: "Chem", top: 15.5, left: 36, width: 11, height: 18, units: 0, slotCount: 1 },
  { id: "pets", name: "Pets", top: 15.5, left: 50, width: 11, height: 18, units: 0, slotCount: 1 },

  { id: "infants", name: "Infants", top: 38, left: 23, width: 12, height: 18, units: 0, slotCount: 1 },

  { id: "arts", name: "Arts & Crafts", top: 38, left: 38, width: 10, height: 18, units: 0, slotCount: 1 },
  { id: "party", name: "Celebration", top: 38, left: 51, width: 10, height: 18, units: 0, slotCount: 1 },
  { id: "seasonal", name: "Seasonal", top: 60, left: 51, width: 10, height: 18, units: 0, slotCount: 1 },

  { id: "home", name: "Home", top: 30, left: 63, width: 10, height: 18, units: 0, slotCount: 1 },
  { id: "kitchen", name: "Kitchen", top: 52, left: 63, width: 10, height: 18, units: 0, slotCount: 1 },

  { id: "auto", name: "Auto", top: 11, left: 66, width: 10, height: 18, units: 0, slotCount: 1 },
  { id: "hardware", name: "Hardware", top: 11, left: 79, width: 10, height: 18, units: 0, slotCount: 1 },

  { id: "paint", name: "Paint", top: 30.5, left: 76, width: 10, height: 18, units: 0, slotCount: 1 },
  { id: "sports", name: "Sports", top: 44, left: 88, width: 10, height: 18, units: 0, slotCount: 1 },
  { id: "toys", name: "Toys", top: 58, left: 76, width: 10, height: 18, units: 0, slotCount: 1 },
  { id: "garden", name: "Garden", top: 80, left: 88, width: 10, height: 18, units: 0, slotCount: 1 },

  /* Front smalls */
  { id: "pharmacy", name: "Pharmacy", top: 80, left: 56, width: 10, height: 18, units: 0, slotCount: 1 },
  { id: "hba", name: "HBA", top: 80, left: 68, width: 9, height: 18, units: 0, slotCount: 1 },
  { id: "cosmetics", name: "Cosmetics", top: 80, left: 78, width: 9, height: 18, units: 0, slotCount: 1 },
];

export default function ZoningPage() {
  const router = useRouter();
  const today = isoToday();
  const queryDate = typeof router.query.date === "string" ? router.query.date : today;

  const [date, setDate] = useState(queryDate);
  const [minutesAvailable, setMinutesAvailable] = useState(0);
  const [minutesPerAisle, setMinutesPerAisle] = useState(10);
  const [crewAvailable, setCrewAvailable] = useState(0);
  const [showTable, setShowTable] = useState(false);

  // Names list (from Daily Assignments first, then fall back to roster)
  const [names, setNames] = useState([]);

  // Zones state (assignees are what users change)
  const [zones, setZones] = useState(
    ZONES.map((z) => ({
      ...z,
      units: z.units,
      assignees: Array.from({ length: z.slotCount }).map(() => ""),
    }))
  );

  // Push ?date= in the URL
  useEffect(() => {
    if (!router.isReady || !date) return;
    router.replace({ pathname: router.pathname, query: { date } }, undefined, { shallow: true });
  }, [date, router]);

  // Load names from /api/shift-assignments (PRIMARY), then /api/roster (FALLBACK)
  useEffect(() => {
    if (!router.isReady || !date) return;

    const normalizeAssignmentNames = (doc) => {
      const rows = Array.isArray(doc?.rows)
        ? doc.rows
        : Array.isArray(doc?.assignments)
        ? doc.assignments
        : [];
      const pulled = rows.map((r) => (r?.name || r?.associateName || "").trim()).filter(Boolean);
      return [...new Set(pulled)].sort((a, b) => a.localeCompare(b));
    };

    const normalizeRosterNames = (doc) => {
      const rows = Array.isArray(doc?.rows) ? doc.rows : Array.isArray(doc?.roster) ? doc.roster : [];
      const pulled = rows.map((r) => (r?.name || "").trim()).filter(Boolean);
      return [...new Set(pulled)].sort((a, b) => a.localeCompare(b));
    };

    let cancel = false;

    (async () => {
      try {
        // 1) Daily Assignments
        let list = [];
        try {
          const a = await axios.get("/api/shift-assignments", { params: { date } });
          const aDoc = Array.isArray(a?.data) ? a.data[0] : a?.data || {};
          list = normalizeAssignmentNames(aDoc);
        } catch {
          // noop
        }

        // 2) Fallback: Roster
        if (!list.length) {
          try {
            const r = await axios.get("/api/roster", { params: { date } });
            const rDoc = Array.isArray(r?.data) ? r.data[0] : r?.data || {};
            list = normalizeRosterNames(rDoc);
          } catch {
            // noop
          }
        }

        if (!cancel) {
          setNames(list);
          setCrewAvailable((prev) => (prev && prev > 0 ? prev : list.length));
        }
      } catch {
        if (!cancel) setNames([]);
      }
    })();

    return () => {
      cancel = true;
    };
  }, [router.isReady, date]);

  // Compute derived values: suggested, assigned (from non-empty selects), and gap
  const computedZones = useMemo(() => {
    return zones.map((z) => {
      const suggested = peopleNeeded(z.units, minutesPerAisle, minutesAvailable);
      const assigned = z.assignees.filter(Boolean).length;
      const gap = assigned - suggested;
      return { ...z, suggested, assigned, gap };
    });
  }, [zones, minutesPerAisle, minutesAvailable]);

  // Totals for header/table
  const totals = useMemo(() => {
    return computedZones.reduce(
      (acc, z) => {
        acc.units += Number(z.units) || 0;
        acc.suggested += z.suggested || 0;
        acc.assigned += z.assigned || 0;
        return acc;
      },
      { units: 0, suggested: 0, assigned: 0 }
    );
  }, [computedZones]);

  // Handlers
  const setUnits = (id, units) =>
    setZones((prev) => prev.map((z) => (z.id === id ? { ...z, units } : z)));

  const setAssignee = (id, idx, name) =>
    setZones((prev) =>
      prev.map((z) =>
        z.id !== id ? z : { ...z, assignees: z.assignees.map((v, i) => (i === idx ? name : v)) }
      )
    );

  // ✅ Save handler with Heat-Map style toasts
  const handleSave = async () => {
    try {
      const payload = {
        id: `zoning-${date}`,
        date,
        siteId: "NH-01",
        minutesAvailable,
        minutesPerAisle,
        crewAvailable,
        zones: zones.map(({ id, name, units, assignees, top, left, width, height, slotCount }) => ({
          id,
          name,
          units,
          assignees,
          top,
          left,
          width,
          height,
          slotCount,
        })),
        version: 1,
      };

      await axios.post("/api/zoning-save", payload);

      toast.success(`Zoning Map saved for ${date}`);
      return true;
    } catch (e) {
      console.error(e);
      toast.error(`Save failed: ${e?.response?.data?.error || e.message}`);
      return false;
    }
  };

  const goDay = (n) => setDate(addDays(date, n));

  return (
    <div className={`pageContainer ${styles.zoningPage}`}>
      {/* IMPORTANT: pass the handler that actually toasts */}
      <Tabs onSaveZoning={handleSave} />

      <section className={styles.bannerSection}>
        <div className={styles.bannerContent}>
          <h1 className={styles.bannerTitle}>Zoning Map</h1>
          <p className={styles.bannerSubtitle}>Assign team members to store zones</p>
        </div>
      </section>

      {/* Date Bar (compact, centered, Grocery-style) */}
      <div className={styles.dateBar}>
        <button className={styles.navButton} type="button" onClick={() => goDay(-1)} aria-label="Previous day">
          ◀
        </button>

        <div className={styles.dateInputWrap}>
          <input className={styles.dateInput} type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </div>

        <button className={styles.navButton} type="button" onClick={() => goDay(1)} aria-label="Next day">
          ▶
        </button>
      </div>

      {/* Top controls */}
      <section className={`${styles.sectionCard} ${styles.controlsSection}`}>
        <div className={styles.inputsGrid}>
          <div className={styles.inputCard}>
            <label className={styles.inputLabel} htmlFor="minutesAvailable">
              Minutes Available
            </label>
            <input
              id="minutesAvailable"
              type="number"
              min={0}
              value={minutesAvailable}
              onChange={(e) => setMinutesAvailable(Number(e.target.value))}
              className={styles.numberInput}
            />
          </div>

          <div className={styles.inputCard}>
            <label className={styles.inputLabel} htmlFor="minutesPerAisle">
              Minutes Per Aisle
            </label>
            <input
              id="minutesPerAisle"
              type="number"
              min={0}
              value={minutesPerAisle}
              onChange={(e) => setMinutesPerAisle(Number(e.target.value))}
              className={styles.numberInput}
            />
          </div>

          <div className={styles.inputCard}>
            <label className={styles.inputLabel} htmlFor="crewAvailable">
              Associates Available
            </label>
            <input
              id="crewAvailable"
              type="number"
              min={0}
              value={crewAvailable}
              onChange={(e) => setCrewAvailable(Number(e.target.value))}
              className={styles.numberInput}
            />
          </div>
        </div>

        <div className={styles.metricsRow}>
          <div className={`${styles.metricCard} ${styles.metricPrimary}`}>
            <span className={styles.metricLabel}>Total Aisles</span>
            <span className={styles.metricValue}>{totals.units}</span>
          </div>
          <div className={`${styles.metricCard} ${styles.metricPrimary}`}>
            <span className={styles.metricLabel}>Suggested Associates</span>
            <span className={styles.metricValue}>{totals.suggested}</span>
          </div>
          <div className={`${styles.metricCard} ${styles.metricNeutral}`}>
            <span className={styles.metricLabel}>Assigned Associates</span>
            <span className={styles.metricValue}>{totals.assigned}</span>
          </div>
          <div
            className={`${styles.metricCard} ${
              crewAvailable - totals.assigned < 0 ? styles.metricWarning : styles.metricSuccess
            }`}
          >
            <span className={styles.metricLabel}>Remaining Associates</span>
            <span className={styles.metricValue}>{crewAvailable - totals.assigned}</span>
          </div>
        </div>
      </section>

      {/* Map */}
      <section className={`${styles.sectionCard} ${styles.mapSection}`}>
        <div className={styles.mapHeader}>
          <h2>Store Map</h2>
          <p>Visualize coverage and assignments across every zone.</p>
        </div>

        <div className={styles.canvasWrap}>
          <div className={styles.canvas}>
            <div className={styles.mapBg} aria-hidden="true" />

            {computedZones.map((z) => (
              <div
                key={z.id}
                className={styles.zone}
                style={{
                  top: `${z.top}%`,
                  left: `${z.left}%`,
                  width: `${z.width}%`,
                  height: `${z.height}%`,
                }}
              >
                <div className={styles.zoneHeader}>{z.name}</div>

                <div className={styles.zoneBody}>
                  <label className={styles.aisleRow}>
                    <span>Aisles</span>
                    <input
                      className={styles.aisleInput}
                      type="number"
                      min={0}
                      value={z.units}
                      onChange={(e) => setUnits(z.id, Number(e.target.value))}
                    />
                  </label>

                  {/* Dropdowns sourced from Daily Assignments */}
                  {z.assignees.map((name, idx) => (
                    <select
                      key={`${z.id}-${idx}`}
                      className={styles.personSelect}
                      value={name}
                      onChange={(e) => setAssignee(z.id, idx, e.target.value)}
                    >
                      <option value="">— Select —</option>
                      {names.map((n) => (
                        <option key={n} value={n}>
                          {n}
                        </option>
                      ))}
                    </select>
                  ))}

                  <div className={styles.suggestText}>
                    Suggested Coverage: <b>{z.suggested}</b>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Collapsible table (Assigned & Gap auto from dropdowns) */}
      <section className={`${styles.sectionCard} ${styles.tableSection}`} aria-label="Zoning Table">
        <div className={styles.tableHeader}>
          <div>
            <h2>Zoning Details</h2>
            <p>Review aisles, suggested staffing, and gaps for each area.</p>
          </div>
          <button
            type="button"
            className={styles.collapseBtn}
            aria-expanded={showTable}
            onClick={() => setShowTable((s) => !s)}
          >
            {showTable ? "Hide Table" : "Show Table"}
          </button>
        </div>

        <div className={styles.tableMetrics}>
          <div className={`${styles.metricPill} ${styles.metricPillPrimary}`}>
            Aisles <span>{totals.units}</span>
          </div>
          <div className={`${styles.metricPill} ${styles.metricPillPrimary}`}>
            Suggested <span>{totals.suggested}</span>
          </div>
          <div className={`${styles.metricPill} ${styles.metricPillNeutral}`}>
            Assigned <span>{totals.assigned}</span>
          </div>
          <div
            className={`${styles.metricPill} ${
              crewAvailable - totals.assigned < 0 ? styles.metricPillWarning : styles.metricPillSuccess
            }`}
          >
            Remaining <span>{crewAvailable - totals.assigned}</span>
          </div>
        </div>

        {showTable && (
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th scope="col">Zone</th>
                  <th scope="col">Aisles</th>
                  <th scope="col">Suggested</th>
                  <th scope="col">Assigned</th>
                  <th scope="col">Gap</th>
                </tr>
              </thead>
              <tbody>
                {computedZones.map((z) => (
                  <tr key={z.id}>
                    <td>{z.name}</td>
                    <td>
                      <input
                        type="number"
                        min={0}
                        value={z.units}
                        onChange={(e) => setUnits(z.id, Number(e.target.value))}
                        className={styles.inputCell}
                      />
                    </td>
                    <td className={styles.centerBold}>{z.suggested}</td>
                    <td className={styles.centerBold}>{z.assigned}</td>
                    <td className={z.gap < 0 ? styles.neg : styles.pos}>{z.gap}</td>
                  </tr>
                ))}
                <tr className={styles.totalRow}>
                  <td>Total</td>
                  <td>{totals.units}</td>
                  <td className={styles.centerBold}>{totals.suggested}</td>
                  <td className={styles.centerBold}>{totals.assigned}</td>
                  <td className={totals.assigned - totals.suggested < 0 ? styles.neg : styles.pos}>
                    {totals.assigned - totals.suggested}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* IMPORTANT: use handleSave here (the one that toasts) */}
      <button type="button" className={styles.fab} onClick={handleSave}>
        Save Zoning Map
      </button>
    </div>
  );
}

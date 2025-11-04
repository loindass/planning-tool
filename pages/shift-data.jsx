// pages/shift-data.jsx
import React, { useEffect, useMemo, useRef, useState } from "react";
import axios from "axios";
import { useRouter } from "next/router";
import { toast } from "react-toastify";

import Tabs from "../components/Tabs";
import styles from "./ShiftData.module.css";

import { sumRosterHours } from "../src/utils/hours";
import { addDays, isoToday, parseISODate } from "../src/utils/date";

/* ----------------------- Constants ----------------------- */
const ALL_DEPS = [
  // Food & Consumables group
  "Foods", "Liquids", "Candy", "Wine", "Dairy", "97 Wall", "Frozen", "Infants",
  "Paper", "Chem", "Pets", "OTC", "HBA", "Beauty",
  // General Merchandise group
  "Stationary", "Crafts", "Celebration", "Home Decor", "Bath & Shower",
  "Bedding", "Closet Organization", "Auto", "Hardware", "Motor Oil", "Paint",
  "Sporting", "Kitchen & Dining", "Furniture & Luggage", "Toys", "L&G", "Seasonal",
  // Apparel
  "Apparel",
];

const FNC_DEPS = [
  "Foods", "Liquids", "Candy", "Wine", "Dairy", "97 Wall", "Frozen", "Infants",
  "Paper", "Chem", "Pets", "OTC", "HBA", "Beauty",
];

const GM_DEPS = [
  "Stationary", "Crafts", "Celebration", "Home Decor", "Bath & Shower",
  "Bedding", "Closet Organization", "Auto", "Hardware", "Motor Oil", "Paint",
  "Sporting", "Kitchen & Dining", "Furniture & Luggage", "Toys", "L&G", "Seasonal",
];

const APPAREL_DEPS = ["Apparel"];

const defaultRateMap = Object.fromEntries(
  ALL_DEPS.map((d) => [d, d === "Apparel" ? 80 : 70])
);

const defaultWorkload = Object.fromEntries(
  ALL_DEPS.map((d) => [d, { cases: 0, breakCases: 0, hours: 0 }])
);

/* ----------------------- Helpers ----------------------- */
const fmt = (n, d = 2) => {
  const num = Number(n);
  return Number.isFinite(num) ? num.toFixed(d) : "";
};

const getDateParts = (isoDate) => {
  if (!isoDate) {
    return { dayName: "", longDate: "", shortDate: "" };
  }
  const safeDate = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(safeDate.getTime())) {
    return { dayName: "", longDate: isoDate, shortDate: isoDate };
  }
  return {
    dayName: safeDate.toLocaleDateString(undefined, { weekday: "long" }),
    longDate: safeDate.toLocaleDateString(undefined, { month: "long", day: "numeric", year: "numeric" }),
    shortDate: safeDate.toLocaleDateString(undefined, { month: "short", day: "numeric" }),
  };
};

const makeDefaultDoc = (date) => ({
  id: `shiftdata-${date}`,
  date,
  siteId: "NH-01",
  cph: { ...defaultRateMap },
  bcph: { ...defaultRateMap },
  workloadData: JSON.parse(JSON.stringify(defaultWorkload)),
  totals: { assocHours: 0, workloadHours: 0, gap: 0 },
  metrics: { hoursPVA: 0, callOutPct: 0 },
  notWorked: [],
  freight: { fdd: 0, hdvc1: 0, hdvc2: 0, rdc1: 0, rdc2: 0 },
  version: 1,
});

async function fetchRosterHours(date) {
  const { data } = await axios.get("/api/roster", {
    params: { date },
    headers: { "Cache-Control": "no-cache" },
  });

  const doc = Array.isArray(data) ? data[0] : data;

  const rows =
    Array.isArray(doc?.rows) ? doc.rows :
    Array.isArray(doc?.roster) ? doc.roster : [];

  const final = Number(doc?.finalTotalHoursSummary);
  return Number.isFinite(final) && final > 0 ? final : sumRosterHours(rows);
}

/* =========================================================
   Component
   ========================================================= */
export default function ShiftDataPage() {
  const router = useRouter();

  // Initialize date from query or today
  const qDate = parseISODate(router.query.date);
  const [date, setDate] = useState(qDate || isoToday());

  const [loading, setLoading] = useState(false);

  // Totals
  const [totalAssociateHours, setTotalAssociateHours] = useState(0);
  const [totalWorkLoadHours, setTotalWorkLoadHours] = useState(0);
  const [associateHoursToWorkLoad, setAssociateHoursToWorkLoad] = useState(0);

  // Rates & workload
  const [cph, setCph] = useState({ ...defaultRateMap });
  const [bcph, setBcph] = useState({ ...defaultRateMap });
  const [workloadData, setWorkloadData] = useState(
    JSON.parse(JSON.stringify(defaultWorkload))
  );

  // Freight & categories
  const [freight, setFreight] = useState({
    fdd: 0, hdvc1: 0, hdvc2: 0, rdc1: 0, rdc2: 0,
  });

  const [categoryBreakdown, setCategoryBreakdown] = useState({
    FoodAndConsumables: { hours: 0, suggestedStaffing: 0 },
    GeneralMerchandise: { hours: 0, suggestedStaffing: 0 },
    Apparel: { hours: 0, suggestedStaffing: 0 },
  });

  // Collapsible sections (default: collapsed)
  const [sectionsOpen, setSectionsOpen] = useState({
    cph: false,
    bcph: false,
    workload: false,
    freight: false,
  });

  // Simple CSS-height animation helpers (optional; works with your CSS)
  const cphRef = useRef(null);
  const bcphRef = useRef(null);
  const workloadRef = useRef(null);
  const freightRef = useRef(null);

  const styleFor = (ref, open) => ({
    maxHeight: open && ref.current ? `${ref.current.scrollHeight}px` : "0px",
    opacity: open ? 1 : 0,
    transition: "max-height 0.35s ease, opacity 0.35s ease",
    overflow: "hidden",
  });

  const cphStyle = styleFor(cphRef, sectionsOpen.cph);
  const bcphStyle = styleFor(bcphRef, sectionsOpen.bcph);
  const workloadStyle = styleFor(workloadRef, sectionsOpen.workload);
  const freightStyle = styleFor(freightRef, sectionsOpen.freight);

  const toggleSection = (k) => setSectionsOpen((p) => ({ ...p, [k]: !p[k] }));

  /* Keep ?date= in URL when changed */
  useEffect(() => {
    if (!router.isReady || !date) return;
    router.replace(
      { pathname: router.pathname, query: { date } },
      undefined,
      { shallow: true }
    );
  }, [date, router.isReady]); // eslint-disable-line

  /* Load the day’s doc & roster hours */
  useEffect(() => {
    let cancelled = false;
    if (!router.isReady || !date) return;

    (async () => {
      try {
        setLoading(true);

        // 1) Load shift-data doc
        const sd = await axios.get("/api/shift-data", { params: { date } });
        const raw = sd.data ?? null;
        const d = raw && raw.date ? raw : makeDefaultDoc(date);

        if (cancelled) return;

        const mergedCph = { ...defaultRateMap, ...(d.cph || {}) };
        const mergedBcph = { ...defaultRateMap, ...(d.bcph || {}) };

        const baseWorkload = JSON.parse(JSON.stringify(defaultWorkload));
        const saved = d.workloadData || {};
        const mergedWorkload = { ...baseWorkload };
        Object.keys(saved).forEach((dep) => {
          mergedWorkload[dep] = {
            ...(baseWorkload[dep] || { cases: 0, breakCases: 0, hours: 0 }),
            ...saved[dep],
          };
        });

        setCph(mergedCph);
        setBcph(mergedBcph);
        setWorkloadData(mergedWorkload);
        setFreight(d.freight || { fdd: 0, hdvc1: 0, hdvc2: 0, rdc1: 0, rdc2: 0 });

        // 2) Pull roster total hours for Associate Hours
        let assoc = 0;
        try {
          assoc = await fetchRosterHours(date);
        } catch (e) {
          console.warn("Roster hours unavailable; defaulting to 0", e);
        }

        // 3) Compute total workload hours
        const wl = mergedWorkload;
        const totalWL = Object.values(wl).reduce(
          (s, dep) => s + (Number(dep?.hours) || 0),
          0
        );

        if (!cancelled) {
          setTotalAssociateHours(assoc || 0);
          setTotalWorkLoadHours(totalWL || 0);
          setAssociateHoursToWorkLoad((assoc || 0) - (totalWL || 0));
        }
      } catch (e) {
        console.error("Shift-data load failed:", e?.response?.data || e);
        if (!cancelled) toast.error("Failed to load Shift Data for this day.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => { cancelled = true; };
  }, [date, router.isReady]);

  /* Recompute workload hours + category breakdown when inputs change */
  useEffect(() => {
    let totalWL = 0;
    const next = { ...workloadData };
    let changed = false;

    ALL_DEPS.forEach((dep) => {
      const depData = workloadData[dep] || { cases: 0, breakCases: 0 };
      const cases = parseFloat(depData.cases) || 0;
      const breaks = parseFloat(depData.breakCases) || 0;

      const effectiveCph = (cph[dep] || 70) || 1;
      const effectiveBcph = (bcph[dep] || 70) || 1;

      const hours = (cases / effectiveCph) + (breaks / effectiveBcph);
      if ((next[dep]?.hours ?? 0) !== hours) {
        next[dep] = { ...depData, hours };
        changed = true;
      }
      totalWL += hours;
    });

    if (changed) setWorkloadData(next);

    setTotalWorkLoadHours(totalWL);
    setAssociateHoursToWorkLoad((Number(totalAssociateHours) || 0) - totalWL);

    const fncHours = FNC_DEPS.reduce((s, d) => s + (next[d]?.hours || 0), 0);
    const gmHours = GM_DEPS.reduce((s, d) => s + (next[d]?.hours || 0), 0);
    const apparelHours = APPAREL_DEPS.reduce((s, d) => s + (next[d]?.hours || 0), 0);

    setCategoryBreakdown({
      FoodAndConsumables: { hours: fncHours, suggestedStaffing: fncHours / 6 },
      GeneralMerchandise: { hours: gmHours, suggestedStaffing: gmHours / 6 },
      Apparel: { hours: apparelHours, suggestedStaffing: apparelHours / 6 },
    });
  }, [workloadData, cph, bcph, totalAssociateHours]);

  /* Derived UI values */
  const dateParts = useMemo(() => getDateParts(date), [date]);
  const coveragePct = useMemo(() => {
    const assoc = Number(totalAssociateHours) || 0;
    const workload = Number(totalWorkLoadHours) || 0;
    if (!workload) return 0;
    return Math.max(0, Math.min(150, (assoc / workload) * 100));
  }, [totalAssociateHours, totalWorkLoadHours]);

  const totalCases = useMemo(
    () => Object.values(workloadData).reduce((s, i) => s + (i.cases || 0), 0),
    [workloadData]
  );
  const totalBreakCases = useMemo(
    () => Object.values(workloadData).reduce((s, i) => s + (i.breakCases || 0), 0),
    [workloadData]
  );
  const totalWorkloadHours = useMemo(
    () => Object.values(workloadData).reduce((s, i) => s + (i.hours || 0), 0),
    [workloadData]
  );

  const totalFreight = useMemo(
    () => (freight.fdd || 0) + (freight.hdvc1 || 0) + (freight.hdvc2 || 0) + (freight.rdc1 || 0) + (freight.rdc2 || 0),
    [freight]
  );

  /* Handlers */
  const handleCphChange = (dep, value) =>
    setCph((prev) => ({ ...prev, [dep]: parseFloat(value) || 0 }));

  const handleBcphChange = (dep, value) =>
    setBcph((prev) => ({ ...prev, [dep]: parseFloat(value) || 0 }));

  const handleWorkloadChange = (dep, field, value) =>
    setWorkloadData((prev) => ({
      ...prev,
      [dep]: { ...(prev[dep] || {}), [field]: parseFloat(value) || 0 },
    }));

  const handleResetShiftData = async () => {
    if (!date) return;
    const sure = window.confirm(
      `Reset ALL data for ${date} (roster, assignments, heat map, shift data, summary)?`
    );
    if (!sure) return;

    try {
      await axios.post("/api/day-reset", { date });

      const d = makeDefaultDoc(date);
      setCph(d.cph);
      setBcph(d.bcph);
      setWorkloadData(d.workloadData);
      setFreight(d.freight);
      setTotalAssociateHours(0);
      setTotalWorkLoadHours(0);
      setAssociateHoursToWorkLoad(0);

      toast.success(`Data for ${date} has been reset.`);
    } catch (e) {
      console.error("Reset failed:", e?.response?.data || e);
      toast.error(e?.response?.data?.error || "Failed to reset this day.");
    }
  };

  const handleSaveShiftData = async () => {
    try {
      const doc = {
        id: `shiftdata-${date}`,
        date,
        siteId: "NH-01",
        cph,
        bcph,
        workloadData,
        totalAssociateHours: Number(totalAssociateHours) || 0, // roster-driven
        totalWorkLoadHours: Number(totalWorkLoadHours) || 0,
        totals: {
          assocHours: Number(totalAssociateHours) || 0,
          workloadHours: Number(totalWorkLoadHours) || 0,
          gap:
            (Number(totalAssociateHours) || 0) -
            (Number(totalWorkLoadHours) || 0),
        },
        metrics: { hoursPVA: 0, callOutPct: 0 },
        notWorked: [],
        freight,
        version: 1,
      };

      const res = await axios.post("/api/shift-data-save", doc, {
        headers: { "Content-Type": "application/json" },
      });
      if (res.status === 200 || res.status === 201) {
        toast.success(`Shift Data saved for ${date}`);
      } else {
        toast.error("Failed to save Shift Data.");
      }
    } catch (e) {
      console.error("Save failed:", e?.response?.data || e);
      toast.error(e?.response?.data?.error || "An error occurred while saving.");
    }
  };

  /* Metric cards */
  const metricCards = [
    {
      key: "coverage",
      label: "Coverage to Workload",
      value: `${Math.round(coveragePct)}%`,
      detail: `${fmt(totalAssociateHours)}h scheduled • ${fmt(totalWorkLoadHours)}h needed`,
    },
    {
      key: "assoc",
      label: "Associate Hours",
      value: fmt(totalAssociateHours),
      detail: "Scheduled hours",
    },
    {
      key: "workload",
      label: "Workload Hours",
      value: fmt(totalWorkLoadHours),
      detail: "Hours required",
    },
    {
      key: "gap",
      label: "Gap",
      value: fmt(associateHoursToWorkLoad),
      detail: "Associate - workload",
    },
  ];

  return (
    <div className={styles.pageRoot}>
      <Tabs onSaveShiftData={handleSaveShiftData} onResetShiftData={handleResetShiftData} />

      <div className={styles.pageContent}>
        {/* Banner */}
        <header className={styles.bannerSection}>
          <div className={styles.bannerTextGroup}>
            {/* Title stays white via your CSS theme */}
            <h1 className={styles.bannerTitle}>Shift Data</h1>
            <p className={styles.bannerSubtitle}>
              Analyze workload, freight, and efficiency metrics for the selected shift.
            </p>
          </div>
        </header>

        {/* Date bar */}
        <div className={styles.dateBar}>
          <button
            type="button"
            className={styles.navButton}
            onClick={() => setDate(addDays(date, -1))}
            aria-label="Previous day"
          >
            ◀
          </button>
          <div className={styles.datePickerGroup}>
            <label className={styles.srOnly} htmlFor="shift-date-picker">
              Select date
            </label>
            <input
              id="shift-date-picker"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </div>
          <button
            type="button"
            className={styles.navButton}
            onClick={() => setDate(addDays(date, 1))}
            aria-label="Next day"
          >
            ▶
          </button>
        </div>

        {/* Metric cards grid */}
        <section className={styles.metricsSection}>
          <div className={styles.metricsGrid}>
            {metricCards.map((m) => (
              <div
                key={m.key}
                className={`${styles.metricCard} ${m.key === "coverage" ? styles.metricCardWide : ""}`}
              >
                <span className={styles.metricLabel}>{m.label}</span>
                <span className={styles.metricValue}>{m.value}</span>
                {m.detail && <span className={styles.metricDetail}>{m.detail}</span>}
                {m.key === "coverage" && (
                  <div className={styles.coverageBar}>
                    <div
                      className={styles.coverageFill}
                      style={{ width: `${Math.min(100, coveragePct)}%` }}
                    />
                  </div>
                )}
                {m.key === "coverage" && loading && (
                  <span className={styles.loadingPill}>Loading…</span>
                )}
              </div>
            ))}

            {/* Total Freight tile */}
            <div className={styles.metricCard}>
              <span className={styles.metricLabel}>Total Freight</span>
              <span className={styles.metricValue}>{totalFreight.toFixed(0)}</span>
              <span className={styles.metricDetail}>Combined volume</span>
            </div>

            {/* Category Breakdown tile (slightly larger via CSS class if you want) */}
            <div className={`${styles.metricCard} ${styles.categoryTile}`}>
              <span className={styles.metricLabel}>Category Breakdown</span>
              <div className={styles.categoryList}>
                <div className={styles.categoryRow}>
                  <span>Food &amp; Consumables</span>
                  <span className={styles.metricValue}>{fmt(categoryBreakdown.FoodAndConsumables.hours)}</span>
                </div>
                <div className={styles.categoryRow}>
                  <span>General Merchandise</span>
                  <span className={styles.metricValue}>{fmt(categoryBreakdown.GeneralMerchandise.hours)}</span>
                </div>
                <div className={styles.categoryRow}>
                  <span>Apparel</span>
                  <span className={styles.metricValue}>{fmt(categoryBreakdown.Apparel.hours)}</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Collapsible: CPH */}
        <div className={styles.collapsibleSection}>
          <button
            className={styles.collapsibleHeader}
            onClick={() => toggleSection("cph")}
            aria-expanded={sectionsOpen.cph}
          >
            <span>Cases Per Hour (CPH)</span>
            <span className={styles.chevron} aria-hidden="true">
              {sectionsOpen.cph ? "▼" : "▶"}
            </span>
          </button>
          <div ref={cphRef} className={styles.collapsibleContent} style={cphStyle}>
            <div className={styles.sectionCard}>
              <div className={styles.rateGrid}>
                {ALL_DEPS.map((dep, index) => (
                  <div
                    key={`cph-${dep}`}
                    className={`${styles.rateRow} ${index % 2 === 0 ? styles.rateRowEven : styles.rateRowOdd}`}
                  >
                    <label htmlFor={`cph-${dep}`}>{dep}</label>
                    <input
                      id={`cph-${dep}`}
                      type="number"
                      value={cph[dep] ?? ""}
                      onChange={(e) => handleCphChange(dep, e.target.value)}
                    />
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Collapsible: BCPH */}
        <div className={styles.collapsibleSection}>
          <button
            className={styles.collapsibleHeader}
            onClick={() => toggleSection("bcph")}
            aria-expanded={sectionsOpen.bcph}
          >
            <span>Breakpack Cases Per Hour (BCPH)</span>
            <span className={styles.chevron} aria-hidden="true">
              {sectionsOpen.bcph ? "▼" : "▶"}
            </span>
          </button>
          <div ref={bcphRef} className={styles.collapsibleContent} style={bcphStyle}>
            <div className={styles.sectionCard}>
              <div className={styles.rateGrid}>
                {ALL_DEPS.map((dep, index) => (
                  <div
                    key={`bcph-${dep}`}
                    className={`${styles.rateRow} ${index % 2 === 0 ? styles.rateRowEven : styles.rateRowOdd}`}
                  >
                    <label htmlFor={`bcph-${dep}`}>{dep}</label>
                    <input
                      id={`bcph-${dep}`}
                      type="number"
                      value={bcph[dep] ?? ""}
                      onChange={(e) => handleBcphChange(dep, e.target.value)}
                    />
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Collapsible: Workload Breakdown */}
        <div className={styles.collapsibleSection}>
          <button
            className={styles.collapsibleHeader}
            onClick={() => toggleSection("workload")}
            aria-expanded={sectionsOpen.workload}
          >
            <span>Workload Breakdown</span>
            <span className={styles.chevron} aria-hidden="true">
              {sectionsOpen.workload ? "▼" : "▶"}
            </span>
          </button>
          <div ref={workloadRef} className={styles.collapsibleContent} style={workloadStyle}>
            <div className={styles.sectionCard}>
              <div className={styles.tableWrapper}>
                <table className={styles.workloadTable}>
                  <thead>
                    <tr>
                      <th>Department</th>
                      <th>Cases</th>
                      <th>Breakpack</th>
                      <th>Hours</th>
                    </tr>
                  </thead>
                  <tbody>
                    {ALL_DEPS.map((dep, index) => (
                      <tr key={dep} className={index % 2 === 0 ? styles.rowEven : styles.rowOdd}>
                        <td>{dep}</td>
                        <td>
                          <input
                            type="number"
                            value={
                              workloadData[dep]?.cases === 0
                                ? ""
                                : (workloadData[dep]?.cases ?? "")
                            }
                            onChange={(e) => handleWorkloadChange(dep, "cases", e.target.value)}
                          />
                        </td>
                        <td>
                          <input
                            type="number"
                            value={
                              workloadData[dep]?.breakCases === 0
                                ? ""
                                : (workloadData[dep]?.breakCases ?? "")
                            }
                            onChange={(e) => handleWorkloadChange(dep, "breakCases", e.target.value)}
                          />
                        </td>
                        <td>
                          <span className={styles.hoursPill}>{fmt(workloadData[dep]?.hours)}</span>
                        </td>
                      </tr>
                    ))}
                    <tr className={`${styles.tableFooterRow} ${styles.rowOdd}`}>
                      <td>Total</td>
                      <td>{fmt(totalCases)}</td>
                      <td>{fmt(totalBreakCases)}</td>
                      <td><span className={styles.hoursPill}>{fmt(totalWorkloadHours)}</span></td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>

        {/* Collapsible: Freight Card */}
        <div className={styles.collapsibleSection}>
          <button
            className={styles.collapsibleHeader}
            onClick={() => toggleSection("freight")}
            aria-expanded={sectionsOpen.freight}
          >
            <span>Freight Card</span>
            <span className={styles.chevron} aria-hidden="true">
              {sectionsOpen.freight ? "▼" : "▶"}
            </span>
          </button>
          <div ref={freightRef} className={styles.collapsibleContent} style={freightStyle}>
            <div className={styles.sectionCard}>
              {[
                ["FDD", "fdd"],
                ["HDVC1", "hdvc1"],
                ["HDVC2", "hdvc2"],
                ["RDC1", "rdc1"],
                ["RDC2", "rdc2"],
              ].map(([label, key], idx) => (
                <div
                  key={key}
                  className={`${styles.rateRow} ${idx % 2 === 0 ? styles.rateRowEven : styles.rateRowOdd}`}
                >
                  <label htmlFor={`freight-${key}`}>{label}</label>
                  <input
                    id={`freight-${key}`}
                    type="number"
                    value={freight[key] === 0 ? "" : freight[key]}
                    onChange={(e) =>
                      setFreight((f) => ({ ...f, [key]: Number(e.target.value) || 0 }))
                    }
                  />
                </div>
              ))}
              <div className={`${styles.rateRow} ${styles.tableFooterRow}`}>
                <label>Total</label>
                <span className={styles.hoursPill}>{totalFreight.toFixed(0)}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

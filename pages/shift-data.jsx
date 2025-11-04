// pages/shift-data.jsx
import React, { useEffect, useMemo, useState } from "react";
import axios from "axios";
import { useRouter } from "next/router";
import { toast } from "react-toastify";
import Tabs from "../components/Tabs";
import styles from "./ShiftData.module.css";
import { sumRosterHours } from "../src/utils/hours";
import { addDays, isoToday, parseISODate } from "../src/utils/date";

/* ----------------------- Constants ----------------------- */
const ALL_DEPS = [
  "Foods","Liquids","Candy","Wine","Dairy","97 Wall","Frozen","Infants",
  "Paper","Chem","Pets","OTC","HBA","Beauty",
  "Stationary","Crafts","Celebration","Home Decor","Bath & Shower",
  "Bedding","Closet Organization","Auto","Hardware","Motor Oil","Paint",
  "Sporting","Kitchen & Dining","Furniture & Luggage","Toys",
  "L&G","Seasonal","Apparel",
];

const FNC_DEPS = [
  "Foods","Liquids","Candy","Wine","Dairy","97 Wall","Frozen","Infants",
  "Paper","Chem","Pets","OTC","HBA","Beauty",
];

const GM_DEPS = [
  "Stationary","Crafts","Celebration","Home Decor","Bath & Shower",
  "Bedding","Closet Organization","Auto","Hardware","Motor Oil","Paint",
  "Sporting","Kitchen & Dining","Furniture & Luggage","Toys","L&G",
  "Seasonal",
];

const APPAREL_DEPS = ["Apparel"];

const defaultRateMap = Object.fromEntries(
  ALL_DEPS.map((d) => [d, d === "Apparel" ? 80 : 70])
);
const defaultWorkload = Object.fromEntries(
  ALL_DEPS.map((d) => [d, { cases: 0, breakCases: 0, hours: 0 }])
);

const fmt = (n, d = 2) => {
  const num = Number(n);
  return Number.isFinite(num) ? num.toFixed(d) : "";
};

const getDateParts = (isoDate) => {
  if (!isoDate) {
    return {
      dayName: "",
      longDate: "",
      shortDate: "",
    };
  }

  const safeDate = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(safeDate.getTime())) {
    return {
      dayName: "",
      longDate: isoDate,
      shortDate: isoDate,
    };
  }

  return {
    dayName: safeDate.toLocaleDateString(undefined, { weekday: "long" }),
    longDate: safeDate.toLocaleDateString(undefined, {
      month: "long",
      day: "numeric",
      year: "numeric",
    }),
    shortDate: safeDate.toLocaleDateString(undefined, {
      month: "short",
      day: "numeric",
    }),
  };
};

/* ----------------------- Helpers ----------------------- */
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
  const { data } = await axios.get("/api/roster", { params: { date } });
  const doc = Array.isArray(data) ? data[0] : data;

  const rows =
    Array.isArray(doc?.rows) ? doc.rows :
    Array.isArray(doc?.roster) ? doc.roster : [];

  const final = Number(doc?.finalTotalHoursSummary);
  return Number.isFinite(final) && final > 0 ? final : sumRosterHours(rows);
}

/* ----------------------- Component ----------------------- */
export default function ShiftDataPage() {
  const router = useRouter();
  const qDate = parseISODate(router.query.date);

  // Day selection
  const [date, setDate] = useState(qDate || isoToday());
  const [loading, setLoading] = useState(false);

  // Core state
  const [totalAssociateHours, setTotalAssociateHours] = useState(0);
  const [totalWorkLoadHours, setTotalWorkLoadHours] = useState(0);
  const [associateHoursToWorkLoad, setAssociateHoursToWorkLoad] = useState(0);

  const [cph, setCph] = useState({ ...defaultRateMap });
  const [bcph, setBcph] = useState({ ...defaultRateMap });
  const [workloadData, setWorkloadData] = useState(
    JSON.parse(JSON.stringify(defaultWorkload))
  );

  const [freight, setFreight] = useState({
    fdd: 0, hdvc1: 0, hdvc2: 0, rdc1: 0, rdc2: 0,
  });

  const [categoryBreakdown, setCategoryBreakdown] = useState({
    FoodAndConsumables: { hours: 0, suggestedStaffing: 0 },
    GeneralMerchandise: { hours: 0, suggestedStaffing: 0 },
    Apparel: { hours: 0, suggestedStaffing: 0 },
  });

  /* ----------------------- Keep ?date= in the URL ----------------------- */
  useEffect(() => {
    if (!router.isReady || !date) return;
    router.replace(
      { pathname: router.pathname, query: { date } },
      undefined,
      { shallow: true }
    );
  }, [date, router.isReady]);

  /* ----------------------- Load everything for the day ----------------------- */
  useEffect(() => {
    if (!router.isReady || !date) return;

    let cancelled = false;

    (async () => {
      try {
        setLoading(true);

        // 1) Load shift-data doc (for cph/bcph/workload/freight). We do NOT trust saved assoc hours.
        const sd = await axios.get("/api/shift-data", { params: { date } });
        const raw = sd.data ?? null;
        const d = raw && raw.date ? raw : makeDefaultDoc(date);

        if (!cancelled) {
          const mergedCph = { ...defaultRateMap, ...(d.cph || {}) };
          const mergedBcph = { ...defaultRateMap, ...(d.bcph || {}) };

          const baseWorkload = JSON.parse(JSON.stringify(defaultWorkload));
          const savedWorkload = d.workloadData || {};
          const mergedWorkload = { ...baseWorkload };
          Object.keys(savedWorkload).forEach((dep) => {
            mergedWorkload[dep] = {
              ...(baseWorkload[dep] || { cases: 0, breakCases: 0, hours: 0 }),
              ...savedWorkload[dep],
            };
          });

          setCph(mergedCph);
          setBcph(mergedBcph);
          setWorkloadData(mergedWorkload);
          setFreight(d.freight || { fdd: 0, hdvc1: 0, hdvc2: 0, rdc1: 0, rdc2: 0 });
        }

        // 2) Always compute associate hours from the Daily Roster (Final Total Hours)
        let assoc = 0;
        try {
          assoc = await fetchRosterHours(date);
        } catch (e) {
          console.warn("Roster hours unavailable; defaulting to 0", e);
          assoc = 0;
        }

        // 3) Compute workload total from doc's workloadData
        const wl = d.workloadData || defaultWorkload;
        const totalWL = Object.values(wl).reduce((s, dep) => s + (Number(dep?.hours) || 0), 0);

        if (!cancelled) {
          setTotalAssociateHours(assoc || 0);
          setTotalWorkLoadHours(totalWL || 0);
          setAssociateHoursToWorkLoad((assoc || 0) - (totalWL || 0));
        }
      } catch (e) {
        console.error("Shift-data load failed:", e?.response?.data || e);
        if (!cancelled) toast.error("Failed to load day.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => { cancelled = true; };
  }, [date, router.isReady]);

  /* ----------------------- Recompute workload & breakdown ----------------------- */
  useEffect(() => {
    let newTotalWorkLoadHours = 0;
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
      newTotalWorkLoadHours += hours;
    });

    if (changed) setWorkloadData(next);

    setTotalWorkLoadHours(newTotalWorkLoadHours);
    setAssociateHoursToWorkLoad(
      (Number(totalAssociateHours) || 0) - newTotalWorkLoadHours
    );

    const fncHours = FNC_DEPS.reduce((s, d) => s + (next[d]?.hours || 0), 0);
    const gmHours = GM_DEPS.reduce((s, d) => s + (next[d]?.hours || 0), 0);
    const apparelHours = APPAREL_DEPS.reduce(
      (s, d) => s + (next[d]?.hours || 0),
      0
    );

    setCategoryBreakdown({
      FoodAndConsumables: { hours: fncHours, suggestedStaffing: fncHours / 6 },
      GeneralMerchandise: { hours: gmHours, suggestedStaffing: gmHours / 6 },
      Apparel: { hours: apparelHours, suggestedStaffing: apparelHours / 6 },
    });
  }, [workloadData, cph, bcph, totalAssociateHours]);

  /* ----------------------- Handlers ----------------------- */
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

      const res = await axios.post("/api/shift-data-save", doc);
      if (res.status === 200) {
        toast.success(`Shift Data saved for ${date}`);
      } else {
        toast.error("Failed to save Shift Data.");
      }
    } catch (e) {
      console.error("Save failed:", e?.response?.data || e);
      toast.error(e?.response?.data?.error || "An error occurred while saving.");
    }
  };

  /* ----------------------- Render ----------------------- */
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
    () =>
      (freight.fdd || 0) +
      (freight.hdvc1 || 0) +
      (freight.hdvc2 || 0) +
      (freight.rdc1 || 0) +
      (freight.rdc2 || 0),
    [freight]
  );

  const [sectionsOpen, setSectionsOpen] = useState({
    workload: true,
    freight: true,
    categories: true,
  });

  const toggleSection = (section) =>
    setSectionsOpen((prev) => ({ ...prev, [section]: !prev[section] }));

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
    {
      key: "freight",
      label: "Total Freight",
      value: totalFreight.toFixed(0),
      detail: "Combined volume",
    },
  ];

  return (
    <div className={styles.pageRoot}>
      <Tabs
        onSaveShiftData={handleSaveShiftData}
        onResetShiftData={handleResetShiftData}
      />

      <div className={styles.pageContent}>
        <header className={styles.bannerSection}>
          <div className={styles.bannerTextGroup}>
            <h1 className={styles.bannerTitle}>Shift Data</h1>
            <p className={styles.bannerSubtitle}>
              Analyze workload, freight, and efficiency metrics for the selected shift.
            </p>
          </div>
          <div className={styles.bannerDateGroup}>
            <span className={styles.bannerDay}>{dateParts.dayName || ""}</span>
            <span className={styles.bannerDate}>{dateParts.longDate || date}</span>
          </div>
        </header>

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
            <span className={styles.datePickerLabel}>{dateParts.shortDate || date}</span>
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

        <section className={styles.metricsSection}>
          <div className={styles.metricsGrid}>
            {metricCards.map((metric) => (
              <div
                key={metric.key}
                className={`${styles.metricCard} ${
                  metric.key === "coverage" ? styles.metricCardWide : ""
                }`}
              >
                <span className={styles.metricLabel}>{metric.label}</span>
                <span className={styles.metricValue}>{metric.value}</span>
                {metric.detail && (
                  <span className={styles.metricDetail}>{metric.detail}</span>
                )}
                {metric.key === "coverage" && (
                  <div className={styles.coverageBar}>
                    <div
                      className={styles.coverageFill}
                      style={{ width: `${Math.min(100, coveragePct)}%` }}
                    />
                  </div>
                )}
                {metric.key === "coverage" && loading && (
                  <span className={styles.loadingPill}>Loading…</span>
                )}
              </div>
            ))}
          </div>
        </section>

        <section className={styles.rateSection}>
          <div className={styles.sectionCard}>
            <div className={styles.sectionHeader}>
              <span className={styles.sectionEyebrow}>CPH</span>
              <h3 className={styles.sectionTitle}>Cases Per Hour</h3>
            </div>
            <div className={styles.rateGrid}>
              {ALL_DEPS.map((dep, index) => (
                <div
                  key={`cph-${dep}`}
                  className={`${styles.rateRow} ${
                    index % 2 === 0 ? styles.rateRowEven : styles.rateRowOdd
                  }`}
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

          <div className={styles.sectionCard}>
            <div className={styles.sectionHeader}>
              <span className={styles.sectionEyebrow}>BCPH</span>
              <h3 className={styles.sectionTitle}>Breakpack Cases Per Hour</h3>
            </div>
            <div className={styles.rateGrid}>
              {ALL_DEPS.map((dep, index) => (
                <div
                  key={`bcph-${dep}`}
                  className={`${styles.rateRow} ${
                    index % 2 === 0 ? styles.rateRowEven : styles.rateRowOdd
                  }`}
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
        </section>

        <div className={styles.sectionLayout}>
          <div className={styles.sectionColumn}>
            <div className={styles.collapsibleSection}>
              <button
                type="button"
                className={styles.collapsibleHeader}
                onClick={() => toggleSection("workload")}
                aria-expanded={sectionsOpen.workload}
              >
                <span>Workload Breakdown</span>
                <span className={styles.chevron} aria-hidden="true">
                  {sectionsOpen.workload ? "▼" : "▶"}
                </span>
              </button>
              <div
                className={`${styles.collapsibleContent} ${
                  sectionsOpen.workload ? styles.open : ""
                }`}
              >
                <div className={styles.sectionCard}>
                  <div className={styles.tableWrapper}>
                    <table className={styles.workloadTable}>
                      <thead>
                        <tr>
                          <th>Department</th>
                          <th>Cases</th>
                          <th>Breakpack Cases</th>
                          <th>Hours</th>
                        </tr>
                      </thead>
                      <tbody>
                        {ALL_DEPS.map((dep, index) => (
                          <tr
                            key={dep}
                            className={index % 2 === 0 ? styles.rowEven : styles.rowOdd}
                          >
                            <td>{dep}</td>
                            <td>
                              <input
                                type="number"
                                value={
                                  workloadData[dep]?.cases === 0
                                    ? ""
                                    : (workloadData[dep]?.cases ?? "")
                                }
                                onChange={(e) =>
                                  handleWorkloadChange(dep, "cases", e.target.value)
                                }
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
                                onChange={(e) =>
                                  handleWorkloadChange(dep, "breakCases", e.target.value)
                                }
                              />
                            </td>
                            <td>
                              <span className={styles.hoursPill}>
                                {fmt(workloadData[dep]?.hours)}
                              </span>
                            </td>
                          </tr>
                        ))}
                        <tr className={`${styles.tableFooterRow} ${styles.rowOdd}`}>
                          <td>Total</td>
                          <td>{fmt(totalCases)}</td>
                          <td>{fmt(totalBreakCases)}</td>
                          <td>
                            <span className={styles.hoursPill}>{fmt(totalWorkloadHours)}</span>
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className={styles.sectionColumn}>
            <div className={styles.collapsibleSection}>
              <button
                type="button"
                className={styles.collapsibleHeader}
                onClick={() => toggleSection("freight")}
                aria-expanded={sectionsOpen.freight}
              >
                <span>Freight Card</span>
                <span className={styles.chevron} aria-hidden="true">
                  {sectionsOpen.freight ? "▼" : "▶"}
                </span>
              </button>
              <div
                className={`${styles.collapsibleContent} ${
                  sectionsOpen.freight ? styles.open : ""
                }`}
              >
                <div className={`${styles.sectionCard} ${styles.summaryCard}`}>
                  <table className={styles.summaryTable}>
                    <tbody>
                      {[
                        ["FDD", "fdd"],
                        ["HDVC1", "hdvc1"],
                        ["HDVC2", "hdvc2"],
                        ["RDC1", "rdc1"],
                        ["RDC2", "rdc2"],
                      ].map(([label, key], index) => (
                        <tr
                          key={key}
                          className={index % 2 === 0 ? styles.rowEven : styles.rowOdd}
                        >
                          <td>{label}</td>
                          <td>
                            <input
                              type="number"
                              value={freight[key] === 0 ? "" : freight[key]}
                              onChange={(e) =>
                                setFreight((f) => ({
                                  ...f,
                                  [key]: Number(e.target.value) || 0,
                                }))
                              }
                            />
                          </td>
                        </tr>
                      ))}
                      <tr className={`${styles.tableFooterRow} ${styles.rowOdd}`}>
                        <td>Total</td>
                        <td>
                          <span className={styles.hoursPill}>{totalFreight.toFixed(0)}</span>
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            <div className={styles.collapsibleSection}>
              <button
                type="button"
                className={styles.collapsibleHeader}
                onClick={() => toggleSection("categories")}
                aria-expanded={sectionsOpen.categories}
              >
                <span>Category Breakdown</span>
                <span className={styles.chevron} aria-hidden="true">
                  {sectionsOpen.categories ? "▼" : "▶"}
                </span>
              </button>
              <div
                className={`${styles.collapsibleContent} ${
                  sectionsOpen.categories ? styles.open : ""
                }`}
              >
                <div className={`${styles.sectionCard} ${styles.summaryCard}`}>
                  <table className={`${styles.summaryTable} ${styles.categoryGrid}`}>
                    <tbody>
                      <tr className={styles.rowEven}>
                        <td>Food &amp; Consumables</td>
                        <td>
                          <span className={styles.hoursPill}>
                            {fmt(categoryBreakdown.FoodAndConsumables.hours)}
                          </span>
                        </td>
                        <td>
                          <span className={styles.hoursPill}>
                            {fmt(categoryBreakdown.FoodAndConsumables.suggestedStaffing)}
                          </span>
                        </td>
                      </tr>
                      <tr className={styles.rowOdd}>
                        <td>General Merchandise</td>
                        <td>
                          <span className={styles.hoursPill}>
                            {fmt(categoryBreakdown.GeneralMerchandise.hours)}
                          </span>
                        </td>
                        <td>
                          <span className={styles.hoursPill}>
                            {fmt(categoryBreakdown.GeneralMerchandise.suggestedStaffing)}
                          </span>
                        </td>
                      </tr>
                      <tr className={styles.rowEven}>
                        <td>Apparel</td>
                        <td>
                          <span className={styles.hoursPill}>
                            {fmt(categoryBreakdown.Apparel.hours)}
                          </span>
                        </td>
                        <td>
                          <span className={styles.hoursPill}>
                            {fmt(categoryBreakdown.Apparel.suggestedStaffing)}
                          </span>
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

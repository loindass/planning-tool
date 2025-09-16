// pages/shift-data.jsx
import React, { useEffect, useState } from "react";
import axios from "axios";
import { useRouter } from "next/router";
import { toast } from "react-toastify";

import Tabs from "../components/Tabs";
import styles from "./ShiftData.module.css";

/* ----------------------- Constants ----------------------- */
const ALL_DEPS = [
  "Foods","Liquids","Candy","Wine","Dairy","97 Wall","Frozen","Infants",
  "Paper","Chem","Pets","OTC","HBA","Beauty",
  "Stationary","Crafts","Celebration","Home Decor","Bath & Shower",
  "Bedding","Closet Organization","Auto","Hardware","Motor Oil","Paint",
  "Sporting","Kitchen & Dining","Furniture & Luggage","Toys",
  "Lawn and Gardening","Seasonal","Apparel",
];

const FNC_DEPS = [
  "Foods","Liquids","Candy","Wine","Dairy","97 Wall","Frozen","Infants",
  "Paper","Chem","Pets","OTC","HBA","Beauty",
];

const GM_DEPS = [
  "Stationary","Crafts","Celebration","Home Decor","Bath & Shower",
  "Bedding","Closet Organization","Auto","Hardware","Motor Oil","Paint",
  "Sporting","Kitchen & Dining","Furniture & Luggage","Toys","Lawn and Gardening",
  "Seasonal","Apparel",
];

const defaultRateMap = Object.fromEntries(ALL_DEPS.map((d) => [d, 70]));
const defaultWorkload = Object.fromEntries(
  ALL_DEPS.map((d) => [d, { cases: 0, breakCases: 0, hours: 0 }])
);

const fmt = (n, d = 2) =>
  typeof n === "number" && !Number.isNaN(n) ? n.toFixed(d) : "";

/* ----------------------- Helpers ----------------------- */
const isoToday = () => new Date().toISOString().split("T")[0];
const addDays = (iso, n) => {
  const dt = new Date(iso);
  dt.setDate(dt.getDate() + n);
  return dt.toISOString().split("T")[0];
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

/* ----- Same hour math used on Shift Summary (roster fallback) ----- */
const BASE_HOURS_PER_ASSOCIATE = 6;
function calcAssocHours(a) {
  let h = BASE_HOURS_PER_ASSOCIATE;
  if (a?.earlyIn8)   h += 2;
  if (a?.earlyIn830) h += 1.5;
  if (a?.earlyIn9)   h += 1;
  if (a?.lc1)        h += -3.3;
  if (a?.lc2)        h += -1.5;
  if (a?.lc3)        h += -0.9;
  if (a?.lc4)        h += -0.3;
  if (a?.nonStockFull) h += -6;
  if (a?.nonStockHalf) h += -3;
  if (a?.callOut)      h = 0;
  return Math.max(0, parseFloat(h.toFixed(2)));
}
function sumRosterHours(rows = []) {
  const active = rows.filter(r => (r?.name || "").trim() !== "");
  return active.reduce((s, a) => s + calcAssocHours(a), 0);
}

/* ----------------------- Component ----------------------- */
export default function ShiftDataPage() {
  const router = useRouter();
  const qDate = typeof router.query.date === "string" ? router.query.date : null;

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
  });

  /* ----------------------- Keep ?date= in the URL ----------------------- */
  useEffect(() => {
    if (!router.isReady) return;
    router.replace(
      { pathname: router.pathname, query: { date } },
      undefined,
      { shallow: true }
    );
  }, [date, router]);

  /* ----------------------- Load everything for the day ----------------------- */
  useEffect(() => {
    if (!router.isReady) return;

    let cancelled = false;

    (async () => {
      try {
        setLoading(true);

        // 1) Load shift-data
        const sd = await axios.get("/api/shift-data", { params: { date } });
        const raw = Array.isArray(sd.data) ? sd.data[0] : sd.data;
        const d = raw && raw.date ? raw : makeDefaultDoc(date);

        // seed UI
        if (!cancelled) {
          setCph(d.cph || { ...defaultRateMap });
          setBcph(d.bcph || { ...defaultRateMap });
          setWorkloadData(d.workloadData || JSON.parse(JSON.stringify(defaultWorkload)));
          setFreight(d.freight || { fdd: 0, hdvc1: 0, hdvc2: 0, rdc1: 0, rdc2: 0 });
        }

        // Prefer totals from doc (root or totals block)
        let assoc = Math.max(
          Number(d?.totals?.assocHours ?? 0) || 0,
          Number(d?.totalAssociateHours ?? 0) || 0
        );

        // 2) If missing, compute from roster the same way as Shift Summary
        if (!assoc) {
          try {
            const r = await axios.get("/api/roster", { params: { date } });
            const rosterDoc = Array.isArray(r.data) ? r.data[0] : r.data;

            const rows = Array.isArray(rosterDoc?.rows)
              ? rosterDoc.rows
              : Array.isArray(rosterDoc?.roster)
              ? rosterDoc.roster
              : [];

            const fromSummary = Number(rosterDoc?.finalTotalHoursSummary);
            if (Number.isFinite(fromSummary) && fromSummary > 0) {
              assoc = fromSummary;
            } else {
              const computed = sumRosterHours(rows);
              assoc = computed || (rows.length * 6);
            }
          } catch {
            // roster missing is okay
          }
        }

        // Workload total from doc data we already applied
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

    setCategoryBreakdown({
      FoodAndConsumables: { hours: fncHours, suggestedStaffing: fncHours / 6 },
      GeneralMerchandise: { hours: gmHours, suggestedStaffing: gmHours / 6 },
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
        // root + totals (keep both in sync for legacy readers)
        totalAssociateHours: Number(totalAssociateHours) || 0,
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
  return (
    <div className={styles.shiftDataContainer}>
      <Tabs
        onSaveShiftData={handleSaveShiftData}
        onResetShiftData={handleResetShiftData}
      />

      {/* Date toolbar */}
      <div style={{ display: "flex", gap: 8, alignItems: "center", margin: "12px 0" }}>
        <button onClick={() => setDate(addDays(date, -1))}>◀</button>
        <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        <button onClick={() => setDate(addDays(date, +1))}>▶</button>
        {loading && <span style={{ marginLeft: 8 }}>Loading…</span>}
      </div>

      <h2 className={styles.pageHeading}>Shift Data</h2>

      {/* CPH / BCPH */}
      <div className={styles.topHeaderSection}>
        <div className={styles.cphSection}>
          {/* CPH col */}
          <div className={styles.cphColumn}>
            <h3 className={styles.sectionTitle}>CPH (Cases Per Hour)</h3>
            <div className={styles.gridCols2Gap2}>
              {ALL_DEPS.map((dep, idx) => (
                <div
                  key={`cph-${dep}`}
                  className={`${styles.flexItemsCenterJustifyBetween} ${styles.cphEntryContainer} ${styles.labelSmall} ${
                    idx % 2 === 0 ? styles.cphRowEven : styles.cphRowOdd
                  }`}
                >
                  <label className={styles.labelSmall}>{dep}</label>
                  <input
                    type="number"
                    className={`${styles.w24} ${styles.inputYellow} ${styles.textRight}`}
                    value={cph[dep] ?? ""}
                    onChange={(e) => handleCphChange(dep, e.target.value)}
                  />
                </div>
              ))}
            </div>
          </div>

          {/* BCPH col */}
          <div className={styles.cphColumn}>
            <h3 className={styles.sectionTitle}>BCPH (Breakpack Cases Per Hour)</h3>
            <div className={styles.gridCols2Gap2}>
              {ALL_DEPS.map((dep, idx) => (
                <div
                  key={`bcph-${dep}`}
                  className={`${styles.flexItemsCenterJustifyBetween} ${styles.cphEntryContainer} ${styles.labelSmall} ${
                    idx % 2 === 0 ? styles.cphRowEven : styles.cphRowOdd
                  }`}
                >
                  <label className={styles.labelSmall}>{dep}</label>
                  <input
                    type="number"
                    className={`${styles.w24} ${styles.inputYellow} ${styles.textRight}`}
                    value={bcph[dep] ?? ""}
                    onChange={(e) => handleBcphChange(dep, e.target.value)}
                  />
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Totals row */}
      <div className={styles.gridCols3Gap4}>
        <div className={`${styles.displayBlue} ${styles.tableCell}`}>
          <label className={styles.labelSmall}>Total Associate Hours</label>
          <div className={`${styles.textRight} font-bold`}>{fmt(totalAssociateHours)}</div>
        </div>
        <div className={`${styles.displayBlue} ${styles.tableCell}`}>
          <label className={styles.labelSmall}>Total Workload Hours</label>
          <div className={`${styles.textRight} font-bold`}>{fmt(totalWorkLoadHours)}</div>
        </div>
        <div className={`${styles.displayBlue} ${styles.tableCell}`}>
          <label className={styles.labelSmall}>Associate Hours to Workload</label>
          <div className={`${styles.textRight} font-bold`}>{fmt(associateHoursToWorkLoad)}</div>
        </div>
      </div>

      {/* Lower 3-column grid: Workload | Freight | Category */}
      <div className={styles.gridCols3Gap4}>
        {/* Left: Workload Breakdown */}
        <div>
          <h3 className={styles.sectionTitle}>Workload Breakdown</h3>
          <div className={styles.overflowXAuto}>
            <table className={styles.tableContainer}>
              <thead>
                <tr>
                  <th className={`${styles.tableHeaderCell} ${styles.textLeft}`}>Department</th>
                  <th className={`${styles.tableHeaderCell} ${styles.textCenter}`}>Cases</th>
                  <th className={`${styles.tableHeaderCell} ${styles.textCenter}`}>Break Cases</th>
                  <th className={`${styles.tableHeaderCell} ${styles.textCenter}`}>Hours</th>
                </tr>
              </thead>
              <tbody>
                {ALL_DEPS.map((dep) => (
                  <tr key={dep} className={styles.tableRowHover}>
                    <td className={`${styles.tableCell} ${styles.textLeft}`}>{dep}</td>
                    <td className={`${styles.tableCell} ${styles.textCenter}`}>
                      <input
                        type="number"
                        className={`${styles.inputYellow} ${styles.textRight} border rounded`}
                        value={workloadData[dep]?.cases ?? ""}
                        onChange={(e) => handleWorkloadChange(dep, "cases", e.target.value)}
                      />
                    </td>
                    <td className={`${styles.tableCell} ${styles.textCenter}`}>
                      <input
                        type="number"
                        className={`${styles.inputYellow} ${styles.textRight} border rounded`}
                        value={workloadData[dep]?.breakCases ?? ""}
                        onChange={(e) => handleWorkloadChange(dep, "breakCases", e.target.value)}
                      />
                    </td>
                    <td className={`${styles.tableCell} ${styles.textCenter} ${styles.displayBlue}`}>
                      {fmt(workloadData[dep]?.hours)}
                    </td>
                  </tr>
                ))}
                <tr className={`${styles.tableRowHover} font-bold bg-gray-100`}>
                  <td className={`${styles.tableCell} ${styles.textLeft}`}>Total</td>
                  <td className={`${styles.tableCell} ${styles.textCenter}`}>
                    {fmt(Object.values(workloadData).reduce((s, i) => s + (i.cases || 0), 0))}
                  </td>
                  <td className={`${styles.tableCell} ${styles.textCenter}`}>
                    {fmt(Object.values(workloadData).reduce((s, i) => s + (i.breakCases || 0), 0))}
                  </td>
                  <td className={`${styles.tableCell} ${styles.textCenter} ${styles.displayBlue}`}>
                    {fmt(Object.values(workloadData).reduce((s, i) => s + (i.hours || 0), 0))}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        {/* Middle: Freight Card */}
        <div style={{ marginLeft: "140px" }}>
          <h3 className={styles.sectionTitle}>Freight Card</h3>
          <div className={styles.overflowXAuto}>
            <table className={styles.tableContainer}>
              <thead>
                <tr>
                  <th className={`${styles.tableHeaderCell} ${styles.textLeft}`}>Freight Card</th>
                  <th className={`${styles.tableHeaderCell} ${styles.textCenter}`}>Value</th>
                </tr>
              </thead>
              <tbody>
                {[
                  ["FDD", "fdd"],
                  ["HDVC", "hdvc1"],
                  ["HDVC", "hdvc2"],
                  ["RDC", "rdc1"],
                  ["RDC", "rdc2"],
                ].map(([label, key]) => (
                  <tr className={styles.tableRowHover} key={key}>
                    <td className={`${styles.tableCell} ${styles.textLeft}`}>{label}</td>
                    <td className={`${styles.tableCell} ${styles.textCenter}`}>
                      <input
                        type="number"
                        className={`${styles.inputYellow} ${styles.textRight}`}
                        value={freight[key]}
                        onChange={(e) =>
                          setFreight((f) => ({ ...f, [key]: Number(e.target.value) || 0 }))
                        }
                      />
                    </td>
                  </tr>
                ))}
                <tr className={`${styles.tableRowHover} font-bold`}>
                  <td className={`${styles.tableCell} ${styles.textLeft}`}>Total</td>
                  <td className={`${styles.tableCell} ${styles.textCenter} ${styles.displayBlue}`}>
                    {(
                      (freight.fdd || 0) +
                      (freight.hdvc1 || 0) +
                      (freight.hdvc2 || 0) +
                      (freight.rdc1 || 0) +
                      (freight.rdc2 || 0)
                    ).toFixed(0)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        {/* Right: Category Breakdown */}
        <div>
          <h3 className={styles.sectionTitle}>Category Breakdown</h3>
          <div className={styles.overflowXAuto}>
            <table className={styles.tableContainer}>
              <thead>
                <tr>
                  <th className={`${styles.tableHeaderCell} ${styles.textLeft}`}>Category Breakdown</th>
                  <th className={`${styles.tableHeaderCell} ${styles.textCenter}`}>Hours</th>
                  <th className={`${styles.tableHeaderCell} ${styles.textCenter}`}>Suggested Staffing</th>
                </tr>
              </thead>
              <tbody>
                <tr className={styles.tableRowHover}>
                  <td className={`${styles.tableCell} ${styles.textLeft}`}>Food and Consumables</td>
                  <td className={`${styles.tableCell} ${styles.textCenter} ${styles.displayBlue}`}>
                    {fmt(categoryBreakdown.FoodAndConsumables.hours)}
                  </td>
                  <td className={`${styles.tableCell} ${styles.textCenter} ${styles.displayBlue}`}>
                    {fmt(categoryBreakdown.FoodAndConsumables.suggestedStaffing)}
                  </td>
                </tr>
                <tr className={styles.tableRowHover}>
                  <td className={`${styles.tableCell} ${styles.textLeft}`}>General Merchandise</td>
                  <td className={`${styles.tableCell} ${styles.textCenter} ${styles.displayBlue}`}>
                    {fmt(categoryBreakdown.GeneralMerchandise.hours)}
                  </td>
                  <td className={`${styles.tableCell} ${styles.textCenter} ${styles.displayBlue}`}>
                    {fmt(categoryBreakdown.GeneralMerchandise.suggestedStaffing)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}

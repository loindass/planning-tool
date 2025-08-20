// pages/shift-data.jsx
import React, { useState, useEffect } from "react";
import axios from "axios";
import Tabs from "../components/Tabs";
import styles from "./ShiftData.module.css";
import { toast } from "react-toastify";
import { useRouter } from "next/router";

/* ----------------------- Constants ----------------------- */
const allDepartments = [
  "Foods","Liquids","Candy","Wine","Dairy","97 Wall","Frozen","Infants",
  "Paper","Chem","Pets","OTC","HBA","Beauty",
  "Stationary","Crafts","Celebration","Home Decor","Bath & Shower",
  "Bedding","Closet Organization","Auto","Hardware","Motor Oil","Paint",
  "Sporting","Kitchen & Dining","Furniture & Luggage","Toys",
  "L&G","Seasonal","Apparel",
];

const foodAndConsumablesDepartments = [
  "Foods","Liquids","Candy","Wine","Dairy","97 Wall","Frozen","Infants",
  "Paper","Chem","Pets","OTC","HBA","Beauty",
];

const generalMerchandiseDepartments = [
  "Stationary","Crafts","Celebration","Home Decor","Bath & Shower",
  "Bedding","Closet Organization","Auto","Hardware","Motor Oil","Paint",
  "Sporting","Kitchen & Dining","Furniture & Luggage","Toys","L&G",
  "Seasonal","Apparel",
];

const defaultRateMap = Object.fromEntries(allDepartments.map(d => [d, 70]));
const defaultWorkload = Object.fromEntries(
  allDepartments.map(d => [d, { cases: 0, breakCases: 0, hours: 0 }])
);

const formatNumber = (num, decimals = 2) =>
  typeof num === "number" && !Number.isNaN(num) ? num.toFixed(decimals) : "";

/* ----------------------- Helpers ----------------------- */
const isoToday = () => new Date().toISOString().split("T")[0];
const addDays = (iso, n) => {
  const d = new Date(iso);
  d.setDate(d.getDate() + n);
  return d.toISOString().split("T")[0];
};
const makeDefaultDoc = (date) => ({
  id: `shiftdata-${date}`,
  date,
  siteId: "NH-01",
  cph: defaultRateMap,
  bcph: defaultRateMap,
  workloadData: defaultWorkload,
  totals: { assocHours: 0, workloadHours: 0, gap: 0 },
  metrics: { hoursPVA: 0, callOutPct: 0 },
  notWorked: [],
  freight: { fdd: 0, hdvc1: 0, hdvc2: 0, rdc1: 0, rdc2: 0 },
  version: 1,
});

/* ----------------------- Component ----------------------- */
export default function ShiftDataPage() {
  const router = useRouter();
  const qDate = typeof router.query.date === "string" ? router.query.date : null;

  // Day selection
  const [date, setDate] = useState(qDate || isoToday());

  // Core state
  const [totalAssociateHours, setTotalAssociateHours] = useState(0);
  const [totalWorkLoadHours, setTotalWorkLoadHours] = useState(0);
  const [associateHoursToWorkLoad, setAssociateHoursToWorkLoad] = useState(0);

  const [cph, setCph] = useState(defaultRateMap);
  const [bcph, setBcph] = useState(defaultRateMap);
  const [workloadData, setWorkloadData] = useState(defaultWorkload);

  const [categoryBreakdown, setCategoryBreakdown] = useState({
    FoodAndConsumables: { hours: 0, suggestedStaffing: 0 },
    GeneralMerchandise: { hours: 0, suggestedStaffing: 0 },
  });

  const [freight, setFreight] = useState({
    fdd: 0, hdvc1: 0, hdvc2: 0, rdc1: 0, rdc2: 0,
  });

  const [loading, setLoading] = useState(false);

  /* ----------------------- Keep URL in sync ----------------------- */
  useEffect(() => {
    if (!router.isReady) return;
    router.replace({ pathname: router.pathname, query: { date } }, undefined, { shallow: true });
  }, [date, router]);

  /* ----------------------- Load Shift Data for the day ----------------------- */
  useEffect(() => {
    if (!router.isReady) return;

    (async () => {
      try {
        setLoading(true);

        // Load shift data
        const res = await axios.get("/api/shift-data", { params: { date } });
        const doc = Array.isArray(res.data) ? res.data[0] : res.data;
        const d = doc && doc.date ? doc : makeDefaultDoc(date);

        setCph(d.cph || defaultRateMap);
        setBcph(d.bcph || defaultRateMap);
        setWorkloadData(d.workloadData || defaultWorkload);
        setFreight(
          d.freight || { fdd: 0, hdvc1: 0, hdvc2: 0, rdc1: 0, rdc2: 0 }
        );

        // CHANGED: prefer totals.*, then fall back to legacy roots; if both present, take the max
        const assoc = Math.max(
          Number(d?.totals?.assocHours ?? 0) || 0,
          Number(d?.totalAssociateHours ?? 0) || 0
        );
        const work = Math.max(
          Number(d?.totals?.workloadHours ?? 0) || 0,
          Number(d?.totalWorkLoadHours ?? 0) || 0
        );

        setTotalAssociateHours(assoc);
        setTotalWorkLoadHours(work);
        setAssociateHoursToWorkLoad(assoc - work);
      } catch (e) {
        console.error("Failed to fetch shift-data:", e?.response?.data || e.message);
        toast.error("Failed to load day.");
      } finally {
        setLoading(false);
      }
    })();
  }, [date, router.isReady]);

  /* ----------------------- Backfill assoc hours from Roster ----------------------- */
  useEffect(() => {
    (async () => {
      try {
        const r = await axios.get("/api/roster", { params: { date } });
        const rosterDoc = Array.isArray(r.data) ? r.data[0] : r.data;

        // CHANGED: support new API shape and compute fallback if total is missing
        const rows = Array.isArray(rosterDoc?.rows)
          ? rosterDoc.rows
          : Array.isArray(rosterDoc?.roster)
          ? rosterDoc.roster
          : [];

        let hours = Number(rosterDoc?.finalTotalHoursSummary);
        if (!Number.isFinite(hours)) {
          hours = rows.length * 6; // fallback: 6 hours per active associate
        }

        if (Number.isFinite(hours)) {
          setTotalAssociateHours(hours);
          setAssociateHoursToWorkLoad(hours - (Number(totalWorkLoadHours) || 0));
        }
      } catch {
        // it's okay if roster isn't there yet
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [date]);

  /* ----------------------- Recompute workload & breakdown ----------------------- */
  useEffect(() => {
    let newTotalWorkLoadHours = 0;
    const newData = { ...workloadData };
    let changed = false;

    allDepartments.forEach(dep => {
      const depData = workloadData[dep] || { cases: 0, breakCases: 0 };
      const cases = parseFloat(depData.cases) || 0;
      const breaks = parseFloat(depData.breakCases) || 0;

      const effectiveCph = (cph[dep] || 70) === 0 ? 1 : (cph[dep] || 70);
      const effectiveBcph = (bcph[dep] || 70) === 0 ? 1 : (bcph[dep] || 70);

      const hours = cases / effectiveCph + breaks / effectiveBcph;

      if (newData[dep]?.hours !== hours) {
        newData[dep] = { ...depData, hours };
        changed = true;
      }
      newTotalWorkLoadHours += hours;
    });

    if (changed) setWorkloadData(newData);

    setTotalWorkLoadHours(newTotalWorkLoadHours);
    setAssociateHoursToWorkLoad((Number(totalAssociateHours) || 0) - newTotalWorkLoadHours);

    const foodHours = foodAndConsumablesDepartments.reduce(
      (sum, d) => sum + (newData[d]?.hours || 0),
      0
    );
    const gmHours = generalMerchandiseDepartments.reduce(
      (sum, d) => sum + (newData[d]?.hours || 0),
      0
    );

    setCategoryBreakdown({
      FoodAndConsumables: { hours: foodHours, suggestedStaffing: foodHours / 6 },
      GeneralMerchandise: { hours: gmHours, suggestedStaffing: gmHours / 6 },
    });
  }, [workloadData, cph, bcph, totalAssociateHours]);

  /* ----------------------- Handlers ----------------------- */
  const handleCphChange = (department, value) =>
    setCph(prev => ({ ...prev, [department]: parseFloat(value) || 0 }));

  const handleBcphChange = (department, value) =>
    setBcph(prev => ({ ...prev, [department]: parseFloat(value) || 0 }));

  const handleWorkloadChange = (department, field, value) =>
    setWorkloadData(prev => ({
      ...prev,
      [department]: { ...(prev[department] || {}), [field]: parseFloat(value) || 0 },
    }));

  const handleResetShiftData = async () => {
    if (window.confirm("Reset ALL shift data (roster, assignments, summary)?")) {
      try {
        await axios.post("/api/app-data", { type: "reset_all_data" });
        toast.success("All shift data has been reset!");
        window.location.reload();
      } catch (error) {
        console.error("Error resetting shift data:", error);
        toast.error("An error occurred while resetting the data.");
      }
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
        // keep both legacy roots and canonical totals block in sync
        totalAssociateHours: Number(totalAssociateHours) || 0,
        totalWorkLoadHours: Number(totalWorkLoadHours) || 0,
        totals: {
          assocHours: Number(totalAssociateHours) || 0,
          workloadHours: Number(totalWorkLoadHours) || 0,
          gap: (Number(totalAssociateHours) || 0) - (Number(totalWorkLoadHours) || 0),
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
    } catch (error) {
      console.error("Error saving Shift Data:", error?.response?.data || error.message);
      toast.error(error?.response?.data?.error || "An error occurred while saving Shift Data.");
    }
  };

  /* ----------------------- Render ----------------------- */
  return (
    <div className={styles.shiftDataContainer}>
      <Tabs onSaveShiftData={handleSaveShiftData} onResetShiftData={handleResetShiftData} />

      {/* Date toolbar */}
      <div style={{ display: "flex", gap: 8, alignItems: "center", margin: "12px 0" }}>
        <button onClick={() => setDate(addDays(date, -1))}>◀</button>
        <input type="date" value={date} onChange={e => setDate(e.target.value)} />
        <button onClick={() => setDate(addDays(date, +1))}>▶</button>
        {loading && <span style={{ marginLeft: 8 }}>Loading…</span>}
      </div>

      <h2 className={styles.pageHeading}>Shift Data</h2>

      {/* CPH / BCPH */}
      <div className={styles.topHeaderSection}>
        <div className={styles.cphSection}>
          {/* CPH column */}
          <div className={styles.cphColumn}>
            <h3 className={styles.sectionTitle}>CPH (Cases Per Hour)</h3>
            <div className={styles.gridCols2Gap2}>
              {allDepartments.map((dep, idx) => (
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
                    onChange={e => handleCphChange(dep, e.target.value)}
                  />
                </div>
              ))}
            </div>
          </div>

          {/* BCPH column */}
          <div className={styles.cphColumn}>
            <h3 className={styles.sectionTitle}>BCPH (Breakpack Cases Per Hour)</h3>
            <div className={styles.gridCols2Gap2}>
              {allDepartments.map((dep, idx) => (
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
                    onChange={e => handleBcphChange(dep, e.target.value)}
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
          <div className={`${styles.textRight} font-bold`}>{formatNumber(totalAssociateHours)}</div>
        </div>
        <div className={`${styles.displayBlue} ${styles.tableCell}`}>
          <label className={styles.labelSmall}>Total Workload Hours</label>
          <div className={`${styles.textRight} font-bold`}>{formatNumber(totalWorkLoadHours)}</div>
        </div>
        <div className={`${styles.displayBlue} ${styles.tableCell}`}>
          <label className={styles.labelSmall}>Associate Hours to Workload</label>
          <div className={`${styles.textRight} font-bold`}>
            {formatNumber(associateHoursToWorkLoad)}
          </div>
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
                {allDepartments.map(dep => (
                  <tr key={dep} className={styles.tableRowHover}>
                    <td className={`${styles.tableCell} ${styles.textLeft}`}>{dep}</td>
                    <td className={`${styles.tableCell} ${styles.textCenter}`}>
                      <input
                        type="number"
                        className={`${styles.inputYellow} ${styles.textRight} border rounded`}
                        value={workloadData[dep]?.cases ?? ""}
                        onChange={e => handleWorkloadChange(dep, "cases", e.target.value)}
                      />
                    </td>
                    <td className={`${styles.tableCell} ${styles.textCenter}`}>
                      <input
                        type="number"
                        className={`${styles.inputYellow} ${styles.textRight} border rounded`}
                        value={workloadData[dep]?.breakCases ?? ""}
                        onChange={e => handleWorkloadChange(dep, "breakCases", e.target.value)}
                      />
                    </td>
                    <td className={`${styles.tableCell} ${styles.textCenter} ${styles.displayBlue}`}>
                      {formatNumber(workloadData[dep]?.hours)}
                    </td>
                  </tr>
                ))}
                <tr className={`${styles.tableRowHover} font-bold bg-gray-100`}>
                  <td className={`${styles.tableCell} ${styles.textLeft}`}>Total</td>
                  <td className={`${styles.tableCell} ${styles.textCenter}`}>
                    {formatNumber(Object.values(workloadData).reduce((s, i) => s + (i.cases || 0), 0))}
                  </td>
                  <td className={`${styles.tableCell} ${styles.textCenter}`}>
                    {formatNumber(Object.values(workloadData).reduce((s, i) => s + (i.breakCases || 0), 0))}
                  </td>
                  <td className={`${styles.tableCell} ${styles.textCenter} ${styles.displayBlue}`}>
                    {formatNumber(Object.values(workloadData).reduce((s, i) => s + (i.hours || 0), 0))}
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
                <tr className={styles.tableRowHover}>
                  <td className={`${styles.tableCell} ${styles.textLeft}`}>FDD</td>
                  <td className={`${styles.tableCell} ${styles.textCenter}`}>
                    <input
                      type="number"
                      className={`${styles.inputYellow} ${styles.textRight}`}
                      value={freight.fdd}
                      onChange={e => setFreight({ ...freight, fdd: Number(e.target.value) || 0 })}
                    />
                  </td>
                </tr>
                <tr className={styles.tableRowHover}>
                  <td className={`${styles.tableCell} ${styles.textLeft}`}>HDVC</td>
                  <td className={`${styles.tableCell} ${styles.textCenter}`}>
                    <input
                      type="number"
                      className={`${styles.inputYellow} ${styles.textRight}`}
                      value={freight.hdvc1}
                      onChange={e => setFreight({ ...freight, hdvc1: Number(e.target.value) || 0 })}
                    />
                  </td>
                </tr>
                <tr className={styles.tableRowHover}>
                  <td className={`${styles.tableCell} ${styles.textLeft}`}>HDVC</td>
                  <td className={`${styles.tableCell} ${styles.textCenter}`}>
                    <input
                      type="number"
                      className={`${styles.inputYellow} ${styles.textRight}`}
                      value={freight.hdvc2}
                      onChange={e => setFreight({ ...freight, hdvc2: Number(e.target.value) || 0 })}
                    />
                  </td>
                </tr>
                <tr className={styles.tableRowHover}>
                  <td className={`${styles.tableCell} ${styles.textLeft}`}>RDC</td>
                  <td className={`${styles.tableCell} ${styles.textCenter}`}>
                    <input
                      type="number"
                      className={`${styles.inputYellow} ${styles.textRight}`}
                      value={freight.rdc1}
                      onChange={e => setFreight({ ...freight, rdc1: Number(e.target.value) || 0 })}
                    />
                  </td>
                </tr>
                <tr className={styles.tableRowHover}>
                  <td className={`${styles.tableCell} ${styles.textLeft}`}>RDC</td>
                  <td className={`${styles.tableCell} ${styles.textCenter}`}>
                    <input
                      type="number"
                      className={`${styles.inputYellow} ${styles.textRight}`}
                      value={freight.rdc2}
                      onChange={e => setFreight({ ...freight, rdc2: Number(e.target.value) || 0 })}
                    />
                  </td>
                </tr>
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
                    {formatNumber(categoryBreakdown.FoodAndConsumables.hours)}
                  </td>
                  <td className={`${styles.tableCell} ${styles.textCenter} ${styles.displayBlue}`}>
                    {formatNumber(categoryBreakdown.FoodAndConsumables.suggestedStaffing)}
                  </td>
                </tr>
                <tr className={styles.tableRowHover}>
                  <td className={`${styles.tableCell} ${styles.textLeft}`}>General Merchandise</td>
                  <td className={`${styles.tableCell} ${styles.textCenter} ${styles.displayBlue}`}>
                    {formatNumber(categoryBreakdown.GeneralMerchandise.hours)}
                  </td>
                  <td className={`${styles.tableCell} ${styles.textCenter} ${styles.displayBlue}`}>
                    {formatNumber(categoryBreakdown.GeneralMerchandise.suggestedStaffing)}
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

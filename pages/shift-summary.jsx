// pages/shift-summary.jsx
import React, { useEffect, useMemo, useState, useCallback } from "react";
import { useRouter } from "next/router";
import Tabs from "../components/Tabs";
import axios from "axios";
import styles from "./ShiftSummary.module.css";
import { toast } from "react-toastify";
import { addDays, isoToday, parseISODate } from "../src/utils/date";

/* Keep this list aligned with Shift Data departments */
const departmentsList = [
  "Foods","Liquids","Candy","Wine","Dairy","97 Wall","Frozen","Infants",
  "Paper","Chem","Pets","OTC","HBA","Beauty","Stationary","Crafts","Celebration",
  "Home Decor","Bath & Shower","Bedding","Closet Organization","Auto",
  "Hardware","Motor Oil","Paint","Sporting","Kitchen & Dining",
  "Furniture & Luggage","Toys","L&G","Seasonal","Apparel",
];

const fmt = (v, d = 2) =>
  typeof v === "number" && !Number.isNaN(v) ? v.toFixed(d) : "0.00";

/** Same rules used on the roster page, for fallback hour math */
const BASE_HOURS_PER_ASSOCIATE = 6;
const calcAssocHours = (a) => {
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
};

export default function ShiftSummary() {
  const router = useRouter();
  const qDate = parseISODate(router.query.date);

  const [date, setDate] = useState(qDate || isoToday());
  const [loading, setLoading] = useState(false);

  // Totals (left column)
  const [shiftDataTotals, setShiftDataTotals] = useState({
    totalAssociateHours: 0,
    totalWorkLoadHours: 0,
    gap: 0,
  });

  const [workloadHoursByDep, setWorkloadHoursByDep] = useState({});
  const [freightTotal, setFreightTotal] = useState(0);

  // Not worked
  const [selectedDepartmentsNotWorked, setSelectedDepartmentsNotWorked] = useState([]);
  const [notWorked, setNotWorked] = useState("");

  // Notes
  const [notes, setNotes] = useState({
    wins: "",
    opportunities: "",
    barriers: "",
    otherNotes: "",
  });

  // Roster (for call outs + possible hours fallback)
  const [rosterRows, setRosterRows] = useState([]);

  // Keep shareable URL
  useEffect(() => {
    if (!router.isReady) return;
    router.replace({ pathname: router.pathname, query: { date } }, undefined, { shallow: true });
  }, [date, router]);

  // Load data for the day
  useEffect(() => {
    if (!router.isReady) return;
    let cancelled = false;

    (async () => {
      setLoading(true);
      try {
        const results = await Promise.allSettled([
          axios.get("/api/shift-summary", { params: { date } }),
          axios.get("/api/shift-data",    { params: { date } }),
          axios.get("/api/roster",        { params: { date } }),
        ]);

        const [ss, sd, ro] = results;

        if (ss.status === "rejected") console.error("shift-summary failed:", ss.reason?.response?.data || ss.reason);
        if (sd.status === "rejected") console.error("shift-data failed:",    sd.reason?.response?.data || sd.reason);
        if (ro.status === "rejected") console.error("roster failed:",        ro.reason?.response?.data || ro.reason);

        const firstFail = results.find(r => r.status === "rejected");
        if (firstFail) throw firstFail.reason;

        const ssData = ss.value?.data || {};
        const sdData = sd.value?.data ?? {};
        const roData = Array.isArray(ro.value?.data) ? ro.value.data[0] : (ro.value?.data || {});

        // Roster list (new key = rows; legacy = roster)
        const rows = Array.isArray(roData?.rows)
          ? roData.rows
          : Array.isArray(roData?.roster)
          ? roData.roster
          : [];
        if (!cancelled) setRosterRows(rows);

        // Totals (prefer Shift Data, fallback to roster calc)
        const assocSD = Number(sdData?.totals?.assocHours ?? sdData?.totalAssociateHours ?? 0) || 0;
        const workloadSD = Number(sdData?.totals?.workloadHours ?? sdData?.totalWorkLoadHours ?? 0) || 0;

        let assocFinal = assocSD;
        if (!assocFinal && rows.length) {
          const active = rows.filter(r => (r?.name || "").trim() !== "");
          assocFinal = active.reduce((s, a) => s + calcAssocHours(a), 0);
        }

        if (!cancelled) {
          setShiftDataTotals({
            totalAssociateHours: assocFinal,
            totalWorkLoadHours: workloadSD,
            gap: assocFinal - workloadSD,
          });

          // Freight total from Shift Data
          const fr = sdData?.freight || {};
          const vol =
            (Number(fr.fdd)   || 0) +
            (Number(fr.hdvc1) || 0) +
            (Number(fr.hdvc2) || 0) +
            (Number(fr.rdc1)  || 0) +
            (Number(fr.rdc2)  || 0);
          setFreightTotal(vol);

          // Workload per department
          const wl = sdData?.workloadData || {};
          const map = {};
          departmentsList.forEach((dep) => (map[dep] = parseFloat(wl?.[dep]?.hours) || 0));
          setWorkloadHoursByDep(map);

          // Previously saved summary
          setNotes(ssData?.notes || { wins: "", opportunities: "", barriers: "", otherNotes: "" });
          setSelectedDepartmentsNotWorked(ssData?.selectedDepartmentsNotWorked || []);
        }
      } catch (e) {
        console.error("ShiftSummary load failed", e);
        if (!cancelled) toast.error("Failed to load data — check console for which endpoint failed.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => { cancelled = true; };
  }, [date, router.isReady]);

  // Call-out % and details (from roster rows)
  const { callOutPercent, callOutCount, callOutNames, totalAssociates } = useMemo(() => {
    const active = (rosterRows || []).filter((a) => (a?.name || "").trim() !== "");
    const total = active.length;
    const outs = active.filter((a) => !!a?.callOut);
    const outCount = outs.length;
    const percent = total > 0 ? (outCount / total) * 100 : 0;
    const names = outs.map((a) => (a?.name || "").trim()).filter(Boolean);
    return {
      callOutPercent: Number(percent.toFixed(2)),
      callOutCount: outCount,
      callOutNames: names,
      totalAssociates: total,
    };
  }, [rosterRows]);

  // Selected not-worked total hours
  const selectedNotWorkedHours = useMemo(
    () =>
      (selectedDepartmentsNotWorked || []).reduce(
        (sum, dep) => sum + (parseFloat(workloadHoursByDep?.[dep]) || 0),
        0
      ),
    [selectedDepartmentsNotWorked, workloadHoursByDep]
  );

  // UI helpers
  const addDepartmentNotWorked = () => {
    if (notWorked && !selectedDepartmentsNotWorked.includes(notWorked)) {
      setSelectedDepartmentsNotWorked((prev) => [...prev, notWorked]);
      setNotWorked("");
    }
  };
  const removeDepartmentNotWorked = (dep) =>
    setSelectedDepartmentsNotWorked((prev) => prev.filter((d) => d !== dep));
  const handleNoteChange = (field, value) =>
    setNotes((p) => ({ ...p, [field]: value }));

  // Save handler for Tabs
  const handleSaveShiftSummary = useCallback(async () => {
    try {
      const payload = {
        id: `summary-${date}`,
        date,
        siteId: "NH-01",
        totals: {
          assocHours: shiftDataTotals.totalAssociateHours,
          workloadHours: shiftDataTotals.totalWorkLoadHours,
          gap: shiftDataTotals.gap,
        },
        metrics: {
          callOutPercent,
          totalVolume: freightTotal,
          callOutCount,
          totalAssociates,
          callOutNames,
        },
        selectedDepartmentsNotWorked,
        notes,
        version: 1,
      };

      const res = await axios.post("/api/shift-summary-save", payload);
      if (res.status === 200) toast.success(`Shift Summary saved for ${date}`);
      else toast.error("Failed to save Shift Summary.");
    } catch (e) {
      console.error(e);
      toast.error(`Save failed: ${e?.response?.data?.error || e.message}`);
    }
  }, [
    date,
    shiftDataTotals,
    callOutPercent,
    freightTotal,
    callOutCount,
    totalAssociates,
    callOutNames,
    selectedDepartmentsNotWorked,
    notes,
  ]);

  /* ---------- Email helpers (default mail client) ---------- */
  const buildSummaryBody = () => {
    const sep = "----------------------------------------\r\n";
    const line = (k, v) => `${k}: ${v}\r\n`;

    let body = "";
    body += "SHIFT SUMMARY\r\n";
    body += sep;

    body += "Hours\r\n";
    body += line("Total Associate Hours", fmt(shiftDataTotals.totalAssociateHours));
    body += line("Total Workload Hours", fmt(shiftDataTotals.totalWorkLoadHours));
    body += line("Associate Hours to Workload", fmt(shiftDataTotals.gap));
    body += "\r\n";

    body += "Departments Not Worked:\r\n";
    if (selectedDepartmentsNotWorked.length) {
      selectedDepartmentsNotWorked.forEach((dep) => {
        const hrs = workloadHoursByDep?.[dep] ?? 0;
        body += ` - ${dep} (${fmt(hrs, 2)} hrs)\r\n`;
      });
      body += line("Total Hours (Selected)", fmt(selectedNotWorkedHours, 2));
    } else {
      body += " - None\r\n";
    }
    body += "\r\n";

    body += "Metrics:\r\n";
    body += line("Call Out %", fmt(callOutPercent, 2) + "%");
    body += line("Total Volume (Freight)", fmt(freightTotal, 0));
    if (callOutNames.length) {
      body += "Call Outs:\r\n";
      callOutNames.forEach((n) => (body += ` - ${n}\r\n`));
    }
    body += "\r\n";

    body += "Shift Notes\r\n";
    body += line("Wins", (notes.wins || "").replace(/\r?\n/g, " | "));
    body += line("Opportunities", (notes.opportunities || "").replace(/\r?\n/g, " | "));
    body += line("Barriers", (notes.barriers || "").replace(/\r?\n/g, " | "));
    body += line("Notes", (notes.otherNotes || "").replace(/\r?\n/g, " | "));

    return body;
  };

  // Precompute subject and a stable mailto href (anchor is most reliable)
  const emailSubject = `Shift Summary — ${date}`;
  const mailtoHref = useMemo(() => {
    const body = buildSummaryBody();
    return `mailto:?subject=${encodeURIComponent(emailSubject)}&body=${encodeURIComponent(body)}`;
    // Rebuild when relevant inputs change
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    emailSubject,
    shiftDataTotals.totalAssociateHours,
    shiftDataTotals.totalWorkLoadHours,
    shiftDataTotals.gap,
    selectedDepartmentsNotWorked.join("|"),
    JSON.stringify(workloadHoursByDep),
    callOutPercent,
    freightTotal,
    callOutNames.join("|"),
    notes.wins,
    notes.opportunities,
    notes.barriers,
    notes.otherNotes,
    selectedNotWorkedHours,
  ]);

  return (
    <div className={styles.shiftSummaryContainer}>
      <Tabs onSaveShiftSummary={handleSaveShiftSummary} />

      {/* Date toolbar */}
      <div style={{ display: "flex", gap: 8, alignItems: "center", margin: "12px 0" }}>
        <button onClick={() => setDate(addDays(date, -1))}>◀</button>
        {/* keep your existing picker helper if you have pickDate defined */}
        <input
          type="date"
          value={date}
          onChange={(e) => setDate(pickDate ? pickDate(e.target.value) || date : e.target.value)}
        />
        <button onClick={() => setDate(addDays(date, +1))}>▶</button>
        {loading && <span style={{ marginLeft: 8 }}>Loading…</span>}
      </div>

      <h2 className={styles.pageTitle}>Shift Summary</h2>

      <div className={styles.mainLayoutGrid}>
        {/* LEFT COLUMN */}
        <div className={styles.columnLeft}>
          <div className={styles.infoBox}>
            <label className={styles.sectionTitle}>Total Associate Hours</label>
            <div className={styles.valueDisplay}>{fmt(shiftDataTotals.totalAssociateHours)}</div>
          </div>

          <div className={styles.infoBox}>
            <label className={styles.sectionTitle}>Total Work Load Hours</label>
            <div className={styles.valueDisplay}>{fmt(shiftDataTotals.totalWorkLoadHours)}</div>
          </div>

          <div className={styles.infoBox}>
            <label className={styles.sectionTitle}>Associate Hours to Work Load</label>
            <div className={styles.valueDisplay}>{fmt(shiftDataTotals.gap)}</div>
          </div>

          <div>
            <label className={styles.sectionTitle}>Departments Not Worked</label>

            <select
              className={styles.inputField}
              value={notWorked}
              onChange={(e) => setNotWorked(e.target.value)}
            >
              <option value="">-- Select a Department --</option>
              {departmentsList.map((dep) => {
                const hrs = workloadHoursByDep?.[dep] ?? 0;
                return (
                  <option key={dep} value={dep}>
                    {dep} {hrs ? `(${fmt(hrs, 2)} hrs)` : ""}
                  </option>
                );
              })}
            </select>

            <button onClick={addDepartmentNotWorked} className={styles.addDepartmentButton}>
              Add Department
            </button>

            <div className={styles.departmentsListContainer}>
              {selectedDepartmentsNotWorked.length === 0 ? (
                <p>No departments selected.</p>
              ) : (
                selectedDepartmentsNotWorked.map((dep, i) => {
                  const hrs = workloadHoursByDep?.[dep] ?? 0;
                  return (
                    <div key={`${dep}-${i}`} className={styles.departmentItem}>
                      <span>
                        {dep} <span style={{ opacity: 0.8 }}>({fmt(hrs, 2)} hrs)</span>
                      </span>
                      <button
                        onClick={() => removeDepartmentNotWorked(dep)}
                        className={styles.removeDepartmentButton}
                      >
                        &times;
                      </button>
                    </div>
                  );
                })
              )}
            </div>

            <div className={styles.infoBox} style={{ marginTop: 8 }}>
              <label className={styles.sectionTitle}>Total Hours Not Worked</label>
              <div className={styles.valueDisplay}>{fmt(selectedNotWorkedHours, 2)}</div>
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN */}
        <div className={styles.columnRight}>
          <div className={styles.infoBox}>
            <div className={styles.metricsGrid}>
              <div>
                <label className={styles.sectionTitle}>Call Out %</label>
                <div className={styles.valueDisplay}>{fmt(callOutPercent, 2)}%</div>
                {totalAssociates > 0 && (
                  <div className={styles.helperText}>
                    ({callOutCount}/{totalAssociates})
                  </div>
                )}
                {callOutNames.length > 0 && (
                  <div className={styles.helperList}>
                    <strong>Call Outs:</strong>
                    <ul style={{ marginTop: 4, paddingLeft: 18 }}>
                      {callOutNames.map((n, i) => (
                        <li key={i}>{n}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>

              <div>
                <label className={styles.sectionTitle}>Total Volume (Freight)</label>
                <div className={styles.valueDisplay}>{fmt(freightTotal, 0)}</div>
              </div>
            </div>
          </div>

          <div className={styles.infoBox}>
            <label className={styles.sectionTitle}>Shift Notes</label>
            <div className={styles.notesContentBox}>
              <div>
                <label className={styles.noteLabel}>Wins:</label>
                <textarea
                  className={styles.textareaField}
                  rows={2}
                  value={notes.wins}
                  onChange={(e) => handleNoteChange("wins", e.target.value)}
                />
              </div>
              <div>
                <label className={styles.noteLabel}>Opportunities:</label>
                <textarea
                  className={styles.textareaField}
                  rows={2}
                  value={notes.opportunities}
                  onChange={(e) => handleNoteChange("opportunities", e.target.value)}
                />
              </div>
              <div>
                <label className={styles.noteLabel}>Barriers:</label>
                <textarea
                  className={styles.textareaField}
                  rows={2}
                  value={notes.barriers}
                  onChange={(e) => handleNoteChange("barriers", e.target.value)}
                />
              </div>
              <div>
                <label className={styles.noteLabel}>Notes:</label>
                <textarea
                  className={styles.textareaField}
                  rows={4}
                  value={notes.otherNotes}
                  onChange={(e) => handleNoteChange("otherNotes", e.target.value)}
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Single email action: default email client */}
      <div className={styles.buttonContainer} style={{ gap: 8 }}>
        <a href={mailtoHref} className={styles.emailButton}>
          Email Summary
        </a>
        {/* Optional fallback: Outlook Web
        <a
          className={styles.emailButton}
          href={`https://outlook.office.com/mail/deeplink/compose?subject=${encodeURIComponent(emailSubject)}&body=${encodeURIComponent(buildSummaryBody())}`}
          target="_blank" rel="noopener noreferrer"
        >
          Open in Outlook Web
        </a>
        */}
      </div>
    </div>
  );
}

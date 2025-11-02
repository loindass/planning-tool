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

/* ---------- Email helpers ---------- */
const buildOutlookWebHref = (subject, body) =>
  `https://outlook.office.com/mail/deeplink/compose?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;

// Keep body modest for URL handlers (mailto/app). ~1800 is a safe ceiling for many clients.
const clampBody = (s, limit = 1800) =>
  s.length <= limit ? s : `${s.slice(0, limit - 20)}\n\n...(truncated)`;

// Outlook app deep links (both schemes for broader coverage)
const buildOutlookAppHref = (subject, body, to = "") =>
  `ms-outlook://compose?${to ? `to=${encodeURIComponent(to)}&` : ""}subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
const buildOutlookAppHrefAlt = (subject, body, to = "") =>
  `outlook://compose?${to ? `to=${encodeURIComponent(to)}&` : ""}subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;

// Always take total associate hours from the Daily Roster (Final Total Hours)
async function fetchRosterAndTotals(date) {
  const { data } = await axios.get("/api/roster", { params: { date } /*, withCredentials: true*/ });
  const doc = Array.isArray(data) ? data[0] : (data || {});

  const rows = Array.isArray(doc?.rows)
    ? doc.rows
    : Array.isArray(doc?.roster)
    ? doc.roster
    : [];

  const final = Number(doc?.finalTotalHoursSummary);
  const totalAssociateHours = Number.isFinite(final) && final > 0
    ? final
    : rows.reduce((s, a) => s + calcAssocHours(a), 0);

  const active = rows.filter((a) => (a?.name || "").trim() !== "");
  const callOuts = active.filter((a) => !!a?.callOut);
  const callOutCount = callOuts.length;
  const totalAssociates = active.length;
  const callOutPercent = totalAssociates > 0 ? (callOutCount / totalAssociates) * 100 : 0;
  const callOutNames = callOuts.map((a) => (a?.name || "").trim()).filter(Boolean);

  return {
    rows,
    totalAssociateHours,
    callOutPercent: Number(callOutPercent.toFixed(2)),
    callOutCount,
    totalAssociates,
    callOutNames,
  };
}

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

  // Roster (for call outs + email details)
  const [rosterRows, setRosterRows] = useState([]);

  // Keep shareable URL
  useEffect(() => {
    if (!router.isReady) return;
    router.replace({ pathname: router.pathname, query: { date } }, undefined, { shallow: true });
  }, [date, router]);

  // Load data for the day (resilient to partial backend failures)
  useEffect(() => {
    if (!router.isReady) return;
    let cancelled = false;

    const warn = (msg, err) => {
      console.error(msg, err?.response?.data || err);
      if (!cancelled) toast.warn(msg);
    };

    (async () => {
      setLoading(true);
      try {
        // Independent calls so one failure doesn't kill the whole load
        const [ssData, sdData, rosterAgg] = await Promise.all([
          (async () => {
            try {
              const r = await axios.get("/api/shift-summary", { params: { date } });
              return r?.data ?? {};
            } catch (e) {
              warn("Shift Summary service failed; using defaults.", e);
              return {};
            }
          })(),
          (async () => {
            try {
              const r = await axios.get("/api/shift-data", { params: { date } });
              return r?.data ?? {};
            } catch (e) {
              warn("Shift Data service failed; using defaults.", e);
              return {};
            }
          })(),
          (async () => {
            try {
              return await fetchRosterAndTotals(date);
            } catch (e) {
              warn("Roster service failed; using defaults.", e);
              return { rows: [], totalAssociateHours: 0, callOutPercent: 0, callOutCount: 0, totalAssociates: 0, callOutNames: [] };
            }
          })(),
        ]);

        if (cancelled) return;

        // ----- Roster rows & associate hours (ALWAYS from roster) -----
        setRosterRows(rosterAgg.rows || []);
        const assocHours = Number(rosterAgg.totalAssociateHours) || 0;

        // ----- Workload per department (from shift-data) -----
        const wl = sdData?.workloadData || {};
        const map = {};
        let workloadTotal = 0;
        departmentsList.forEach((dep) => {
          const hrs = parseFloat(wl?.[dep]?.hours) || 0;
          map[dep] = hrs;
          workloadTotal += hrs;
        });
        setWorkloadHoursByDep(map);

        // ----- Freight total (from shift-data) -----
        const fr = sdData?.freight || {};
        const vol =
          (Number(fr.fdd)   || 0) +
          (Number(fr.hdvc1) || 0) +
          (Number(fr.hdvc2) || 0) +
          (Number(fr.rdc1)  || 0) +
          (Number(fr.rdc2)  || 0);
        setFreightTotal(vol);

        // ----- Totals (associate hours from roster; workload from computed WL) -----
        setShiftDataTotals({
          totalAssociateHours: assocHours,
          totalWorkLoadHours: workloadTotal,
          gap: assocHours - workloadTotal,
        });

        // ----- Previously saved summary (if any) -----
        const safeNotes = ssData?.notes || { wins: "", opportunities: "", barriers: "", otherNotes: "" };
        setNotes(safeNotes);
        setSelectedDepartmentsNotWorked(ssData?.selectedDepartmentsNotWorked || []);

        // ----- Metrics from roster -----
        setCalloutMetrics({
          callOutPercent: rosterAgg.callOutPercent,
          callOutCount: rosterAgg.callOutCount,
          totalAssociates: rosterAgg.totalAssociates,
          callOutNames: rosterAgg.callOutNames,
        });
      } catch (e) {
        // Truly unexpected
        console.error("Unexpected load error", e);
        if (!cancelled) toast.error("Unexpected error while loading.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => { cancelled = true; };
  }, [date, router.isReady]);

  // Call-out % and details (state set from rosterAgg to avoid recompute churn)
  const [calloutMetrics, setCalloutMetrics] = useState({
    callOutPercent: 0,
    callOutCount: 0,
    totalAssociates: 0,
    callOutNames: [],
  });
  const { callOutPercent, callOutCount, callOutNames, totalAssociates } = calloutMetrics;

  // Selected not-worked total hours
  const selectedNotWorkedHours = useMemo(
    () => (selectedDepartmentsNotWorked || []).reduce((sum, dep) => sum + (parseFloat(workloadHoursByDep?.[dep]) || 0), 0),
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

  /* ---------- Email helpers (Outlook app → mailto → Outlook Web) ---------- */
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

  const emailSubject = `Shift Summary — ${date}`;
  const toAddress = ""; // Optional: put a default recipient like "manager@company.com"

  const emailBody = useMemo(
    () => clampBody(buildSummaryBody()),
    [
      date,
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
    ]
  );

  const outlookAppHref    = useMemo(() => buildOutlookAppHref(emailSubject, emailBody, toAddress), [emailSubject, emailBody, toAddress]);
  const outlookAppHrefAlt = useMemo(() => buildOutlookAppHrefAlt(emailSubject, emailBody, toAddress), [emailSubject, emailBody, toAddress]);
  const mailtoHref        = useMemo(() => `mailto:${toAddress}?subject=${encodeURIComponent(emailSubject)}&body=${encodeURIComponent(emailBody)}`, [emailSubject, emailBody, toAddress]);
  const outlookWebHref    = useMemo(() => buildOutlookWebHref(emailSubject, emailBody), [emailSubject, emailBody]);

  // Try Outlook app first; if not handled, fall back to mailto, then Outlook Web
  const handleEmailClick = (e) => {
    e.preventDefault();

    let opened = false;
    const onVis = () => { opened = true; };
    document.addEventListener("visibilitychange", onVis, { once: true });

    const tryNavigate = (href) => {
      try { window.location.assign(href); } catch {}
    };

    // 1) Outlook app
    tryNavigate(outlookAppHref);

    // 1a) Alternate scheme
    setTimeout(() => { if (!opened) tryNavigate(outlookAppHrefAlt); }, 350);

    // 2) mailto:
    setTimeout(() => { if (!opened) tryNavigate(mailtoHref); }, 900);

    // 3) Outlook Web (new tab)
    setTimeout(() => {
      document.removeEventListener("visibilitychange", onVis);
      if (!opened) {
        window.open(outlookWebHref, "_blank", "noopener,noreferrer");
        try { toast?.info?.("No mail app detected — opened Outlook Web."); } catch {}
      }
    }, 1600);
  };

  return (
    <div className={`pageContainer ${styles.shiftSummaryPage}`}>
      <Tabs onSaveShiftSummary={handleSaveShiftSummary} />

      <section className={`sectionCard ${styles.summaryHeader}`}>
        <div className={styles.pageHeader}>
          <h2 className={styles.pageTitle}>Shift Summary</h2>
          {loading && <span className={styles.loadingBadge}>Loading…</span>}
        </div>

        <div className={styles.dateToolbar}>
          <button
            type="button"
            className={styles.navButton}
            onClick={() => setDate(addDays(date, -1))}
          >
            <span className={styles.navButtonIcon} aria-hidden="true">
              ◀
            </span>
            <span className={styles.navLabel}>Previous Day</span>
          </button>

          <label className={styles.dateField}>
            <span className={styles.dateLabel}>Summary Date</span>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className={styles.dateInput}
            />
          </label>

          <button
            type="button"
            className={styles.navButton}
            onClick={() => setDate(addDays(date, +1))}
          >
            <span className={styles.navLabel}>Next Day</span>
            <span className={styles.navButtonIcon} aria-hidden="true">
              ▶
            </span>
          </button>
        </div>
      </section>

      <div className={styles.mainLayoutGrid}>
        <div className={styles.columnStack}>
          <section className={`sectionCard ${styles.infoSection}`}>
            <header className={styles.sectionHeader}>
              <h3 className={styles.sectionTitle}>Daily Totals</h3>
              <p className={styles.sectionHint}>Pulled from roster and workload data</p>
            </header>

            <div className={styles.metricOverview}>
              <div className={styles.metricCard}>
                <span className={styles.metricLabel}>Total Associate Hours</span>
                <span className={styles.metricValue}>{fmt(shiftDataTotals.totalAssociateHours)}</span>
              </div>
              <div className={styles.metricCard}>
                <span className={styles.metricLabel}>Total Workload Hours</span>
                <span className={styles.metricValue}>{fmt(shiftDataTotals.totalWorkLoadHours)}</span>
              </div>
              <div className={styles.metricCard}>
                <span className={styles.metricLabel}>Associate Hours to Workload</span>
                <span className={styles.metricValue}>{fmt(shiftDataTotals.gap)}</span>
              </div>
            </div>
          </section>

          <section className={`sectionCard ${styles.infoSection}`}>
            <header className={styles.sectionHeader}>
              <h3 className={styles.sectionTitle}>Departments Not Worked</h3>
              <p className={styles.sectionHint}>Select departments and track the workload impact</p>
            </header>

            <div className={styles.formRow}>
              <select
                className={styles.selectField}
                value={notWorked}
                onChange={(e) => setNotWorked(e.target.value)}
              >
                <option value="">Select department…</option>
                {departmentsList.map((department) => (
                  <option key={department} value={department}>
                    {department}
                  </option>
                ))}
              </select>
              <button
                type="button"
                className={`addButton ${styles.addDepartmentButton}`}
                onClick={addDepartmentNotWorked}
              >
                Add
              </button>
            </div>

            <div className={styles.departmentsListContainer}>
              {selectedDepartmentsNotWorked.length === 0 ? (
                <p className={styles.emptyState}>No departments selected.</p>
              ) : (
                selectedDepartmentsNotWorked.map((dep) => {
                  const hours = workloadHoursByDep?.[dep] ?? 0;
                  return (
                    <div key={dep} className={styles.departmentItem}>
                      <div>
                        <strong>{dep}</strong>
                        <span className={styles.departmentHours}> ({fmt(hours, 2)} hrs)</span>
                      </div>
                      <button
                        type="button"
                        className={styles.removeDepartmentButton}
                        onClick={() => removeDepartmentNotWorked(dep)}
                        aria-label={`Remove ${dep}`}
                      >
                        &times;
                      </button>
                    </div>
                  );
                })
              )}
            </div>

            <div className={styles.totalRow}>
              <span className={styles.totalLabel}>Total Hours Not Worked</span>
              <span className={styles.totalValue}>{fmt(selectedNotWorkedHours, 2)}</span>
            </div>
          </section>
        </div>

        <div className={styles.columnStack}>
          <section className={`sectionCard ${styles.infoSection}`}>
            <header className={styles.sectionHeader}>
              <h3 className={styles.sectionTitle}>Roster Metrics</h3>
            </header>

            <div className={styles.metricsGrid}>
              <div className={styles.metricBlock}>
                <span className={styles.metricLabel}>Call Out %</span>
                <span className={styles.metricValue}>{fmt(callOutPercent, 2)}%</span>
                {totalAssociates > 0 && (
                  <span className={styles.helperText}>
                    ({callOutCount}/{totalAssociates})
                  </span>
                )}
                {callOutNames.length > 0 && (
                  <div className={styles.helperList}>
                    <span className={styles.helperText}>Call Outs:</span>
                    <ul>
                      {callOutNames.map((n, i) => (
                        <li key={i}>{n}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>

              <div className={styles.metricBlock}>
                <span className={styles.metricLabel}>Total Volume (Freight)</span>
                <span className={styles.metricValue}>{fmt(freightTotal, 0)}</span>
              </div>
            </div>
          </section>

          <section className={`sectionCard ${styles.infoSection}`}>
            <header className={styles.sectionHeader}>
              <h3 className={styles.sectionTitle}>Shift Notes</h3>
            </header>

            <div className={styles.notesGrid}>
              <div className={styles.noteGroup}>
                <label className={styles.noteLabel} htmlFor="note-wins">
                  Wins
                </label>
                <textarea
                  id="note-wins"
                  className={styles.textareaField}
                  rows={3}
                  value={notes.wins}
                  onChange={(e) => handleNoteChange("wins", e.target.value)}
                />
              </div>
              <div className={styles.noteGroup}>
                <label className={styles.noteLabel} htmlFor="note-opportunities">
                  Opportunities
                </label>
                <textarea
                  id="note-opportunities"
                  className={styles.textareaField}
                  rows={3}
                  value={notes.opportunities}
                  onChange={(e) => handleNoteChange("opportunities", e.target.value)}
                />
              </div>
              <div className={styles.noteGroup}>
                <label className={styles.noteLabel} htmlFor="note-barriers">
                  Barriers
                </label>
                <textarea
                  id="note-barriers"
                  className={styles.textareaField}
                  rows={3}
                  value={notes.barriers}
                  onChange={(e) => handleNoteChange("barriers", e.target.value)}
                />
              </div>
              <div className={styles.noteGroup}>
                <label className={styles.noteLabel} htmlFor="note-other">
                  Notes
                </label>
                <textarea
                  id="note-other"
                  className={styles.textareaField}
                  rows={4}
                  value={notes.otherNotes}
                  onChange={(e) => handleNoteChange("otherNotes", e.target.value)}
                />
              </div>
            </div>
          </section>
        </div>
      </div>

      {/* Email action: Outlook app → mailto → Outlook Web */}
      <section className={`sectionCard ${styles.actionsCard}`}>
        <div className={styles.buttonContainer}>
          <a
            href={outlookAppHref} // initial deep link
            onClick={handleEmailClick} // orchestrates fallbacks
            className={styles.emailButton}
          >
            Email Summary
          </a>
        </div>
      </section>
    </div>
  );
}

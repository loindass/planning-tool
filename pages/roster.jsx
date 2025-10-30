// pages/roster.jsx
import React, { useEffect, useState } from "react";
import { useRouter } from "next/router";
import axios from "axios";
import { toast } from "react-toastify";
import Tabs from "../components/Tabs";
import styles from "./Roster.module.css";

import { BASE_HOURS_PER_ASSOCIATE, calcAssocHours } from "../src/utils/hours";
import { addDays, isoToday, parseISODate } from "../src/utils/date";

/* ---------- Helpers ---------- */
const DEFAULT_ASSOCIATE = {
  name: "",
  earlyIn8: false,
  earlyIn830: false,
  earlyIn9: false,
  callOut: false,
  nonStockFull: false,
  nonStockHalf: false,
  lc1: false,
  lc2: false,
  lc3: false,
  lc4: false,
};

const createBlankAssociate = () => ({ ...DEFAULT_ASSOCIATE });

const sanitizeAssociate = (row) => {
  if (row && typeof row === "object" && !Array.isArray(row)) {
    const sanitized = { ...DEFAULT_ASSOCIATE, ...row };
    sanitized.name = typeof sanitized.name === "string" ? sanitized.name : "";
    sanitized.earlyIn8 = Boolean(sanitized.earlyIn8);
    sanitized.earlyIn830 = Boolean(sanitized.earlyIn830);
    sanitized.earlyIn9 = Boolean(sanitized.earlyIn9);
    sanitized.callOut = Boolean(sanitized.callOut);
    sanitized.nonStockFull = Boolean(sanitized.nonStockFull);
    sanitized.nonStockHalf = Boolean(sanitized.nonStockHalf);
    sanitized.lc1 = Boolean(sanitized.lc1);
    sanitized.lc2 = Boolean(sanitized.lc2);
    sanitized.lc3 = Boolean(sanitized.lc3);
    sanitized.lc4 = Boolean(sanitized.lc4);
    return sanitized;
  }

  if (typeof row === "string") {
    return { ...DEFAULT_ASSOCIATE, name: row };
  }

  return createBlankAssociate();
};

const hydrateRoster = (rows) => (Array.isArray(rows) ? rows : []).map(sanitizeAssociate);

const sortRosterByName = (list) => {
  const hydrated = hydrateRoster(list);
  const withIndex = hydrated.map((item, idx) => ({ item, idx }));
  withIndex.sort((a, b) => {
    const an = (a.item.name || "").trim().toLowerCase();
    const bn = (b.item.name || "").trim().toLowerCase();
    const aEmpty = an === "";
    const bEmpty = bn === "";
    if (aEmpty && bEmpty) return a.idx - b.idx; // keep original order for blanks
    if (aEmpty) return 1; // blanks last
    if (bEmpty) return -1;
    if (an < bn) return -1;
    if (an > bn) return 1;
    return a.idx - b.idx;
  });
  return withIndex.map((x) => x.item);
};

export default function RosterPage() {
  const router = useRouter();

  // leave empty until we know if ?date= exists (prevents overwriting Schedules' date)
  const [date, setDate] = useState("");
  const [loading, setLoading] = useState(false);
  const [roster, setRoster] = useState([]);

  /* Initialize date from ?date= if present; otherwise set to today and write URL once */
  useEffect(() => {
    if (!router.isReady) return;
    const incoming = parseISODate(router.query.date);
    if (incoming) {
      setDate(incoming); // use the date passed from Schedules
    } else {
      const today = isoToday();
      setDate(today);
      router.replace(
        { pathname: router.pathname, query: { date: today } },
        undefined,
        { shallow: true }
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [router.isReady, router.query.date]);

  /* Load roster for selected date (from /api/roster) */
  useEffect(() => {
    if (!date) return; // wait until date known

    let cancelled = false;
    setRoster([]);
    setLoading(true);

    axios
      .get("/api/roster", { params: { date }, headers: { "Cache-Control": "no-cache" } })
      .then(({ data }) => {
        if (cancelled) return;
        const list = Array.isArray(data?.rows)
          ? data.rows
          : Array.isArray(data?.roster)
          ? data.roster
          : [];
        if (data?.containerUsed) console.log("Roster container:", data.containerUsed);
        setRoster(hydrateRoster(list));
      })
      .catch((e) => {
        if (cancelled) return;
        console.error("Roster load failed", e);
        toast.error(e?.response?.data?.error || "Could not load roster for that day.");
        setRoster([]);
      })
      .finally(() => !cancelled && setLoading(false));

    return () => {
      cancelled = true;
    };
  }, [date]);

  /* Handlers */
  const updateAssociate = (idx, updater) => {
    setRoster((prev) => {
      if (!Array.isArray(prev) || idx < 0 || idx >= prev.length) {
        return prev;
      }

      const next = [...prev];
      const current = sanitizeAssociate(next[idx]);
      const updated = sanitizeAssociate(updater ? updater({ ...current }) : current);
      next[idx] = updated;
      return next;
    });
  };

  const handleNameChange = (idx, value) => {
    updateAssociate(idx, (assoc) => ({ ...assoc, name: value }));
  };

  const handleCheckboxChange = (idx, field, checked) => {
    updateAssociate(idx, (assoc) => {
      if (field === "nonStockFull" && checked) {
        return { ...assoc, nonStockFull: true, nonStockHalf: false };
      }
      if (field === "nonStockHalf" && checked) {
        return { ...assoc, nonStockHalf: true, nonStockFull: false };
      }
      const nextAssoc = { ...assoc, [field]: checked };
      if (field === "callOut" && checked) {
        nextAssoc.nonStockFull = false;
        nextAssoc.nonStockHalf = false;
      }
      return nextAssoc;
    });
  };

  const addAssociate = () => {
    setRoster((prev) => [...(Array.isArray(prev) ? prev : []), createBlankAssociate()]);
  };

  const removeAssociate = (idx) => {
    setRoster((prev) => (Array.isArray(prev) ? prev.filter((_, i) => i !== idx) : prev));
  };

  /* Derived totals */
  const active = roster.filter((a) => (a.name || "").trim() !== "");
  const callOuts = active.filter((a) => a.callOut).length;
  const totalCount = Math.max(0, active.length - callOuts);

  const hoursWorkedByAssociatesSummary = totalCount * BASE_HOURS_PER_ASSOCIATE;
  const associateExtraHoursSummary = active.reduce(
    (s, a) => s + (calcAssocHours(a) - BASE_HOURS_PER_ASSOCIATE),
    0
  );
  const finalTotalHoursSummary = active.reduce((s, a) => s + calcAssocHours(a), 0);

  /* Save THIS day’s roster via /api/roster-save (normalized keys) */
  const handleSaveRoster = async () => {
    const sortedRoster = sortRosterByName(active);
    const rosterToSave = {
      id: `roster_${date}`,
      date,
      siteId: "NH-01",
      rows: sortedRoster,
      roster: sortedRoster,
      finalTotalHoursSummary,
      version: 1,
    };

    try {
      console.log("Saving roster payload:", rosterToSave);

      const res = await axios.post("/api/roster-save", rosterToSave, {
        headers: {
          "Content-Type": "application/json",
        },
        timeout: 10000, // prevents hanging requests
      });

      if (res.status === 200 || res.status === 201) {
        console.log("✅ Roster saved successfully:", res.data);
        toast.success("✅ Roster saved successfully!");
        setRoster(hydrateRoster(sortedRoster));
      } else {
        console.warn("Unexpected response:", res);
        toast.error("⚠️ Unexpected response from server.");
      }
    } catch (err) {
      console.error("❌ Save failed:", err.response?.data || err.message);
      toast.error(
        `Save failed: ${
          err.response?.data?.error ||
          err.response?.statusText ||
          "Server error (check API /api/roster)."
        }`
      );
    }
  };

  /* Render */
  return (
    <div className="pageContainer">
      <Tabs onSaveRoster={handleSaveRoster} />

      <div className={styles.pageContent}>
        <section className={`sectionCard ${styles.headerCard}`}>
          <div className={styles.headerRow}>
            <div>
              <h1 className={styles.pageTitle}>Daily Roster</h1>
              <p className={styles.pageSubtitle}>
                Manage headcount, early in adjustments, and learning curve coverage for the selected shift.
              </p>
            </div>
            {loading && <span className={styles.loadingPill}>Loading roster…</span>}
          </div>

          <div className={styles.dateToolbar}>
            <button
              type="button"
              className={styles.dateButton}
              onClick={() => setDate(addDays(date, -1))}
              disabled={!date}
            >
              ◀ Previous Day
            </button>
            <label className={styles.dateInputWrapper}>
              <span className={styles.dateLabel}>Roster Date</span>
              <input
                className={styles.dateInput}
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
            </label>
            <button
              type="button"
              className={styles.dateButton}
              onClick={() => setDate(addDays(date, 1))}
              disabled={!date}
            >
              Next Day ▶
            </button>
          </div>
        </section>

        <div className={styles.metricsRow}>
          <div className={`metricCard ${styles.metricCard}`}>
            <span className={styles.metricLabel}>Total associates ready</span>
            <span className={styles.metricValue}>{totalCount}</span>
          </div>
          <div className={`metricCard ${styles.metricCard}`}>
            <span className={styles.metricLabel}>Hours worked (base)</span>
            <span className={styles.metricValue}>{hoursWorkedByAssociatesSummary.toFixed(2)}</span>
          </div>
          <div className={`metricCard ${styles.metricCard}`}>
            <span className={styles.metricLabel}>Extra / learning curve hours</span>
            <span className={styles.metricValue}>{associateExtraHoursSummary.toFixed(2)}</span>
          </div>
        </div>

        <section className={`sectionCard ${styles.rosterCard}`}>
          <div className={styles.rosterSummaryContainer}>
            <div className={styles.tableSection}>
              <div className={`tableWrapper ${styles.tableWrapper}`}>
                <table className={`table ${styles.rosterTable}`}>
                  <caption className={styles.srOnly}>
                    Daily associate roster with early start, call out, non-stocking, learning curve, and hours worked
                    details.
                  </caption>
                  <thead>
                    <tr>
                      <th rowSpan="2" className={`${styles.headerCell} ${styles.nameColumn}`}>
                        Associates
                      </th>
                      <th colSpan="3" className={`${styles.headerCell} ${styles.headerGroup}`}>
                        Early In
                      </th>
                      <th rowSpan="2" className={`${styles.headerCell} ${styles.calloutColumn}`}>
                        Call Out / Non-Stocking Hours
                      </th>
                      <th colSpan="4" className={`${styles.headerCell} ${styles.headerGroup}`}>
                        Learning Curves
                      </th>
                      <th rowSpan="2" className={`${styles.headerCell} ${styles.hoursColumn}`}>
                        Hours Worked
                      </th>
                      <th rowSpan="2" className={`${styles.headerCell} ${styles.actionsColumn}`}>
                        Actions
                      </th>
                    </tr>
                    <tr>
                      <th className={styles.headerCell}>8:00</th>
                      <th className={styles.headerCell}>8:30</th>
                      <th className={styles.headerCell}>9:00</th>
                      <th className={styles.headerCell}>LC1</th>
                      <th className={styles.headerCell}>LC2</th>
                      <th className={styles.headerCell}>LC3</th>
                      <th className={styles.headerCell}>LC4</th>
                    </tr>
                  </thead>

                  <tbody>
                    {roster.length === 0 ? (
                      <tr>
                        <td className={styles.emptyStateCell} colSpan={11}>
                          <p className={styles.emptyState}>
                            {loading ? 'Loading roster…' : 'No associates found for this date. Use “+ Add Associate” to start a roster.'}
                          </p>
                        </td>
                      </tr>
                    ) : (
                      roster.map((assoc, idx) => (
                        <tr key={idx} className={styles.tableRow}>
                          <td className={`${styles.tableCell} ${styles.nameCell}`} data-label="Associate">
                            <input
                              className={styles.nameInput}
                              type="text"
                              value={assoc.name}
                              onChange={(e) => handleNameChange(idx, e.target.value)}
                              placeholder="Associate name"
                              aria-label="Associate name"
                            />
                          </td>

                          <td className={styles.tableCell} data-label="Early In 8:00">
                            <input
                              className={styles.checkboxInput}
                              type="checkbox"
                              checked={!!assoc.earlyIn8}
                              onChange={(e) => handleCheckboxChange(idx, "earlyIn8", e.target.checked)}
                              aria-label="Early in at 8:00"
                            />
                          </td>
                          <td className={styles.tableCell} data-label="Early In 8:30">
                            <input
                              className={styles.checkboxInput}
                              type="checkbox"
                              checked={!!assoc.earlyIn830}
                              onChange={(e) => handleCheckboxChange(idx, "earlyIn830", e.target.checked)}
                              aria-label="Early in at 8:30"
                            />
                          </td>
                          <td className={styles.tableCell} data-label="Early In 9:00">
                            <input
                              className={styles.checkboxInput}
                              type="checkbox"
                              checked={!!assoc.earlyIn9}
                              onChange={(e) => handleCheckboxChange(idx, "earlyIn9", e.target.checked)}
                              aria-label="Early in at 9:00"
                            />
                          </td>

                          <td
                            className={`${styles.tableCell} ${styles.calloutCell}`}
                            data-label="Call Out or Non-Stocking"
                          >
                            <div className={styles.calloutSplit}>
                              <div className={styles.calloutGroup}>
                                <span className={styles.calloutTitle}>Call Out</span>
                                <input
                                  className={styles.checkboxInput}
                                  type="checkbox"
                                  checked={!!assoc.callOut}
                                  onChange={(e) => handleCheckboxChange(idx, "callOut", e.target.checked)}
                                  aria-label="Associate called out"
                                />
                              </div>
                              <div className={styles.calloutGroup}>
                                <span className={styles.calloutTitle}>Non-Stocking</span>
                                <div className={styles.nonStockOptions}>
                                  <label className={styles.nonStockOption}>
                                    <span>Full</span>
                                    <input
                                      className={styles.checkboxInput}
                                      type="checkbox"
                                      checked={!!assoc.nonStockFull}
                                      onChange={(e) => handleCheckboxChange(idx, "nonStockFull", e.target.checked)}
                                      aria-label="Non-stocking full shift"
                                    />
                                  </label>
                                  <label className={styles.nonStockOption}>
                                    <span>Half</span>
                                    <input
                                      className={styles.checkboxInput}
                                      type="checkbox"
                                      checked={!!assoc.nonStockHalf}
                                      onChange={(e) => handleCheckboxChange(idx, "nonStockHalf", e.target.checked)}
                                      aria-label="Non-stocking half shift"
                                    />
                                  </label>
                                </div>
                              </div>
                            </div>
                          </td>

                          <td className={styles.tableCell} data-label="Learning Curve LC1">
                            <input
                              className={styles.checkboxInput}
                              type="checkbox"
                              checked={!!assoc.lc1}
                              onChange={(e) => handleCheckboxChange(idx, "lc1", e.target.checked)}
                              aria-label="Learning curve level 1"
                            />
                          </td>
                          <td className={styles.tableCell} data-label="Learning Curve LC2">
                            <input
                              className={styles.checkboxInput}
                              type="checkbox"
                              checked={!!assoc.lc2}
                              onChange={(e) => handleCheckboxChange(idx, "lc2", e.target.checked)}
                              aria-label="Learning curve level 2"
                            />
                          </td>
                          <td className={styles.tableCell} data-label="Learning Curve LC3">
                            <input
                              className={styles.checkboxInput}
                              type="checkbox"
                              checked={!!assoc.lc3}
                              onChange={(e) => handleCheckboxChange(idx, "lc3", e.target.checked)}
                              aria-label="Learning curve level 3"
                            />
                          </td>
                          <td className={styles.tableCell} data-label="Learning Curve LC4">
                            <input
                              className={styles.checkboxInput}
                              type="checkbox"
                              checked={!!assoc.lc4}
                              onChange={(e) => handleCheckboxChange(idx, "lc4", e.target.checked)}
                              aria-label="Learning curve level 4"
                            />
                          </td>

                          <td
                            className={`${styles.tableCell} ${styles.hoursCell}`}
                            data-label="Hours Worked"
                            aria-label={`Hours worked for ${assoc.name || 'associate'}`}
                          >
                            {calcAssocHours(assoc).toFixed(2)}
                          </td>

                          <td className={`${styles.tableCell} ${styles.actionsCell}`} data-label="Actions">
                            <button
                              type="button"
                              onClick={() => removeAssociate(idx)}
                              className={`removeButton ${styles.removeButton}`}
                              aria-label={`Remove ${assoc.name || 'associate'}`}
                            >
                              Remove
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              <div className={styles.buttonRow}>
                <button
                  type="button"
                  onClick={addAssociate}
                  className={`addButton ${styles.addButton}`}
                >
                  + Add Associate
                </button>
              </div>
            </div>

            <aside className={styles.summarySection}>
              <div className={styles.summaryCard}>
                <h3 className={styles.summaryTitle}>Hours Summary</h3>
                <div className={styles.summaryItem}>
                  <span>Hours Worked</span>
                  <span className={styles.summaryValue}>{hoursWorkedByAssociatesSummary.toFixed(2)}</span>
                </div>
                <div className={styles.summaryItem}>
                  <span>Extra Hours</span>
                  <span className={styles.summaryValue}>{associateExtraHoursSummary.toFixed(2)}</span>
                </div>
                <div className={styles.summaryItem}>
                  <span>Final Total</span>
                  <span className={styles.summaryValue}>{finalTotalHoursSummary.toFixed(2)}</span>
                </div>
              </div>
            </aside>
          </div>
        </section>

        <section className={`sectionCard ${styles.footerCard}`}>
          <div className={styles.footerContent}>
            <span>Total Associates Ready</span>
            <span className={styles.footerValue}>{totalCount}</span>
          </div>
        </section>
      </div>
    </div>
  );
}

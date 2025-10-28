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
const sortRosterByName = (list) => {
  const withIndex = list.map((item, idx) => ({ item, idx }));
  withIndex.sort((a, b) => {
    const an = (a.item.name || "").trim().toLowerCase();
    const bn = (b.item.name || "").trim().toLowerCase();
    const aEmpty = an === "";
    const bEmpty = bn === "";
    if (aEmpty && bEmpty) return a.idx - b.idx; // keep original order for blanks
    if (aEmpty) return 1;                        // blanks last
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
        setRoster(list);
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
  const handleNameChange = (idx, value) => {
    const copy = [...roster];
    copy[idx].name = value;
    setRoster(copy);
  };

  const handleCheckboxChange = (idx, field, checked) => {
    const copy = [...roster];
    if (field === "nonStockFull" && checked) {
      copy[idx].nonStockFull = true;
      copy[idx].nonStockHalf = false;
    } else if (field === "nonStockHalf" && checked) {
      copy[idx].nonStockHalf = true;
      copy[idx].nonStockFull = false;
    } else {
      copy[idx][field] = checked;
    }
    setRoster(copy);
  };

  const addAssociate = () => {
    setRoster((prev) => [
      ...prev,
      {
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
      },
    ]);
  };

  const removeAssociate = (idx) => {
    setRoster(roster.filter((_, i) => i !== idx));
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
        setRoster(sortedRoster);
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
    <div className={styles.rosterContainer}>
      <Tabs onSaveRoster={handleSaveRoster} />

      {/* Date toolbar */}
      <div style={{ display: "flex", gap: 8, alignItems: "center", margin: "12px 0" }}>
        <button onClick={() => setDate(addDays(date, -1))} disabled={!date}>◀</button>
        <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        <button onClick={() => setDate(addDays(date, 1))} disabled={!date}>▶</button>
        {loading && <span>Loading…</span>}
      </div>

      <h2 className={styles.pageHeading}>Daily Roster</h2>

      <div className={styles.rosterSummaryContainer}>
        <div className={styles.rosterTableSection}>
          <div className={styles.rosterTableWrapper}>
            <table className={styles.rosterTable}>
            <thead>
              <tr>
                <th rowSpan="2" className={`${styles.tableHeaderCell} ${styles.associateCol}`}>Associates</th>
                <th colSpan="3" className={styles.tableHeaderGroup}>Early In</th>
                <th rowSpan="2" className={styles.tableHeaderCell}>Call Out / Non-Stocking Hours</th>
                <th colSpan="4" className={styles.tableHeaderGroup}>Learning Curves</th>
                <th rowSpan="2" className={`${styles.tableHeaderCell} ${styles.hoursWorkedCol}`}>Hours Worked by Associates</th>
                <th rowSpan="2" className={styles.tableHeaderCell}>Actions</th>
              </tr>
              <tr>
                <th className={styles.tableHeaderCell}>8:00</th>
                <th className={styles.tableHeaderCell}>8:30</th>
                <th className={styles.tableHeaderCell}>9:00</th>
                <th className={styles.tableHeaderCell}>LC1</th>
                <th className={styles.tableHeaderCell}>LC2</th>
                <th className={styles.tableHeaderCell}>LC3</th>
                <th className={styles.tableHeaderCell}>LC4</th>
              </tr>
            </thead>

            <tbody>
              {roster.map((assoc, idx) => (
                <tr key={idx} className={styles.tableRow}>
                  <td className={`${styles.tableCell} ${styles.nameInputCell}`}>
                    <input
                      type="text"
                      value={assoc.name}
                      onChange={(e) => handleNameChange(idx, e.target.value)}
                    />
                  </td>

                  <td className={styles.tableCell}>
                    <input
                      type="checkbox"
                      checked={!!assoc.earlyIn8}
                      onChange={(e) => handleCheckboxChange(idx, "earlyIn8", e.target.checked)}
                    />
                  </td>
                  <td className={styles.tableCell}>
                    <input
                      type="checkbox"
                      checked={!!assoc.earlyIn830}
                      onChange={(e) => handleCheckboxChange(idx, "earlyIn830", e.target.checked)}
                    />
                  </td>
                  <td className={styles.tableCell}>
                    <input
                      type="checkbox"
                      checked={!!assoc.earlyIn9}
                      onChange={(e) => handleCheckboxChange(idx, "earlyIn9", e.target.checked)}
                    />
                  </td>

                  <td className={styles.tableCell}>
                    <div className={styles.calloutSplitCell}>
                      <div className={styles.calloutHalf}>
                        <label className={styles.calloutLabel}>Call Out</label>
                        <input
                          type="checkbox"
                          checked={!!assoc.callOut}
                          onChange={(e) => handleCheckboxChange(idx, "callOut", e.target.checked)}
                        />
                      </div>
                      <div className={styles.calloutHalf}>
                        <label className={styles.calloutLabel}>Non-Stocking</label>
                        <div className={styles.nonStockStack}>
                          <label className={styles.nsOption}>
                            <span>Full</span>
                            <input
                              type="checkbox"
                              checked={!!assoc.nonStockFull}
                              onChange={(e) => handleCheckboxChange(idx, "nonStockFull", e.target.checked)}
                            />
                          </label>
                          <label className={styles.nsOption}>
                            <span>Half</span>
                            <input
                              type="checkbox"
                              checked={!!assoc.nonStockHalf}
                              onChange={(e) => handleCheckboxChange(idx, "nonStockHalf", e.target.checked)}
                            />
                          </label>
                        </div>
                      </div>
                    </div>
                  </td>

                  <td className={styles.tableCell}>
                    <input
                      type="checkbox"
                      checked={!!assoc.lc1}
                      onChange={(e) => handleCheckboxChange(idx, "lc1", e.target.checked)}
                    />
                  </td>
                  <td className={styles.tableCell}>
                    <input
                      type="checkbox"
                      checked={!!assoc.lc2}
                      onChange={(e) => handleCheckboxChange(idx, "lc2", e.target.checked)}
                    />
                  </td>
                  <td className={styles.tableCell}>
                    <input
                      type="checkbox"
                      checked={!!assoc.lc3}
                      onChange={(e) => handleCheckboxChange(idx, "lc3", e.target.checked)}
                    />
                  </td>
                  <td className={styles.tableCell}>
                    <input
                      type="checkbox"
                      checked={!!assoc.lc4}
                      onChange={(e) => handleCheckboxChange(idx, "lc4", e.target.checked)}
                    />
                  </td>

                  <td className={`${styles.tableCell} ${styles.outputHours}`}>
                    {calcAssocHours(assoc).toFixed(2)}
                  </td>

                  <td className={styles.tableCell}>
                    <button
                      onClick={() => removeAssociate(idx)}
                      className={styles.removeAssociateButton}
                    >
                      Remove
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

            <div className={styles.buttonRow}>
              <button onClick={addAssociate} className={styles.addAssociateButton}>
                + Add Associate
              </button>
            </div>
          </div>
        </div>

        <div className={styles.summarySection}>
          <div className={styles.summaryBox}>
            <h3 className={styles.sectionTitle}>Summary</h3>
            <div className={styles.summaryItem}>
              <span>Hours Worked by Associate:</span>
              <span className={styles.summaryValueHoursWorkedByAssociate}>
                {hoursWorkedByAssociatesSummary.toFixed(2)}
              </span>
            </div>
            <div className={styles.summaryItem}>
              <span>Associate Extra Hours:</span>
              <span className={styles.summaryValueExtraHours}>
                {associateExtraHoursSummary.toFixed(2)}
              </span>
            </div>
            <div className={styles.summaryItem}>
              <span>Final Total Hours:</span>
              <span className={styles.summaryValueFinalTotalHours}>
                {finalTotalHoursSummary.toFixed(2)}
              </span>
            </div>
          </div>
        </div>
      </div>

      <div className={styles.totalCountFooter}>Total Associates: {totalCount}</div>
    </div>
  );
}

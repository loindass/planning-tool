// pages/shift-assignments.jsx
import React, { useEffect, useMemo, useState } from 'react';
import axios from 'axios';
import { toast } from 'react-toastify';
import { useRouter } from 'next/router';
import Tabs from '../components/Tabs';
import styles from './ShiftAssignments.module.css';
import { addDays, isoToday, parseISODate } from '../src/utils/date';

/* ---------- Areas (unchanged) ---------- */
const BREAKDOWN_CONFIG = [
  { name: 'Foods', departments: ['Foods'] },
  { name: 'Liquids', departments: ['Liquids'] },
  { name: 'Candy', departments: ['Candy'] },
  { name: 'Wine', departments: ['Wine'] },
  { name: 'Dairy/97 Wall', departments: ['Dairy', '97 Wall'] },
  { name: 'Frozen', departments: ['Frozen'] },
  { name: 'Infants', departments: ['Infants'] },
  { name: 'Paper', departments: ['Paper'] },
  { name: 'Chem', departments: ['Chem'] },
  { name: 'Pets', departments: ['Pets'] },
  { name: 'OTC', departments: ['OTC'] },
  { name: 'HBA', departments: ['HBA'] },
  { name: 'Beauty', departments: ['Beauty'] },
  { name: 'Middle', departments: ['Stationary', 'Crafts', 'Celebration', 'Home Decor', 'Bath & Shower', 'Bedding', 'Closet Organization'] },
  { name: 'Auto/Hardware/Sporting', departments: ['Auto', 'Hardware', 'Motor Oil', 'Paint', 'Sporting'] },
  { name: 'Housewares', departments: ['Kitchen & Dining', 'Furniture & Luggage', 'Housewares'] },
  { name: 'Toys', departments: ['Toys'] },
  { name: 'L&G', departments: ['L&G'] },
  { name: 'Seasonal', departments: ['Seasonal'] },
  { name: 'Apparel', departments: ['Apparel'] },
];

const ASSIGNABLE_AREAS = [
  ...BREAKDOWN_CONFIG.map(g => g.name),
  'Clean Up',
  'Backroom',
].sort();

function normalizeAssignments(doc) {
  const raw = Array.isArray(doc?.rows)
    ? doc.rows
    : Array.isArray(doc?.assignments)
    ? doc.assignments
    : [];

  const clean = (s) => (s || '').trim();

  return raw
    .map(r => ({
      associateName: clean(r.associateName || r.name),
      primary: clean(r.primary ?? r.assignment1 ?? r.assignment),
      secondary: clean(r.secondary ?? r.assignment2 ?? r.area),
      tertiary: clean(r.tertiary ?? r.assignment3 ?? r.notes),
    }))
    .filter(r => r.associateName !== '');
}

function extractRosterNames(doc) {
  const arr = Array.isArray(doc?.rows)
    ? doc.rows
    : Array.isArray(doc?.roster)
    ? doc.roster
    : Array.isArray(doc)
    ? doc
    : [];
  const names = arr
    .map(r => (typeof r === 'string' ? r : (r?.name || '')))
    .map(s => (s || '').trim())
    .filter(Boolean);
  // unique + alpha
  return Array.from(new Set(names)).sort((a,b) => a.localeCompare(b));
}

function alignToRoster(rosterNames, currentAssignments) {
  const byKey = new Map(
    currentAssignments.map(a => [a.associateName.trim().toLowerCase(), a])
  );
  const rosterSet = new Set(rosterNames.map(n => n.toLowerCase()));

  const aligned = rosterNames.map(name => {
    const k = name.toLowerCase();
    const existing = byKey.get(k);
    return existing
      ? { ...existing, associateName: name } // keep their picks
      : { associateName: name, primary: '', secondary: '', tertiary: '' };
  });

  const removed = currentAssignments.filter(a => !rosterSet.has(a.associateName.trim().toLowerCase()));
  const added = rosterNames.filter(n => !byKey.has(n.toLowerCase()));

  return { aligned, removedCount: removed.length, addedCount: added.length };
}

export default function ShiftAssignmentsPage() {
  const router = useRouter();
  const qDate = parseISODate(router.query.date);

  const [date, setDate] = useState(qDate || isoToday());
  const [loading, setLoading] = useState(false);

  // UI state the table renders
  // [{ associateName, primary, secondary, tertiary }]
  const [assignments, setAssignments] = useState([]);

  // right-side area breakdown
  const [workloadData, setWorkloadData] = useState({});
  const [areaBreakdown, setAreaBreakdown] = useState([]);

  /* Keep the ?date= in the URL for shareability */
  useEffect(() => {
    if (!router.isReady) return;
    router.replace({ pathname: router.pathname, query: { date } }, undefined, { shallow: true });
  }, [date, router]);

  /* Load assignments + roster and ALIGN so only current associates show */
  useEffect(() => {
    let cancelled = false;

    (async () => {
      if (!date) return;
      try {
        setLoading(true);

        const [aRes, roRes, sdRes] = await Promise.all([
          axios.get('/api/shift-assignments', { params: { date } }).catch(() => ({ data: null })),
          axios.get('/api/roster', { params: { date } }).catch(() => ({ data: null })),
          axios.get('/api/shift-data', { params: { date } }).catch(() => ({ data: null })),
        ]);

        const rosterNames = extractRosterNames(Array.isArray(roRes?.data) ? roRes.data[0] : roRes?.data);
        const saved = normalizeAssignments(Array.isArray(aRes?.data) ? aRes.data[0] : aRes?.data);

        let list = [];
        if (rosterNames.length === 0) {
          list = [];
        } else {
          const { aligned, removedCount, addedCount } = alignToRoster(rosterNames, saved);
          list = aligned;
          if (!cancelled) {
            if (removedCount > 0) toast.info(`Removed ${removedCount} associate(s) not on the roster.`);
            if (addedCount > 0 && saved.length > 0) toast.info(`Added ${addedCount} new associate(s) from the roster.`);
          }
        }

        if (!cancelled) setAssignments(list);

        // Right-side table data (best effort)
        const sdDoc = Array.isArray(sdRes?.data) ? sdRes.data[0] : sdRes?.data;
        if (!cancelled) setWorkloadData(sdDoc?.workloadData || {});
      } catch (err) {
        console.error('Failed to load assignments for day:', err?.response?.data || err);
        if (!cancelled) {
          setAssignments([]);
          toast.error('Could not load assignments for that day.');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => { cancelled = true; };
  }, [date]);

  /* Area breakdown from workload data (same logic you had) */
  useEffect(() => {
    if (!workloadData || !Object.keys(workloadData).length) { setAreaBreakdown([]); return; }
    const rows = BREAKDOWN_CONFIG.map(group => {
      const hours = group.departments.reduce((sum, d) => sum + (workloadData[d]?.hours || 0), 0);
      return { area: group.name, hours, suggestedStaffing: hours / 6 };
    });
    setAreaBreakdown(rows);
  }, [workloadData]);

  /* Handlers */
  const handleAssignmentChange = (associateName, field, value) => {
    setAssignments(prev =>
      prev.map(a => a.associateName === associateName ? { ...a, [field]: value } : a)
    );
  };

  const handleSaveAssignments = async () => {
    try {
      // convert UI shape -> API normalized rows
      const rowsPayload = assignments.map(a => ({
        name: a.associateName,
        assignment1: a.primary,
        assignment2: a.secondary,
        assignment3: a.tertiary,
      }));

      const payload = {
        id: `assignments_${date}`, // normalized id
        date,
        siteId: 'NH-01',
        rows: rowsPayload,        // normalized key
        version: 1,
      };

      const res = await axios.post('/api/shift-assignments-save', payload);
      if (res.status === 200) {
        toast.success(`Assignments saved for ${date}`);
      } else {
        toast.error('Failed to save assignments.');
      }
    } catch (err) {
      console.error(err);
      toast.error(`Save failed: ${err?.response?.data?.error || err.message}`);
    }
  };

  const totals = useMemo(() => {
    const totalAssociates = assignments.length;
    const assignedAreaSet = new Set();
    let unassignedAssociates = 0;

    assignments.forEach((assoc) => {
      const { primary, secondary, tertiary } = assoc;
      const hasPrimary = (primary || '').trim() !== '';
      if (!hasPrimary) unassignedAssociates += 1;

      [primary, secondary, tertiary].forEach((value) => {
        const clean = (value || '').trim();
        if (clean) assignedAreaSet.add(clean);
      });
    });

    return {
      totalAssociates,
      assignedAreas: assignedAreaSet.size,
      unassignedAssociates,
    };
  }, [assignments]);

  const areaTotals = useMemo(() => {
    const totalsAccumulator = areaBreakdown.reduce(
      (acc, row) => {
        acc.hours += row.hours;
        acc.suggested += row.suggestedStaffing;
        return acc;
      },
      { hours: 0, suggested: 0 }
    );

    return {
      hours: totalsAccumulator.hours,
      suggested: totalsAccumulator.suggested,
    };
  }, [areaBreakdown]);

  const goToPreviousDay = () => setDate(addDays(date, -1));
  const goToNextDay = () => setDate(addDays(date, 1));

  return (
    <div className={`pageContainer ${styles.shiftAssignmentsPage}`}>
      <Tabs onSaveAssignments={handleSaveAssignments} />

      <section className={styles.summaryBanner}>
        <h1 className={styles.bannerTitle}>Daily Assignments</h1>
        <p className={styles.bannerSubtitle}>Assign associates to departments and review workload distribution.</p>
      </section>

      <div className={styles.dateBar}>
        <button className={styles.navButton} type="button" onClick={goToPreviousDay} aria-label="Previous day">
          ◀
        </button>
        <div className={styles.datePickerGroup}>
          <label className={styles.srOnly} htmlFor="assignments-date-picker">
            Select date
          </label>
          <input
            id="assignments-date-picker"
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
        </div>
        <button className={styles.navButton} type="button" onClick={goToNextDay} aria-label="Next day">
          ▶
        </button>
        {loading && <span className={styles.loadingPill}>Loading…</span>}
      </div>

      <div className={styles.metricOverview}>
        <div className={`metricCard ${styles.metricCard}`}>
          <span className={styles.metricLabel}>Total Associates</span>
          <span className={styles.metricValue}>{totals.totalAssociates}</span>
        </div>
        <div className={`metricCard ${styles.metricCard}`}>
          <span className={styles.metricLabel}>Assigned Areas</span>
          <span className={styles.metricValue}>{totals.assignedAreas}</span>
        </div>
        <div className={`metricCard ${styles.metricCard}`}>
          <span className={styles.metricLabel}>Unassigned Associates</span>
          <span className={styles.metricValue}>{totals.unassignedAssociates}</span>
        </div>
      </div>

      <div className={styles.mainLayoutGrid}>
        <section className={`sectionCard ${styles.sectionCard}`}>
          <header className={styles.sectionHeader}>
            <div>
              <h2 className={styles.sectionTitle}>Daily Assignments Table</h2>
              <p className={styles.sectionHint}>Map each associate to their coverage areas for the shift.</p>
            </div>
            <button className={styles.saveButton} type="button" onClick={handleSaveAssignments}>
              Save Assignments
            </button>
          </header>

          <div className={styles.tableWrapper}>
            <table className={styles.assignmentsTable}>
              <thead>
                <tr>
                  <th scope="col" className={`${styles.tableHeaderCell} ${styles.nameColumn}`}>
                    Associate
                  </th>
                  <th scope="col" className={styles.tableHeaderCell}>Assignment 1</th>
                  <th scope="col" className={styles.tableHeaderCell}>Assignment 2</th>
                  <th scope="col" className={styles.tableHeaderCell}>Assignment 3</th>
                </tr>
              </thead>
              <tbody>
                {assignments.map((assoc) => (
                  <tr key={assoc.associateName} className={styles.tableRow}>
                    <td className={`${styles.tableCell} ${styles.nameCell}`}>{assoc.associateName}</td>
                    {["primary", "secondary", "tertiary"].map((field) => (
                      <td key={field} className={styles.tableCell}>
                        <select
                          value={assoc[field]}
                          onChange={(e) => handleAssignmentChange(assoc.associateName, field, e.target.value)}
                        >
                          <option value="">Select area…</option>
                          {ASSIGNABLE_AREAS.map((area) => (
                            <option key={area} value={area}>
                              {area}
                            </option>
                          ))}
                        </select>
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {assignments.length === 0 && (
            <div className={styles.emptyStateBox}>
              <p>No associates on the roster for this date.</p>
            </div>
          )}
        </section>

        <section className={`sectionCard ${styles.sectionCard}`}>
          <div className={styles.breakdownHeader}>
            <h2 className={styles.breakdownTitle}>Area Breakdown</h2>
            <div className={styles.breakdownTotals}>
              <div className={styles.breakdownMetric}>
                <span className={styles.breakdownLabel}>Total Hours</span>
                <span className={styles.breakdownValue}>{areaTotals.hours.toFixed(2)}</span>
              </div>
              <div className={styles.breakdownMetric}>
                <span className={styles.breakdownLabel}>Suggested Staffing</span>
                <span className={styles.breakdownValue}>{areaTotals.suggested.toFixed(2)}</span>
              </div>
            </div>
          </div>

          <div className={styles.tableWrapper}>
            <table className={styles.areaBreakdownTable}>
              <thead>
                <tr>
                  <th scope="col" className={`${styles.tableHeaderCell} ${styles.nameColumn}`}>
                    Area
                  </th>
                  <th scope="col" className={styles.tableHeaderCell}>Hours</th>
                  <th scope="col" className={styles.tableHeaderCell}>Suggested Staffing</th>
                </tr>
              </thead>
              <tbody>
                {areaBreakdown.map(({ area, hours, suggestedStaffing }) => (
                  <tr key={area} className={styles.tableRow}>
                    <td className={`${styles.tableCell} ${styles.nameCell}`}>{area}</td>
                    <td className={`${styles.tableCell} ${styles.numericCell}`}>{hours.toFixed(2)}</td>
                    <td className={`${styles.tableCell} ${styles.numericCell}`}>{suggestedStaffing.toFixed(2)}</td>
                  </tr>
                ))}
                {areaBreakdown.length === 0 && (
                  <tr>
                    <td colSpan={3} className={`${styles.tableCell} ${styles.emptyRowCell}`}>
                      Workload data not available for this date.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}

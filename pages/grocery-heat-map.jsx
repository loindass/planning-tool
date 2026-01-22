// pages/grocery-heat-map.jsx
import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/router';
import axios from 'axios';
import { toast } from 'react-toastify';
import Tabs from '../components/Tabs';
import styles from './GroceryHeatMap.module.css';
import { addDays, isoToday, parseISODate } from '../src/utils/date';

const AISLE_LAYOUT = [
  { aisles: ['A1', 'A2'] }, { aisles: ['A3', 'A4'] }, { aisles: ['A8', 'A9'] },
  { aisles: ['A10', 'A11'] }, { aisles: ['A12', 'A13'] }, { aisles: ['A14', 'A15'] },
  { aisles: ['A16', 'A17'] }, { aisles: ['A18', 'A19'] }, { aisles: ['A20', 'A21'] },
  { aisles: ['A22', 'A23'] }, { aisles: ['A24', 'A25'] },
  { aisles: ['A26', 'A27', 'A28', 'A29', 'A30'] }, // Liquids block
  { aisles: ['GR', 'H19', 'Unknown'] } // Foods group
];

const getDepartmentForAisle = (aisle) =>
  (['A26', 'A27', 'A28', 'A29', 'A30'].includes(aisle) ? 'Liquids' : 'Foods');

const uniq = (arr) => Array.from(new Set(arr));

export default function GroceryHeatMapPage() {
  const router = useRouter();
  const qDate = parseISODate(router.query.date);

  const [date, setDate] = useState(qDate || isoToday());
  const [loading, setLoading] = useState(false);
  const [aisleData, setAisleData] = useState([]);
  const [groupAssignments, setGroupAssignments] = useState({});
  const [cphData, setCphData] = useState({});
  const [foodsTeam, setFoodsTeam] = useState([]);
  const [liquidsTeam, setLiquidsTeam] = useState([]);

  useEffect(() => {
    if (!router.isReady) return;
    router.replace({ pathname: router.pathname, query: { date } }, undefined, { shallow: true });
  }, [date, router]);

  useEffect(() => {
    (async () => {
      try {
        setLoading(true);

        const hm = await axios.get('/api/heat-map', { params: { date } });
        const heatDoc = Array.isArray(hm.data) ? hm.data[0] : hm.data;

        const asg = await axios.get('/api/shift-assignments', { params: { date } });
        const assignDoc = Array.isArray(asg.data) ? asg.data[0] : asg.data;

        const sd = await axios.get('/api/shift-data', { params: { date } });
        const shiftDoc = sd.data ?? null;
        setCphData(shiftDoc?.cph || {});

        let rosterNames = [];
        try {
          const rosterRes = await axios.get('/api/roster', { params: { date } });
          const rosterDoc = Array.isArray(rosterRes.data) ? rosterRes.data[0] : rosterRes.data;
          const rows = Array.isArray(rosterDoc?.rows)
            ? rosterDoc.rows
            : Array.isArray(rosterDoc?.roster)
            ? rosterDoc.roster
            : [];
          rosterNames = uniq(
            rows.map(r => (r?.name || '').trim()).filter(Boolean)
          ).sort((a, b) => a.localeCompare(b));
        } catch {
          // ignore missing roster
        }

        const normRows = (() => {
          if (Array.isArray(assignDoc?.assignments)) {
            return assignDoc.assignments
              .map(r => ({
                name: (r?.associateName || '').trim(),
                primary: r?.primary ?? r?.assignment1 ?? r?.assignment ?? '',
                secondary: r?.secondary ?? r?.assignment2 ?? r?.area ?? '',
                tertiary: r?.tertiary ?? r?.assignment3 ?? r?.notes ?? '',
              }))
              .filter(r => r.name);
          }
          if (Array.isArray(assignDoc?.rows)) {
            return assignDoc.rows
              .map(r => ({
                name: (r?.name || '').trim(),
                primary: r?.assignment1 ?? r?.primary ?? '',
                secondary: r?.assignment2 ?? r?.secondary ?? '',
                tertiary: r?.assignment3 ?? r?.tertiary ?? '',
              }))
              .filter(r => r.name);
          }
          return [];
        })();

        const allAssignmentNames = uniq(normRows.map(r => r.name)).sort((a, b) => a.localeCompare(b));

        const hasValue = (v, target) => (v || '').trim().toLowerCase() === target;
        const inAny = (r, target) =>
          hasValue(r.primary, target) || hasValue(r.secondary, target) || hasValue(r.tertiary, target);

        const foodsAssigned = uniq(
          normRows.filter(r => inAny(r, 'foods')).map(r => r.name)
        ).sort((a, b) => a.localeCompare(b));

        const liquidsAssigned = uniq(
          normRows.filter(r => inAny(r, 'liquids')).map(r => r.name)
        ).sort((a, b) => a.localeCompare(b));

        const groceryTeam = uniq([...foodsAssigned, ...liquidsAssigned]).sort((a, b) => a.localeCompare(b));

        setFoodsTeam(groceryTeam.length ? groceryTeam : (allAssignmentNames.length ? allAssignmentNames : rosterNames));
        setLiquidsTeam(groceryTeam.length ? groceryTeam : (allAssignmentNames.length ? allAssignmentNames : rosterNames));

        setGroupAssignments(heatDoc?.groupAssignments || {});
        const allAisles = AISLE_LAYOUT.flatMap(g => g.aisles);
        const init = allAisles.map(a => {
          const saved = heatDoc?.aisleData?.find(x => x.aisle === a);
          return { aisle: a, caseTotal: saved?.caseTotal || 0 };
        });
        setAisleData(init);
      } catch (e) {
        console.error(e);
        toast.error('Failed to load Heat Map for that day.');
        setAisleData([]);
        setGroupAssignments({});
        setFoodsTeam([]);
        setLiquidsTeam([]);
      } finally {
        setLoading(false);
      }
    })();
  }, [date]);

  const getTeamForGroup = (group) => {
    const dept = getDepartmentForAisle(group.aisles[0]);
    if (dept === 'Liquids') return liquidsTeam;
    return uniq([...foodsTeam, ...liquidsTeam]).sort((a, b) => a.localeCompare(b));
  };

  const handleCaseChange = (aisle, value) => {
    setAisleData(cur =>
      cur.map(it => (it.aisle === aisle ? { ...it, caseTotal: parseFloat(value) || 0 } : it))
    );
  };

  const handleGroupAssignmentChange = (groupKey, associateName) => {
    setGroupAssignments(prev => ({ ...prev, [groupKey]: associateName }));
  };

  const handleSaveHeatMap = async () => {
    try {
      const payload = {
        id: `heatmap-${date}`,
        date,
        siteId: 'NH-01',
        aisleData,
        groupAssignments,
        version: 1,
      };
      await axios.post('/api/heat-map-save', payload);
      toast.success(`Heat Map saved for ${date}`);
    } catch (e) {
      console.error(e);
      toast.error(`Save failed: ${e?.response?.data?.error || e.message}`);
    }
  };

  const getGroupTotals = (aisleGroup) => {
    const out = { combinedTotal: 0, totalHours: 0 };
    aisleGroup.forEach(aisleName => {
      const caseTotal = (aisleData.find(a => a.aisle === aisleName)?.caseTotal) || 0;
      const dept = getDepartmentForAisle(aisleName);
      const cph = cphData[dept] || 70;
      out.combinedTotal += caseTotal;
      out.totalHours += caseTotal / (cph || 1);
    });
    return out;
  };

  const finalTotals = {
    cases: aisleData.reduce((s, a) => s + a.caseTotal, 0),
    hours: AISLE_LAYOUT.reduce((s, g) => s + getGroupTotals(g.aisles).totalHours, 0),
  };

  const averageCasesPerHour = finalTotals.hours > 0 ? finalTotals.cases / finalTotals.hours : 0;
  const formatNumber = (value, fractionDigits = 0) => {
    if (!Number.isFinite(value)) return '0';
    return value.toLocaleString(undefined, {
      minimumFractionDigits: fractionDigits,
      maximumFractionDigits: fractionDigits,
    });
  };

  return (
    <div className={`pageContainer ${styles.heatMapPage}`}>
      <Tabs onSaveHeatMap={handleSaveHeatMap} />

      <section className={styles.banner}>
        <h2 className={styles.bannerTitle}>Grocery Heat Map</h2>
        <p className={styles.bannerSubtitle}>
          Track workload distribution and aisle productivity by department.
        </p>
      </section>

      <section className={styles.dateBar}>
        <button className={styles.navButton} onClick={() => setDate(addDays(date, -1))} aria-label="Previous day">
          ◀
        </button>
        <div className={styles.dateField}>
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className={styles.dateInput}
          />
          {loading && <span className={styles.loadingHint}>Loading…</span>}
        </div>
        <button className={styles.navButton} onClick={() => setDate(addDays(date, 1))} aria-label="Next day">
          ▶
        </button>
      </section>

      <section className={`sectionCard ${styles.metricsSection}`}>
        <header className={styles.sectionHeader}>
          <h3 className={styles.sectionTitle}>Department Snapshot</h3>
          <p className={styles.sectionHint}>Aggregate workload metrics for today&apos;s grocery teams.</p>
        </header>
        <div className={styles.metricOverview}>
          <div className={styles.metricCard}>
            <span className={styles.metricLabel}>Total Case Count</span>
            <span className={styles.metricValue}>{formatNumber(finalTotals.cases, 0)}</span>
          </div>
          <div className={styles.metricCard}>
            <span className={styles.metricLabel}>Total Hours</span>
            <span className={styles.metricValue}>{formatNumber(finalTotals.hours, 2)}</span>
          </div>
          <div className={styles.metricCard}>
            <span className={styles.metricLabel}>Average Cases per Hour</span>
            <span className={styles.metricValue}>{formatNumber(averageCasesPerHour, 2)}</span>
          </div>
        </div>
      </section>

      <section className={`sectionCard ${styles.heatMapSection}`}>
        <header className={styles.sectionHeaderBar}>
          <div>
            <h3 className={styles.sectionBarTitle}>Heat Map Overview</h3>
            <p className={styles.sectionBarSubtitle}>Input totals by aisle and assign team coverage.</p>
          </div>
        </header>
        <div className={styles.tableScroll}>
          <table className={styles.heatMapTable}>
            <thead>
              <tr>
                <th className={styles.headerCell}>Aisle</th>
                <th className={styles.headerCell}>Case Totals</th>
                <th className={styles.headerCell}>Combined Totals</th>
                <th className={styles.headerCell}>Total Hours</th>
                <th className={styles.headerCell}>Assignment</th>
              </tr>
            </thead>
            <tbody>
            {AISLE_LAYOUT.map((group) => {
              const groupTotals = getGroupTotals(group.aisles);
              const groupKey = group.aisles[0];
              const team = getTeamForGroup(group);
              const saved = groupAssignments[groupKey] || '';
              const options = saved && !team.includes(saved) ? [saved, ...team] : team;

              return group.aisles.map((aisle, idx) => (
                <tr key={aisle} className={`${styles.tableRow} ${idx === 0 ? styles.groupStartRow : ''}`}>
                  <td className={styles.aisleCell}>{aisle}</td>
                  <td className={styles.caseTotalsCell}>
                    <input
                      type="number"
                      value={aisleData.find(a => a.aisle === aisle)?.caseTotal || ''}
                      onChange={(e) => handleCaseChange(aisle, e.target.value)}
                      className={styles.caseInput}
                    />
                  </td>

                  {idx === 0 && (
                    <>
                      <td rowSpan={group.aisles.length} className={`${styles.outputCell} ${styles.combinedTotalsCell}`}>
                        {formatNumber(groupTotals.combinedTotal, 0)}
                      </td>
                      <td rowSpan={group.aisles.length} className={`${styles.outputCell} ${styles.totalHoursCell}`}>
                        {formatNumber(groupTotals.totalHours, 2)}
                      </td>
                      <td rowSpan={group.aisles.length} className={styles.assignmentCell}>
                        <select
                          value={saved}
                          onChange={(e) => handleGroupAssignmentChange(groupKey, e.target.value)}
                          className={styles.assignmentSelect}
                        >
                          <option value="">-- Select --</option>
                          {options.map(name => (
                            <option key={name} value={name}>{name}</option>
                          ))}
                        </select>
                      </td>
                    </>
                  )}
                </tr>
              ));
            })}

            <tr className={styles.totalsRow}>
              <td className={styles.totalsLabel}>Totals</td>
              <td className={styles.caseTotalsCell}>{formatNumber(finalTotals.cases, 0)}</td>
              <td className={styles.combinedTotalsCell}>{formatNumber(finalTotals.cases, 0)}</td>
              <td className={styles.totalHoursCell}>{formatNumber(finalTotals.hours, 2)}</td>
              <td className={styles.assignmentCell}></td>
            </tr>
          </tbody>
        </table>
        </div>
        <div className={styles.actionsRow}>
          <button className="saveButton" onClick={handleSaveHeatMap}>Save Heat Map</button>
        </div>
      </section>

      <button className={`${styles.fabSaveButton} saveButton`} onClick={handleSaveHeatMap}>
        Save Heat Map
      </button>
    </div>
  );
}

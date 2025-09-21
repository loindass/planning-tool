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
  { aisles: ['A26', 'A27', 'A28', 'A29', 'A30'] },          // Liquids block
  { aisles: ['GR', 'H19', 'Unknown'] },                     // treat as Foods
];

const getDepartmentForAisle = (aisle) =>
  (['A26', 'A27', 'A28', 'A29', 'A30'].includes(aisle) ? 'Liquids' : 'Foods');

const uniq = (arr) => Array.from(new Set(arr));

export default function GroceryHeatMapPage() {
  const router = useRouter();
  const qDate = parseISODate(router.query.date);

  const [date, setDate] = useState(qDate || isoToday());
  const [loading, setLoading] = useState(false);

  const [aisleData, setAisleData] = useState([]);                 // [{ aisle, caseTotal }]
  const [groupAssignments, setGroupAssignments] = useState({});   // { groupKey: name }
  const [cphData, setCphData] = useState({});                     // from shift-data.cph

  const [foodsTeam, setFoodsTeam] = useState([]);
  const [liquidsTeam, setLiquidsTeam] = useState([]);

  /* keep ?date= shareable */
  useEffect(() => {
    if (!router.isReady) return;
    router.replace({ pathname: router.pathname, query: { date } }, undefined, { shallow: true });
  }, [date, router]);

  /* load heat-map + assignments + cph (+ silent roster fallback) */
  useEffect(() => {
    (async () => {
      try {
        setLoading(true);

        // 1) Heat map
        const hm = await axios.get('/api/heat-map', { params: { date } });
        const heatDoc = Array.isArray(hm.data) ? hm.data[0] : hm.data;

        // 2) Daily Assignments (any of the shapes you use)
        const asg = await axios.get('/api/shift-assignments', { params: { date } });
        const assignDoc = Array.isArray(asg.data) ? asg.data[0] : asg.data;

        // 3) Shift-data for CPH
        const sd = await axios.get('/api/shift-data', { params: { date } });
        const shiftDoc = sd.data ?? null;
        setCphData(shiftDoc?.cph || {});

        // 4) Roster fallback (names only) — silent
        let rosterNames = [];
        try {
          const rosterRes = await axios.get('/api/roster', { params: { date } });
          const rosterDoc = Array.isArray(rosterRes.data) ? rosterRes.data[0] : rosterRes.data;
          const rows = Array.isArray(rosterDoc?.rows) ? rosterDoc.rows
                     : Array.isArray(rosterDoc?.roster) ? rosterDoc.roster
                     : [];
          rosterNames = uniq(
            rows
              .map(r => (r?.name || '').trim())
              .filter(Boolean)
          ).sort((a, b) => a.localeCompare(b));
        } catch {
          // ok if roster not found
        }

        // ---------- Normalize Daily Assignments ----------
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

        // Fallbacks: if none explicitly assigned to area, fall back to all assignment names, then roster
        setFoodsTeam(foodsAssigned.length ? foodsAssigned : (allAssignmentNames.length ? allAssignmentNames : rosterNames));
        setLiquidsTeam(liquidsAssigned.length ? liquidsAssigned : (allAssignmentNames.length ? allAssignmentNames : rosterNames));

        // apply saved heat map or defaults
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
        setAisleData([]); setGroupAssignments({});
        setFoodsTeam([]); setLiquidsTeam([]);
      } finally {
        setLoading(false);
      }
    })();
  }, [date]);

  /* helper: pick which team list the group should use */
  const getTeamForGroup = (group) => {
    const dept = getDepartmentForAisle(group.aisles[0]);
    return dept === 'Liquids' ? liquidsTeam : foodsTeam;
  };

  /* handlers */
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

  /* totals */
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

  return (
    <div className={styles.container}>
      <Tabs onSaveHeatMap={handleSaveHeatMap} />

      {/* Date toolbar */}
      <div style={{ display: 'flex', gap: 8, alignItems: 'center', margin: '12px 0' }}>
        <button onClick={() => setDate(addDays(date, -1))}>◀</button>
        <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        <button onClick={() => setDate(addDays(date, 1))}>▶</button>
        {loading && <span>Loading…</span>}
      </div>

      <h1 className={styles.title}>Grocery Heat Map</h1>

      <div className={styles.tableWrapper}>
        <table className={styles.heatMapTable}>
          <thead>
            <tr>
              <th>Aisle</th>
              <th>Case Totals</th>
              <th>Combined Totals</th>
              <th>Total Hours</th>
              <th>Assignment</th>
            </tr>
          </thead>
          <tbody>
            {AISLE_LAYOUT.map((group) => {
              const groupTotals = getGroupTotals(group.aisles);
              const groupKey = group.aisles[0];
              const team = getTeamForGroup(group);
              const saved = groupAssignments[groupKey] || '';

              // If a saved value exists but isn't in today's filtered team, keep it visible
              const options = saved && !team.includes(saved) ? [saved, ...team] : team;

              return group.aisles.map((aisle, idx) => (
                <tr key={aisle} className={`${styles.tableRow} ${idx === 0 ? styles.groupStartRow : ''}`}>
                  <td className={styles.aisleCell}>{aisle}</td>
                  <td className={styles.caseTotalsCell}>
                    <input
                      type="number"
                      value={aisleData.find(a => a.aisle === aisle)?.caseTotal || ''}
                      onChange={(e) => handleCaseChange(aisle, e.target.value)}
                    />
                  </td>

                  {idx === 0 && (
                    <>
                      <td rowSpan={group.aisles.length} className={`${styles.outputCell} ${styles.combinedTotalsCell}`}>
                        {groupTotals.combinedTotal}
                      </td>
                      <td rowSpan={group.aisles.length} className={`${styles.outputCell} ${styles.totalHoursCell}`}>
                        {groupTotals.totalHours.toFixed(2)}
                      </td>
                      <td rowSpan={group.aisles.length} className={styles.assignmentCell}>
                        <select
                          value={saved}
                          onChange={(e) => handleGroupAssignmentChange(groupKey, e.target.value)}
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
              <td>Totals</td>
              <td className={styles.caseTotalsCell}>{finalTotals.cases}</td>
              <td className={styles.combinedTotalsCell}>{finalTotals.cases}</td>
              <td className={styles.totalHoursCell}>{finalTotals.hours.toFixed(2)}</td>
              <td className={styles.assignmentCell}></td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}

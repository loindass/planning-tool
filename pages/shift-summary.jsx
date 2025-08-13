// pages/shift-summary.jsx
import React, { useState, useEffect, useMemo } from 'react';
import Tabs from '../components/Tabs';
import axios from 'axios';
import styles from './ShiftSummary.module.css';
import { toast } from 'react-toastify';

const departmentsList = [
  'Foods',
  'Liquids',
  'Candy',
  'Wine',
  'Dairy',
  '97 Wall',
  'Frozen',
  'Infants',
  'Paper',
  'Chem',
  'OTC',
  'HBA',
  'Beauty',
  'Stationary',
  'Crafts',
  'Celebration',
  'Home Decor',
  'Bath & Shower',
  'Bedding',
  'Closet Organization',
  'Auto',
  'Hardware',
  'Motor Oil',
  'Paint',
  'Sporting',
  'Kitchen & Dining',
  'Furniture & Luggage',
  'Seasonal',
  'Apparel',
];

const fmt = (v, d = 2) => (typeof v === 'number' && !Number.isNaN(v) ? v.toFixed(d) : '0.00');

export default function ShiftSummary() {
  const [shiftDataTotals, setShiftDataTotals] = useState({
    totalAssociateHours: 0,
    totalWorkLoadHours: 0,
    gap: 0,
  });

  const [workloadHoursByDep, setWorkloadHoursByDep] = useState({}); // dep -> hours
  const [freightTotal, setFreightTotal] = useState(0); // from Freight Card
  const [selectedDepartmentsNotWorked, setSelectedDepartmentsNotWorked] = useState([]);
  const [notWorked, setNotWorked] = useState('');
  const [notes, setNotes] = useState({
    wins: '',
    opportunities: '',
    barriers: '',
    otherNotes: '',
  });
  const [roster, setRoster] = useState([]);

  /* ---------------- Load everything from app-data ---------------- */
  useEffect(() => {
    async function fetchData() {
      try {
        const response = await axios.get('/api/app-data');
        const fetchedShiftData = response.data.shiftData || {};
        const fetchedShiftSummaryData = response.data.shiftSummary || {};
        const fetchedRoster = response.data.roster || [];

        // Totals
        setShiftDataTotals({
          totalAssociateHours: fetchedShiftData.totalAssociateHours || 0,
          totalWorkLoadHours: fetchedShiftData.totalWorkLoadHours || 0,
          gap: fetchedShiftData.associateHoursToWorkLoad || 0,
        });

        // Workload hours by department
        const wl = fetchedShiftData.workloadData || {};
        const hoursMap = {};
        departmentsList.forEach(dep => {
          hoursMap[dep] = parseFloat(wl?.[dep]?.hours) || 0;
        });
        setWorkloadHoursByDep(hoursMap);

        // Freight total from freight card
        const fr = fetchedShiftData.freight || {};
        const freightSum =
          (parseFloat(fr.fdd) || 0) +
          (parseFloat(fr.hdvc1) || 0) +
          (parseFloat(fr.hdvc2) || 0) +
          (parseFloat(fr.rdc1) || 0) +
          (parseFloat(fr.rdc2) || 0);
        setFreightTotal(freightSum);

        // Notes
        setNotes(
          fetchedShiftSummaryData.notes || {
            wins: '',
            opportunities: '',
            barriers: '',
            otherNotes: '',
          }
        );

        // Previously selected depts
        setSelectedDepartmentsNotWorked(
          fetchedShiftSummaryData.selectedDepartmentsNotWorked || []
        );

        // Roster for call out %
        setRoster(fetchedRoster);
      } catch (err) {
        console.error('Failed to fetch shift summary data:', err);
        toast.error('Could not load initial data.');
      }
    }
    fetchData();
  }, []);

  /* ---------------- Derived: Call Out % and names ---------------- */
  const { callOutPercent, callOutNames, totalAssociates } = useMemo(() => {
    const active = (roster || []).filter(a => (a?.name || '').trim() !== '');
    const total = active.length;
    const outs = active.filter(a => a.callOut);
    const percent =
      total > 0 ? (((total - outs.length) / total) * 100).toFixed(2) : '0.00';
    const names = outs.map(a => a.name).filter(Boolean);
    return {
      callOutPercent: percent,
      callOutNames: names,
      totalAssociates: total,
    };
  }, [roster]);

  /* ---------------- NEW: Total hours for selected Not Worked ---------------- */
  const selectedNotWorkedHours = useMemo(() => {
    return (selectedDepartmentsNotWorked || []).reduce(
      (sum, dep) => sum + (parseFloat(workloadHoursByDep?.[dep]) || 0),
      0
    );
  }, [selectedDepartmentsNotWorked, workloadHoursByDep]);

  /* ---------------- Handlers ---------------- */
  const addDepartmentNotWorked = () => {
    if (notWorked && !selectedDepartmentsNotWorked.includes(notWorked)) {
      setSelectedDepartmentsNotWorked(prev => [...prev, notWorked]);
      setNotWorked('');
    }
  };
  const removeDepartmentNotWorked = (dep) => {
    setSelectedDepartmentsNotWorked(prev => prev.filter(d => d !== dep));
  };
  const handleNoteChange = (field, value) => {
    setNotes(prev => ({ ...prev, [field]: value }));
  };

  const handleSaveShiftSummary = async () => {
    try {
      const dataToSave = {
        metrics: {
          callOutPercent: callOutPercent,
          totalVolume: freightTotal,
          // we persist auto values only; PVA / U‑Learns removed
        },
        notes,
        selectedDepartmentsNotWorked,
      };
      const response = await axios.post('/api/app-data', {
        type: 'shiftSummary',
        data: dataToSave,
      });
      if (response.status === 200) {
        toast.success('Shift Summary saved successfully!');
      } else {
        toast.error('Failed to save Shift Summary.');
      }
    } catch (error) {
      console.error('Error saving Shift Summary:', error);
      toast.error('An error occurred while saving Shift Summary.');
    }
  };

  /* ---------------- Email builder (includes total selected hours) ---------------- */
  const sendEmail = () => {
    const sep = '----------------------------------------\n';
    const line = (k, v) => `${k}: ${v}\n`;

    let body = '';
    body += 'SHIFT SUMMARY\n';
    body += sep;

    body += 'Hours\n';
    body += line('Total Associate Hours', fmt(shiftDataTotals.totalAssociateHours));
    body += line('Total Workload Hours', fmt(shiftDataTotals.totalWorkLoadHours));
    body += line('Associate Hours to Workload', fmt(shiftDataTotals.gap));
    body += '\n';

    body += 'Departments Not Worked:\n';
    if (selectedDepartmentsNotWorked.length) {
      selectedDepartmentsNotWorked.forEach(dep => {
        const hrs = workloadHoursByDep?.[dep] ?? 0;
        body += ` - ${dep} (${fmt(hrs, 2)} hrs)\n`;
      });
      body += line('Total Hours (Selected)', fmt(selectedNotWorkedHours, 2));
    } else {
      body += ' - None\n';
    }
    body += '\n';

    body += 'Metrics:\n';
    body += line('Call Out %', callOutPercent);
    body += line('Total Volume (Freight)', fmt(freightTotal, 0));
    if (callOutNames.length) {
      body += 'Call Outs:\n';
      callOutNames.forEach(n => (body += ` - ${n}\n`));
    }
    body += '\n';

    body += 'Shift Notes\n';
    body += line('Wins', (notes.wins || '').replace(/\n/g, ' | '));
    body += line('Opportunities', (notes.opportunities || '').replace(/\n/g, ' | '));
    body += line('Barriers', (notes.barriers || '').replace(/\n/g, ' | '));
    body += line('Notes', (notes.otherNotes || '').replace(/\n/g, ' | '));

    const mailto = `mailto:?subject=${encodeURIComponent('Shift Summary')}&body=${encodeURIComponent(body)}`;
    window.location.href = mailto;
  };

  /* ---------------- Render ---------------- */
  return (
    <div className={styles.shiftSummaryContainer}>
      <Tabs onSaveShiftSummary={handleSaveShiftSummary} />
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
              {departmentsList.map(dep => {
                const hrs = workloadHoursByDep?.[dep] ?? 0;
                return (
                  <option key={dep} value={dep}>
                    {dep} {hrs ? `(${fmt(hrs, 2)} hrs)` : ''}
                  </option>
                );
              })}
            </select>

            <button onClick={addDepartmentNotWorked} className={styles.addDepartmentButton}>
              Add Department
            </button>

            {/* Selected list with hours */}
            <div className={styles.departmentsListContainer}>
              {selectedDepartmentsNotWorked.length === 0 ? (
                <p>No departments selected.</p>
              ) : (
                selectedDepartmentsNotWorked.map((dep, index) => {
                  const hrs = workloadHoursByDep?.[dep] ?? 0;
                  return (
                    <div key={`${dep}-${index}`} className={styles.departmentItem}>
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

            {/* NEW: Total hours box for selected depts */}
            <div className={styles.infoBox} style={{ marginTop: 8 }}>
              <label className={styles.sectionTitle}>Total Hours Not Worked</label>
              <div className={styles.valueDisplay}>{fmt(selectedNotWorkedHours, 2)}</div>
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN */}
        <div className={styles.columnRight}>
          {/* Metrics (auto only) */}
          <div className={styles.infoBox}>
            <div className={styles.metricsGrid}>
              <div>
                <label className={styles.sectionTitle}>Call Out %</label>
                <div className={styles.valueDisplay}>{callOutPercent}%</div>
                {totalAssociates > 0 && (
                  <div className={styles.helperText}>
                    ({totalAssociates - callOutNames.length}/{totalAssociates})
                  </div>
                )}
                {callOutNames.length > 0 && (
                  <div className={styles.helperList}>
                    <strong>Call Outs:</strong>
                    <ul style={{ marginTop: 4, paddingLeft: 18 }}>
                      {callOutNames.map((n, i) => <li key={i}>{n}</li>)}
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

          {/* Notes */}
          <div className={styles.infoBox}>
            <label className={styles.sectionTitle}>Shift Notes</label>
            <div className={styles.notesContentBox}>
              <div>
                <label className={styles.noteLabel}>Wins:</label>
                <textarea
                  className={styles.textareaField}
                  rows={2}
                  value={notes.wins}
                  onChange={e => handleNoteChange('wins', e.target.value)}
                />
              </div>
              <div>
                <label className={styles.noteLabel}>Opportunities:</label>
                <textarea
                  className={styles.textareaField}
                  rows={2}
                  value={notes.opportunities}
                  onChange={e => handleNoteChange('opportunities', e.target.value)}
                />
              </div>
              <div>
                <label className={styles.noteLabel}>Barriers:</label>
                <textarea
                  className={styles.textareaField}
                  rows={2}
                  value={notes.barriers}
                  onChange={e => handleNoteChange('barriers', e.target.value)}
                />
              </div>
              <div>
                <label className={styles.noteLabel}>Notes:</label>
                <textarea
                  className={styles.textareaField}
                  rows={4}
                  value={notes.otherNotes}
                  onChange={e => handleNoteChange('otherNotes', e.target.value)}
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Email (kept; no recipient input shown) */}
      <div className={styles.buttonContainer}>
        <button onClick={sendEmail} className={styles.emailButton}>Email Shift Summary</button>
      </div>
    </div>
  );
}

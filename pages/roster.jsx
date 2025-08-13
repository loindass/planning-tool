// pages/roster.jsx
import React, { useState, useEffect } from 'react';
import Tabs from '../components/Tabs';
import styles from './Roster.module.css';
import axios from 'axios';
import { toast } from 'react-toastify';

const BASE_HOURS_PER_ASSOCIATE = 6;

/* ---------- Helpers ---------- */
const sortRosterByName = (list) => {
  const withIndex = list.map((item, idx) => ({ item, idx }));
  withIndex.sort((a, b) => {
    const an = (a.item.name || '').trim().toLowerCase();
    const bn = (b.item.name || '').trim().toLowerCase();
    const aEmpty = an === '';
    const bEmpty = bn === '';
    if (aEmpty && bEmpty) return a.idx - b.idx;
    if (aEmpty) return 1;
    if (bEmpty) return -1;
    if (an < bn) return -1;
    if (an > bn) return 1;
    return a.idx - b.idx;
  });
  return withIndex.map(x => x.item);
};

const calculateHours = (assoc) => {
  let hoursFromCheckboxes = 0;
  if (assoc.earlyIn8)   hoursFromCheckboxes += 2;
  if (assoc.earlyIn830) hoursFromCheckboxes += 1.5;
  if (assoc.earlyIn9)   hoursFromCheckboxes += 1;
  if (assoc.lc1) hoursFromCheckboxes += -3.3;
  if (assoc.lc2) hoursFromCheckboxes += -1.5;
  if (assoc.lc3) hoursFromCheckboxes += -0.9;
  if (assoc.lc4) hoursFromCheckboxes += -0.3;
  if (assoc.nonStockFull) hoursFromCheckboxes += -6;
  if (assoc.nonStockHalf) hoursFromCheckboxes += -3;
  let finalHoursCalculated = BASE_HOURS_PER_ASSOCIATE + hoursFromCheckboxes;
  if (assoc.callOut) finalHoursCalculated = 0;
  return Math.max(0, parseFloat(finalHoursCalculated.toFixed(2)));
};

export default function RosterPage() {
  const [roster, setRoster] = useState([]);

  useEffect(() => {
    async function fetchInitialRoster() {
      try {
        const response = await axios.get('/api/app-data');
        const fetchedRosterData = response.data.roster || [];
        setRoster(fetchedRosterData); // No sort here
      } catch (error) {
        console.error('RosterPage: Failed to fetch initial roster data:', error);
        toast.error('Could not load saved roster.');
        setRoster([]);
      }
    }
    fetchInitialRoster();
  }, []);

  const handleNameChange = (idx, value) => {
    const copy = [...roster];
    copy[idx].name = value;
    setRoster(copy); // No sort here
  };

  const handleCheckboxChange = (idx, field, checked) => {
    const copy = [...roster];
    if (field === 'nonStockFull' && checked) {
      copy[idx].nonStockFull = true;
      copy[idx].nonStockHalf = false;
    } else if (field === 'nonStockHalf' && checked) {
      copy[idx].nonStockHalf = true;
      copy[idx].nonStockFull = false;
    } else {
      copy[idx][field] = checked;
    }
    setRoster(copy);
  };

  const addAssociate = () => {
    setRoster(prev => [
      ...prev,
      {
        name: '',
        earlyIn8: false, earlyIn830: false, earlyIn9: false,
        callOut: false,
        nonStockFull: false, nonStockHalf: false,
        lc1: false, lc2: false, lc3: false, lc4: false,
      },
    ]); // No sort here
  };

  const removeAssociate = (idx) => {
    setRoster(roster.filter((_, i) => i !== idx));
  };

  const activeAssociates = roster.filter(assoc => assoc.name.trim() !== '');
  const callOutCount = activeAssociates.filter(a => a.callOut).length;
  const totalCount = Math.max(0, activeAssociates.length - callOutCount);
  const hoursWorkedByAssociatesSummary = totalCount * BASE_HOURS_PER_ASSOCIATE;
  const associateExtraHoursSummary = activeAssociates.reduce((sum, assoc) => {
    const deviation = calculateHours(assoc) - BASE_HOURS_PER_ASSOCIATE;
    return sum + deviation;
  }, 0);
  const finalTotalHoursSummary = activeAssociates.reduce(
    (sum, assoc) => sum + calculateHours(assoc),
    0
  );

  const handleSaveRoster = async () => {
    try {
      const rosterToSave = sortRosterByName(
        roster.filter(assoc => assoc.name.trim() !== '')
      );
      const response = await axios.post('/api/app-data', {
        type: 'roster',
        data: {
          roster: rosterToSave,
          finalTotalHoursSummary: finalTotalHoursSummary,
        },
      });
      if (response.status === 200) {
        toast.success('Roster data saved successfully!');
        setRoster(rosterToSave); // Sorted only after save
      } else {
        toast.error('Failed to save roster data.');
      }
    } catch (error) {
      console.error('Error saving roster data:', error);
      toast.error('An error occurred while saving roster data.');
    }
  };

  return (
    <div className={styles.rosterContainer}>
      <Tabs onSaveRoster={handleSaveRoster} />
      <h2 className={styles.pageHeading}>Daily Roster</h2>

      <div className={styles.mainLayoutGrid}>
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
                    <input type="checkbox" checked={!!assoc.earlyIn8}
                      onChange={(e) => handleCheckboxChange(idx, 'earlyIn8', e.target.checked)} />
                  </td>
                  <td className={styles.tableCell}>
                    <input type="checkbox" checked={!!assoc.earlyIn830}
                      onChange={(e) => handleCheckboxChange(idx, 'earlyIn830', e.target.checked)} />
                  </td>
                  <td className={styles.tableCell}>
                    <input type="checkbox" checked={!!assoc.earlyIn9}
                      onChange={(e) => handleCheckboxChange(idx, 'earlyIn9', e.target.checked)} />
                  </td>
                  <td className={`${styles.tableCell}`}>
                    <div className={styles.calloutSplitCell}>
                      <div className={styles.calloutHalf}>
                        <label className={styles.calloutLabel}>Call Out</label>
                        <input type="checkbox" checked={!!assoc.callOut}
                          onChange={(e) => handleCheckboxChange(idx, 'callOut', e.target.checked)} />
                      </div>
                      <div className={styles.calloutHalf}>
                        <label className={styles.calloutLabel}>Non-Stocking</label>
                        <div className={styles.nonStockStack}>
                          <label className={styles.nsOption}>
                            <span>Full</span>
                            <input type="checkbox" checked={!!assoc.nonStockFull}
                              onChange={(e) => handleCheckboxChange(idx, 'nonStockFull', e.target.checked)} />
                          </label>
                          <label className={styles.nsOption}>
                            <span>Half</span>
                            <input type="checkbox" checked={!!assoc.nonStockHalf}
                              onChange={(e) => handleCheckboxChange(idx, 'nonStockHalf', e.target.checked)} />
                          </label>
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className={styles.tableCell}>
                    <input type="checkbox" checked={!!assoc.lc1}
                      onChange={(e) => handleCheckboxChange(idx, 'lc1', e.target.checked)} />
                  </td>
                  <td className={styles.tableCell}>
                    <input type="checkbox" checked={!!assoc.lc2}
                      onChange={(e) => handleCheckboxChange(idx, 'lc2', e.target.checked)} />
                  </td>
                  <td className={styles.tableCell}>
                    <input type="checkbox" checked={!!assoc.lc3}
                      onChange={(e) => handleCheckboxChange(idx, 'lc3', e.target.checked)} />
                  </td>
                  <td className={styles.tableCell}>
                    <input type="checkbox" checked={!!assoc.lc4}
                      onChange={(e) => handleCheckboxChange(idx, 'lc4', e.target.checked)} />
                  </td>
                  <td className={`${styles.tableCell} ${styles.outputHours}`}>
                    {calculateHours(assoc).toFixed(2)}
                  </td>
                  <td className={styles.tableCell}>
                    <button onClick={() => removeAssociate(idx)} className={styles.removeAssociateButton}>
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
      <div className={styles.totalCountFooter}>
        Total Associates: {totalCount}
      </div>
    </div>
  );
}

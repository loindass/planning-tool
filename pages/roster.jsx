// pages/roster.jsx
import React, { useState, useEffect } from 'react';
import Tabs from '../components/Tabs';
import styles from './Roster.module.css';
import axios from 'axios';
import { toast } from 'react-toastify'; // NEW: Import toast notifications

const BASE_HOURS_PER_ASSOCIATE = 6;

// Helper to calculate hours (outside component)
const calculateHours = (assoc) => {
    let hoursFromCheckboxes = 0;
    if (assoc.earlyIn8) hoursFromCheckboxes += 2;
    if (assoc.earlyIn830) hoursFromCheckboxes += 1.5;
    if (assoc.earlyIn9) hoursFromCheckboxes += 1;
    if (assoc.lc1) hoursFromCheckboxes += -3.3;
    if (assoc.lc2) hoursFromCheckboxes += -1.5;
    if (assoc.lc3) hoursFromCheckboxes += -0.9;
    if (assoc.lc4) hoursFromCheckboxes += -0.3;

    let finalHoursCalculated = BASE_HOURS_PER_ASSOCIATE + hoursFromCheckboxes;
    if (assoc.callOut) {
      finalHoursCalculated = 0;
    }
    return Math.max(0, parseFloat(finalHoursCalculated.toFixed(2)));
};


export default function RosterPage() {
  const [roster, setRoster] = useState([]);

  // --- FETCHING INITIAL DATA (Simplified) ---
  useEffect(() => {
    async function fetchInitialRoster() {
      try {
        const response = await axios.get('/api/app-data');
        // Use fetched data or default to an empty array if nothing is there.
        const fetchedRosterData = response.data.roster || [];
        setRoster(fetchedRosterData);
      } catch (error) {
        console.error('RosterPage: Failed to fetch initial roster data:', error);
        toast.error("Could not load saved roster.");
        setRoster([]); // Fallback to an empty roster on error
      }
    }
    fetchInitialRoster();
  }, []);

  // --- HANDLERS ---
  const handleNameChange = (idx, value) => {
    const copy = [...roster];
    copy[idx].name = value;
    setRoster(copy);
  };

  const handleCheckboxChange = (idx, field, checked) => {
    const copy = [...roster];
    copy[idx][field] = checked;
    setRoster(copy);
  };

  const addAssociate = () => {
    setRoster(prev => [
        ...prev,
        { name: '', earlyIn8: false, earlyIn830: false, earlyIn9: false,
          callOut: false, lc1: false, lc2: false, lc3: false, lc4: false },
    ]);
  };

  const removeAssociate = (idx) => {
    setRoster(roster.filter((_, i) => i !== idx));
  };

  // --- Totals for Summary Box (Calculated directly in the render phase) ---
  const activeAssociates = roster.filter(assoc => assoc.name.trim() !== '');
  const totalCount = activeAssociates.length;

  // FIX: This now calculates as (total associates) * 6
  const hoursWorkedByAssociatesSummary = totalCount * BASE_HOURS_PER_ASSOCIATE;

  // This calculation remains the same, but now calculates hours on the fly
  const associateExtraHoursSummary = activeAssociates.reduce((sum, assoc) => {
    const deviation = calculateHours(assoc) - BASE_HOURS_PER_ASSOCIATE;
    return sum + deviation;
  }, 0);

  // SIMPLIFIED: The final total is simply the sum of all individually calculated hours.
  const finalTotalHoursSummary = activeAssociates.reduce((sum, assoc) => sum + calculateHours(assoc), 0);

  // --- SAVE FUNCTION (Updated with Toast Notifications) ---
  const handleSaveRoster = async () => {
    try {
      // Filter out completely empty rows before saving
      const rosterToSave = roster.filter(assoc => assoc.name.trim() !== '');

      const response = await axios.post('/api/app-data', {
        type: 'roster',
        data: {
            roster: rosterToSave,
            finalTotalHoursSummary: finalTotalHoursSummary
        }
      });

      if (response.status === 200) {
        toast.success('Roster data saved successfully!');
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
      {/* MODIFIED: Use the correct props for our flexible Tabs component */}
      <Tabs onSaveRoster={handleSaveRoster} />

      <h2 className={styles.pageHeading}>Daily Roster</h2>

      <div className={styles.mainLayoutGrid}>
        <div className={styles.rosterTableWrapper}>
          <table className={styles.rosterTable}>
            <thead>
              {/* Table headers remain the same */}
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
                    <input type="text" value={assoc.name} onChange={(e) => handleNameChange(idx, e.target.value)} />
                  </td>
                  <td className={styles.tableCell}>
                    <input type="checkbox" checked={assoc.earlyIn8} onChange={(e) => handleCheckboxChange(idx, 'earlyIn8', e.target.checked)} />
                  </td>
                  <td className={styles.tableCell}>
                    <input type="checkbox" checked={assoc.earlyIn830} onChange={(e) => handleCheckboxChange(idx, 'earlyIn830', e.target.checked)} />
                  </td>
                  <td className={styles.tableCell}>
                    <input type="checkbox" checked={assoc.earlyIn9} onChange={(e) => handleCheckboxChange(idx, 'earlyIn9', e.target.checked)} />
                  </td>
                  <td className={styles.tableCell}>
                    <input type="checkbox" checked={assoc.callOut} onChange={(e) => handleCheckboxChange(idx, 'callOut', e.target.checked)} />
                  </td>
                  <td className={styles.tableCell}>
                    <input type="checkbox" checked={assoc.lc1} onChange={(e) => handleCheckboxChange(idx, 'lc1', e.target.checked)} />
                  </td>
                  <td className={styles.tableCell}>
                    <input type="checkbox" checked={assoc.lc2} onChange={(e) => handleCheckboxChange(idx, 'lc2', e.target.checked)} />
                  </td>
                  <td className={styles.tableCell}>
                    <input type="checkbox" checked={assoc.lc3} onChange={(e) => handleCheckboxChange(idx, 'lc3', e.target.checked)} />
                  </td>
                  <td className={styles.tableCell}>
                    <input type="checkbox" checked={assoc.lc4} onChange={(e) => handleCheckboxChange(idx, 'lc4', e.target.checked)} />
                  </td>
                  <td className={`${styles.tableCell} ${styles.outputHours}`}>
                    {/* MODIFIED: Hours are now calculated on the fly during render */}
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
            <span className={styles.summaryValueHoursWorkedByAssociate}>{hoursWorkedByAssociatesSummary.toFixed(2)}</span>
          </div>
          <div className={styles.summaryItem}>
            <span>Associate Extra Hours:</span>
            <span className={styles.summaryValueExtraHours}>{associateExtraHoursSummary.toFixed(2)}</span>
          </div>
          <div className={styles.summaryItem}>
            <span>Final Total Hours:</span>
            <span className={styles.summaryValueFinalTotalHours}>{finalTotalHoursSummary.toFixed(2)}</span>
          </div>
        </div>
      </div>

      <div className={styles.totalCountFooter}>
        Total Associates with Name: {totalCount}
      </div>
    </div>
  );
}
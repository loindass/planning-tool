// pages/shift-summary.jsx
import React, { useState, useEffect, useRef } from 'react';
import Tabs from '../components/Tabs';
import axios from 'axios';
import styles from './ShiftSummary.module.css';
import { toast } from 'react-toastify';

const departmentsList = [
  'Foods', 'Liquids', 'Frozen', 'Dairy', '97 Wall', 'Infants', 'Pets', 'Chem',
  'Paper', 'Toys', 'Auto', 'Hardware', 'Sporting', 'Auto/Hardware', 'Lawn and Garden',
  'Seasonal', 'HBA', 'Cosmetics', 'OTC', 'Apparel', 'Housewares', 'Middle', 'Clean Up',
  'Seasonal Candy', 'Candy Aisle', 'Backroom'
];
const RECIPIENT_EMAILS = process.env.NEXT_PUBLIC_SHIFT_SUMMARY_RECIPIENTS || 'default@example.com';

const formatValue = (value) => (typeof value === 'number' ? value.toFixed(2) : '0.00');

export default function ShiftSummary() {
  const [shiftData, setShiftData] = useState({
    totalAssociateHours: 0,
    totalWorkLoadHours: 0,
    gap: 0,
    metrics: { hoursPVA: '', callOutPercent: '', totalVolume: '', ulearnsCompleted: '' },
    notes: { wins: '', opportunities: '', barriers: '', otherNotes: '' }
  });
  const [notWorked, setNotWorked] = useState('');
  const [selectedDepartmentsNotWorked, setSelectedDepartmentsNotWorked] = useState([]);

  useEffect(() => {
    async function fetchData() {
      try {
        const response = await axios.get('/api/app-data');
        const fetchedShiftData = response.data.shiftData || {};
        const fetchedShiftSummaryData = response.data.shiftSummary || {};

        setShiftData({
          totalAssociateHours: fetchedShiftData.totalAssociateHours || 0,
          totalWorkLoadHours: fetchedShiftData.totalWorkLoadHours || 0,
          gap: fetchedShiftData.associateHoursToWorkLoad || 0,
          metrics: fetchedShiftSummaryData.metrics || { hoursPVA: '', callOutPercent: '', totalVolume: '', ulearnsCompleted: '' },
          notes: fetchedShiftSummaryData.notes || { wins: '', opportunities: '', barriers: '', otherNotes: '' }
        });
        setSelectedDepartmentsNotWorked(fetchedShiftSummaryData.selectedDepartmentsNotWorked || []);
      } catch (err) {
        console.error('Failed to fetch shift summary data:', err);
        toast.error("Could not load initial data.");
      }
    }
    fetchData();
  }, []);

  const handleMetricChange = (field, value) => {
    setShiftData(prev => ({ ...prev, metrics: { ...prev.metrics, [field]: value } }));
  };

  const handleNoteChange = (field, value) => {
    setShiftData(prev => ({ ...prev, notes: { ...prev.notes, [field]: value } }));
  };

  const addDepartmentNotWorked = () => {
    if (notWorked && !selectedDepartmentsNotWorked.includes(notWorked)) {
      setSelectedDepartmentsNotWorked(prev => [...prev, notWorked]);
      setNotWorked('');
    }
  };

  const removeDepartmentNotWorked = (depToRemove) => {
    setSelectedDepartmentsNotWorked(prev => prev.filter(d => d !== depToRemove));
  };

  // --- NEW: The entire sendEmail function is updated to match your draft ---
  const sendEmail = () => {
    const totalWidth = 45;
    const separator = '-'.repeat(totalWidth) + '\n';
    
    // Helper for two clean, padded columns
    const formatLine = (label, value) => {
        const labelWidth = 30;
        const valueWidth = 15;
        const paddedLabel = (label + ':').padEnd(labelWidth, ' ');
        const paddedValue = String(value).padStart(valueWidth, ' ');
        return `${paddedLabel}${paddedValue}\n`;
    };

    // Helper to format the multi-line notes sections
    const formatNotesSection = (label, notes) => {
        let output = `${label}:\n`;
        const trimmedNotes = notes.trim();
        if (!trimmedNotes) {
            output += 'N/A\n';
        } else {
            // Indent each line of the notes
            output += trimmedNotes.split('\n').map(line => `-${line}`).join('\n') + '\n';
        }
        return output + '\n';
    };

    // Build the email body
    let emailBody = ' '.repeat(Math.floor((totalWidth - "SHIFT SUMMARY".length) / 2)) + "SHIFT SUMMARY\n";
    emailBody += separator + '\n';

    emailBody += 'Hours\n---------\n';
    emailBody += formatLine('Total Associate Hours', formatValue(shiftData.totalAssociateHours));
    emailBody += formatLine('Total Workload Hours', formatValue(shiftData.totalWorkLoadHours));
    emailBody += formatLine('Associate Hours to Workload', formatValue(shiftData.gap));
    emailBody += '\n';

    emailBody += 'Departments Not Worked:\n---------------------------------\n';
    if (selectedDepartmentsNotWorked.length > 0) {
      selectedDepartmentsNotWorked.forEach(dep => { emailBody += `  - ${dep}\n`; });
    } else {
      emailBody += '  None\n';
    }
    emailBody += '\n';

    emailBody += 'Metrics:\n----------\n';
    emailBody += formatLine('Hours PVA', shiftData.metrics.hoursPVA);
    emailBody += formatLine('Call Out %', shiftData.metrics.callOutPercent);
    emailBody += formatLine('Total Volume', shiftData.metrics.totalVolume);
    emailBody += formatLine('Ulearns Completed', shiftData.metrics.ulearnsCompleted);
    emailBody += '\n';

    emailBody += 'Shift Notes:\n---------------\n';
    emailBody += formatNotesSection('Wins', shiftData.notes.wins);
    emailBody += formatNotesSection('Opportunities', shiftData.notes.opportunities);
    emailBody += formatNotesSection('Barriers', shiftData.notes.barriers);
    emailBody += formatNotesSection('Notes', shiftData.notes.otherNotes);

    const mailto = `mailto:${RECIPIENT_EMAILS}?subject=${encodeURIComponent('Shift Summary')}&body=${encodeURIComponent(emailBody)}`;
    window.location.href = mailto;
  };

  const handleSaveShiftSummary = async () => {
    try {
      const dataToSave = {
        metrics: shiftData.metrics,
        notes: shiftData.notes,
        selectedDepartmentsNotWorked: selectedDepartmentsNotWorked
      };
      const response = await axios.post('/api/app-data', {
        type: 'shiftSummary',
        data: dataToSave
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

  if (!shiftData) return <div className={styles.shiftSummaryContainer}>Loading...</div>;

  return (
    <div className={styles.shiftSummaryContainer}>
      <Tabs onSaveShiftSummary={handleSaveShiftSummary} />
      <h2 className={styles.pageTitle}>Shift Summary</h2>
      <div className={styles.mainLayoutGrid}>
        <div className={styles.columnLeft}>
          <div className={`${styles.infoBox}`}>
            <label className={styles.sectionTitle}>Total Associate Hours</label>
            <div className={styles.valueDisplay}>{shiftData.totalAssociateHours}</div>
          </div>
          <div className={`${styles.infoBox}`}>
            <label className={styles.sectionTitle}>Total Work Load Hours</label>
            <div className={styles.valueDisplay}>{formatValue(shiftData.totalWorkLoadHours)}</div>
          </div>
          <div className={`${styles.infoBox}`}>
            <label className={styles.sectionTitle}>Associate Hours to Work Load</label>
            <div className={styles.valueDisplay}>{formatValue(shiftData.gap)}</div>
          </div>
          <div>
            <label className={styles.sectionTitle}>Departments Not Worked</label>
            <select className={styles.inputField} value={notWorked} onChange={(e) => setNotWorked(e.target.value)}>
              <option value="">-- Select a Department --</option>
              {departmentsList.map(dep => <option key={dep} value={dep}>{dep}</option>)}
            </select>
            <button onClick={addDepartmentNotWorked} className={styles.addDepartmentButton}>Add Department</button>
            <div className={styles.departmentsListContainer}>
              {selectedDepartmentsNotWorked.length === 0
                ? <p>No departments selected.</p>
                : selectedDepartmentsNotWorked.map((dep, index) => (
                    <div key={index} className={styles.departmentItem}>
                      <span>{dep}</span>
                      <button onClick={() => removeDepartmentNotWorked(dep)} className={styles.removeDepartmentButton}>&times;</button>
                    </div>
                  ))}
            </div>
          </div>
        </div>
        <div className={styles.columnRight}>
          <div className={`${styles.infoBox}`}>
            <div className={styles.metricsGrid}>
              <div>
                <label className={styles.sectionTitle}>Hours PVA</label>
                <input type="text" className={styles.inputField} value={shiftData.metrics.hoursPVA} onChange={e => handleMetricChange('hoursPVA', e.target.value)} />
              </div>
              <div>
                <label className={styles.sectionTitle}>Call Out %</label>
                <input type="text" className={styles.inputField} value={shiftData.metrics.callOutPercent} onChange={e => handleMetricChange('callOutPercent', e.target.value)} />
              </div>
              <div>
                <label className={styles.sectionTitle}>Total Volume</label>
                <input type="text" className={styles.inputField} value={shiftData.metrics.totalVolume} onChange={e => handleMetricChange('totalVolume', e.target.value)} />
              </div>
              <div>
                <label className={styles.sectionTitle}>Ulearns Completed</label>
                <input type="text" className={styles.inputField} value={shiftData.metrics.ulearnsCompleted} onChange={e => handleMetricChange('ulearnsCompleted', e.target.value)} />
              </div>
            </div>
          </div>
          <div className={`${styles.infoBox}`}>
            <label className={styles.sectionTitle}>Shift Notes</label>
            <div className={styles.notesContentBox}>
              <div>
                <label className={styles.noteLabel}>Wins:</label>
                <textarea className={styles.textareaField} rows={2} value={shiftData.notes.wins} onChange={e => handleNoteChange('wins', e.target.value)} />
              </div>
              <div>
                <label className={styles.noteLabel}>Opportunities:</label>
                <textarea className={styles.textareaField} rows={2} value={shiftData.notes.opportunities} onChange={e => handleNoteChange('opportunities', e.target.value)} />
              </div>
              <div>
                <label className={styles.noteLabel}>Barriers:</label>
                <textarea className={styles.textareaField} rows={2} value={shiftData.notes.barriers} onChange={e => handleNoteChange('barriers', e.target.value)} />
              </div>
              <div>
                <label className={styles.noteLabel}>Notes:</label>
                <textarea className={styles.textareaField} rows={4} value={shiftData.notes.otherNotes} onChange={e => handleNoteChange('otherNotes', e.target.value)} />
              </div>
            </div>
          </div>
        </div>
      </div>
      <div className={styles.buttonContainer}>
        <button onClick={sendEmail} className={styles.emailButton}>Email Shift Summary</button>
      </div>
    </div>
  );
}
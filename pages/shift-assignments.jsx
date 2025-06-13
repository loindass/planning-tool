// pages/shift-assignments.jsx
import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { toast } from 'react-toastify';
import Tabs from '../components/Tabs';
import styles from './ShiftAssignments.module.css';

// --- A master config for the Area Breakdown table's structure and order ---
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
    { name: 'L&G', departments: ['Lawn and Garden'] },
    { name: 'Seasonal', departments: ['Seasonal'] },
    { name: 'Apparel', departments: ['Apparel'] },
];

// --- NEW: This is the list that will now populate your dropdowns ---
const ASSIGNABLE_AREAS = [
    ...BREAKDOWN_CONFIG.map(group => group.name), // All the groups from the breakdown
    'Clean Up', // Other assignable areas not in the breakdown
    'Backroom'
].sort(); // Sort alphabetically for easy selection


export default function ShiftAssignmentsPage() {
  const [assignments, setAssignments] = useState([]);
  const [workloadData, setWorkloadData] = useState({});
  const [areaBreakdown, setAreaBreakdown] = useState([]);

  // --- FETCH DATA & SYNC WITH ROSTER ---
  useEffect(() => {
    const fetchAndSyncData = async () => {
      try {
        const response = await axios.get('/api/app-data');
        const activeRoster = response.data.roster?.filter(a => a.name.trim() !== '') || [];
        const savedAssignments = response.data.shiftAssignments || [];
        const fetchedWorkload = response.data.shiftData?.workloadData || {};

        setWorkloadData(fetchedWorkload);

        const syncedAssignments = activeRoster.map(rosterAssociate => {
          const saved = savedAssignments.find(sa => sa.associateName === rosterAssociate.name);
          return {
            associateName: rosterAssociate.name,
            primary: saved?.primary || '',
            secondary: saved?.secondary || '',
            tertiary: saved?.tertiary || ''
          };
        });
        setAssignments(syncedAssignments);
      } catch (error) {
        console.error("Failed to fetch data for assignments:", error);
        toast.error("Could not load initial data.");
      }
    };
    fetchAndSyncData();
  }, []);

  // --- CALCULATE AREA BREAKDOWN using the config ---
  useEffect(() => {
    if (Object.keys(workloadData).length === 0) return;

    const newBreakdown = BREAKDOWN_CONFIG.map(group => {
      const totalHours = group.departments.reduce((sum, deptName) => {
        return sum + (workloadData[deptName]?.hours || 0);
      }, 0);

      return {
        area: group.name,
        hours: totalHours,
        suggestedStaffing: totalHours / 6
      };
    });

    setAreaBreakdown(newBreakdown);

  }, [workloadData]);

  // --- HANDLERS ---
  const handleAssignmentChange = (associateName, assignmentType, department) => {
    setAssignments(currentAssignments =>
      currentAssignments.map(assoc =>
        assoc.associateName === associateName
          ? { ...assoc, [assignmentType]: department }
          : assoc
      )
    );
  };

  const handleSaveAssignments = async () => {
    try {
      const response = await axios.post('/api/app-data', {
        type: 'shiftAssignments',
        data: { assignments }
      });
      if (response.status === 200) {
        toast.success("Assignments saved successfully!");
      } else {
        toast.error("Failed to save assignments.");
      }
    } catch (error) {
      console.error("Error saving assignments:", error);
      toast.error("An error occurred while saving assignments.");
    }
  };

  return (
    <div className={styles.assignmentsContainer}>
      <Tabs onSaveAssignments={handleSaveAssignments} />
      <h2 className={styles.pageHeading}>Daily Assignments</h2>
      <div className={styles.mainLayoutGrid}>
        <div className={styles.tableWrapper}>
          <table className={styles.assignmentsTable}>
            <thead>
              <tr>
                <th className={`${styles.tableHeaderCell} ${styles.associateCol}`}>Associate</th>
                <th className={styles.tableHeaderCell}>Assignment 1</th>
                <th className={styles.tableHeaderCell}>Assignment 2</th>
                <th className={styles.tableHeaderCell}>Assignment 3</th>
              </tr>
            </thead>
            <tbody>
              {assignments.map(assoc => (
                <tr key={assoc.associateName} className={styles.tableRow}>
                  <td className={`${styles.tableCell} ${styles.nameCell}`}>{assoc.associateName}</td>
                  {['primary', 'secondary', 'tertiary'].map(type => (
                    <td key={type} className={styles.tableCell}>
                      <select
                        value={assoc[type]}
                        onChange={(e) => handleAssignmentChange(assoc.associateName, type, e.target.value)}
                      >
                        <option value="">-- Select --</option>
                        {/* MODIFIED: The dropdown now uses the new list of assignable areas */}
                        {ASSIGNABLE_AREAS.map(area => (
                          <option key={area} value={area}>{area}</option>
                        ))}
                      </select>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className={styles.tableWrapper}>
          <table className={styles.areaBreakdownTable}>
            <thead>
              <tr>
                <th className={`${styles.tableHeaderCell} ${styles.associateCol}`}>Area Breakdown</th>
                <th className={`${styles.tableHeaderCell} ${styles.hoursCol}`}>Hours</th>
                <th className={`${styles.tableHeaderCell} ${styles.hoursCol}`}>Suggested Staffing</th>
              </tr>
            </thead>
            <tbody>
              {areaBreakdown.map(({ area, hours, suggestedStaffing }) => (
                <tr key={area} className={styles.tableRow}>
                  <td className={`${styles.tableCell} ${styles.nameCell}`}>{area}</td>
                  <td className={`${styles.tableCell} ${styles.outputCell}`}>{hours.toFixed(2)}</td>
                  <td className={`${styles.tableCell} ${styles.outputCell}`}>{suggestedStaffing.toFixed(2)}</td>
                </tr>
              ))}
              <tr className={styles.totalRow}>
                  <td className={`${styles.tableCell} ${styles.nameCell}`}>Total</td>
                  <td className={`${styles.tableCell} ${styles.outputCell}`}>
                      {areaBreakdown.reduce((sum, area) => sum + area.hours, 0).toFixed(2)}
                  </td>
                  <td className={`${styles.tableCell} ${styles.outputCell}`}>
                      {areaBreakdown.reduce((sum, area) => sum + area.suggestedStaffing, 0).toFixed(2)}
                  </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
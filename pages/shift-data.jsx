// pages/shift-data.jsx
import React, { useState, useEffect } from 'react';
import Tabs from '../components/Tabs';
import axios from 'axios';
import styles from './ShiftData.module.css'; // Corrected typo here: was '.ShiftData.module.css'
import { toast } from 'react-toastify';

// --- Top-level Constants ---
const allDepartments = [
    'Foods', 'Liquids', 'Candy', 'Wine', 'Dairy', '97 Wall', 'Frozen', 'Infants',
    'Paper', 'Chem', 'Pets', 'OTC', 'HBA', 'Beauty',
    'Stationary', 'Crafts', 'Celebration', 'Home Decor', 'Bath & Shower',
    'Bedding', 'Closet Organization', 'Auto', 'Hardware', 'Motor Oil', 'Paint',
    'Sporting', 'Kitchen & Dining', 'Furniture & Luggage', 'Toys',
    'L&G', 'Seasonal', 'Apparel',
];
const foodAndConsumablesDepartments = [
    'Foods', 'Liquids', 'Candy', 'Wine', 'Dairy', '97 Wall', 'Frozen', 'Infants',
    'Paper', 'Chem', 'Pets', 'OTC', 'HBA', 'Beauty'
];
const generalMerchandiseDepartments = [
    'Stationary', 'Crafts', 'Celebration', 'Home Decor', 'Bath & Shower',
    'Bedding', 'Closet Organization', 'Auto', 'Hardware', 'Motor Oil', 'Paint',
    'Sporting', 'Kitchen & Dining', 'Furniture & Luggage', 'Toys', 'L&G',
    'Seasonal', 'Apparel'
];
const formatNumber = (num, decimals = 2) => {
    if (typeof num !== 'number' || isNaN(num)) return '';
    return num.toFixed(decimals);
};
// --- END: Top-level constants ---


export default function ShiftDataPage() {
    // --- STATE MANAGEMENT ---
    const [totalAssociateHours, setTotalAssociateHours] = useState(0);
    const [totalWorkLoadHours, setTotalWorkLoadHours] = useState(0);
    const [associateHoursToWorkLoad, setAssociateHoursToWorkLoad] = useState(0);
    const [cph, setCph] = useState({});
    const [bcph, setBcph] = useState({});
    const [workloadData, setWorkloadData] = useState({});
    const [categoryBreakdown, setCategoryBreakdown] = useState({
        FoodAndConsumables: { hours: 0, suggestedStaffing: 0 },
        GeneralMerchandise: { hours: 0, suggestedStaffing: 0 },
    });

    // --- FETCHING INITIAL DATA ---
    useEffect(() => {
        async function fetchAppData() {
            try {
                const response = await axios.get('/api/app-data');
                const fetchedShiftData = response.data.shiftData;

                if (fetchedShiftData) {
                    setCph(fetchedShiftData.cph || Object.fromEntries(allDepartments.map(d => [d, 70])));
                    setBcph(fetchedShiftData.bcph || Object.fromEntries(allDepartments.map(d => [d, 70])));
                    setWorkloadData(fetchedShiftData.workloadData || Object.fromEntries(allDepartments.map(d => [d, { cases: 0, breakCases: 0, hours: 0 }])));
                    setTotalAssociateHours(fetchedShiftData.totalAssociateHours || 0);
                } else {
                    setCph(Object.fromEntries(allDepartments.map(d => [d, 70])));
                    setBcph(Object.fromEntries(allDepartments.map(d => [d, 70])));
                    setWorkloadData(Object.fromEntries(allDepartments.map(d => [d, { cases: 0, breakCases: 0, hours: 0 }])));
                }
            } catch (error) {
                console.error('ShiftDataPage: Failed to fetch app data:', error);
                toast.error("Failed to fetch initial data.");
            }
        }
        fetchAppData();
    }, []);

    // --- CALCULATIONS ---
    useEffect(() => {
        let newTotalWorkLoadHours = 0;
        const newData = { ...workloadData }; // Start with a copy
        let workloadChanged = false;

        allDepartments.forEach(dep => {
            const currentDepData = workloadData[dep] || { cases: 0, breakCases: 0 };
            const cases = parseFloat(currentDepData.cases) || 0;
            const breaks = parseFloat(currentDepData.breakCases) || 0;
            const effectiveCph = (cph[dep] || 70) === 0 ? 1 : (cph[dep] || 70);
            const effectiveBcph = (bcph[dep] || 70) === 0 ? 1 : (bcph[dep] || 70);
            const hours = (cases / effectiveCph) + (breaks / effectiveBcph);

            if (newData[dep]?.hours !== hours) {
                newData[dep] = { ...currentDepData, hours: hours };
                workloadChanged = true;
            }
            newTotalWorkLoadHours += hours;
        });

        if (workloadChanged) { setWorkloadData(newData); }
        setTotalWorkLoadHours(newTotalWorkLoadHours);
        setAssociateHoursToWorkLoad(totalAssociateHours - newTotalWorkLoadHours);

        let foodConsumablesHours = foodAndConsumablesDepartments.reduce((sum, dep) => sum + (newData[dep]?.hours || 0), 0);
        let generalMerchandiseHours = generalMerchandiseDepartments.reduce((sum, dep) => sum + (newData[dep]?.hours || 0), 0);
        
        setCategoryBreakdown({
            FoodAndConsumables: { hours: foodConsumablesHours, suggestedStaffing: foodConsumablesHours / 6 },
            GeneralMerchandise: { hours: generalMerchandiseHours, suggestedStaffing: generalMerchandiseHours / 6 },
        });
    }, [workloadData, cph, bcph, totalAssociateHours]);


    // --- HANDLERS ---
    const handleCphChange = (department, value) => setCph(prev => ({ ...prev, [department]: parseFloat(value) || 0 }));
    const handleBcphChange = (department, value) => setBcph(prev => ({ ...prev, [department]: parseFloat(value) || 0 }));
    const handleWorkloadChange = (department, field, value) => {
        // This logic now triggers the calculation useEffect
        setWorkloadData(prev => ({
            ...prev,
            [department]: { ...(prev[department] || {}), [field]: parseFloat(value) || 0 },
        }));
    };

    // The correct reset function that calls the backend
    const handleResetShiftData = async () => {
        if (window.confirm("Are you sure you want to reset ALL shift data? This will clear the roster, assignments, and summary, and cannot be undone.")) {
            try {
                await axios.post('/api/app-data', { type: 'reset_all_data' });
                toast.success('All shift data has been reset!');
                // Force a reload to get the fresh state from the server
                window.location.reload();
            } catch (error) {
                console.error("Error resetting shift data:", error);
                toast.error("An error occurred while resetting the data.");
            }
        }
    };
    
    const handleSaveShiftData = async () => {
        try {
            const dataToSave = {
                cph, bcph, workloadData, totalWorkLoadHours,
                associateHoursToWorkLoad, categoryBreakdown
            };
            const response = await axios.post('/api/app-data', { type: 'shiftData', data: dataToSave });
            if (response.status === 200) {
                toast.success('Shift Data saved successfully!');
            } else {
                toast.error('Failed to save Shift Data.');
            }
        } catch (error) {
            console.error('Error saving Shift Data:', error);
            toast.error('An error occurred while saving Shift Data.');
        }
    };


    return (
        <div className={styles.shiftDataContainer}>
            {/* Pass both onSaveShiftData and onResetShiftData to the Tabs component */}
            <Tabs onSaveShiftData={handleSaveShiftData} onResetShiftData={handleResetShiftData} />
            <h2 className={styles.pageHeading}>Shift Data</h2>

            <div className={styles.topHeaderSection}>
                <div className={styles.cphSection}>
                    <div className={styles.cphColumn}>
                        <h3 className={styles.sectionTitle}>CPH (Cases Per Hour)</h3>
                        <div className={styles.gridCols2Gap2}>
                            {allDepartments.map((dep, idx) => (
                                <div key={`cph-${dep}`} className={`${styles.flexItemsCenterJustifyBetween} ${styles.cphEntryContainer} ${styles.labelSmall} ${idx % 2 === 0 ? styles.cphRowEven : styles.cphRowOdd}`}>
                                    <label className={styles.labelSmall}>{dep}</label>
                                    <input type="number" className={`${styles.w24} ${styles.inputYellow} ${styles.textRight}`} value={cph[dep] || ''} onChange={e => handleCphChange(dep, e.target.value)} />
                                </div>
                            ))}
                        </div>
                    </div>

                    <div className={styles.cphColumn}>
                        <h3 className={styles.sectionTitle}>BCPH (Breakpack Cases Per Hour)</h3>
                        <div className={styles.gridCols2Gap2}>
                            {allDepartments.map((dep, idx) => (
                                <div key={`bcph-${dep}`} className={`${styles.flexItemsCenterJustifyBetween} ${styles.cphEntryContainer} ${styles.labelSmall} ${idx % 2 === 0 ? styles.cphRowEven : styles.cphRowOdd}`}>
                                    <label className={styles.labelSmall}>{dep}</label>
                                    <input type="number" className={`${styles.w24} ${styles.inputYellow} ${styles.textRight}`} value={bcph[dep] || ''} onChange={e => handleBcphChange(dep, e.target.value)} />
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
                {/* The "Reset Shift Data" button is now handled by the Tabs component */}
                {/* <button onClick={handleResetShiftData} className={styles.resetButtonBig}>
                    Reset Shift Data
                </button> */}
            </div>

            <div className={`${styles.gridCols3Gap4}`}>
                <div className={`${styles.displayBlue} ${styles.tableCell}`}><label className={styles.labelSmall}>Total Associate Hours</label><div className={`${styles.textRight} font-bold`}>{formatNumber(totalAssociateHours)}</div></div>
                <div className={`${styles.displayBlue} ${styles.tableCell}`}><label className={styles.labelSmall}>Total Workload Hours</label><div className={`${styles.textRight} font-bold`}>{formatNumber(totalWorkLoadHours)}</div></div>
                <div className={`${styles.displayBlue} ${styles.tableCell}`}><label className={styles.labelSmall}>Associate Hours to Workload</label><div className={`${styles.textRight} font-bold`}>{formatNumber(associateHoursToWorkLoad)}</div></div>
            </div>

            <div className={styles.mainContentGrid}>
                <div>
                    <h3 className={styles.sectionTitle}>Workload Breakdown</h3>
                    <div className={styles.overflowXAuto}>
                        <table className={styles.tableContainer}>
                            <thead>
                                <tr>
                                    <th className={`${styles.tableHeaderCell} ${styles.textLeft}`}>Department</th>
                                    <th className={`${styles.tableHeaderCell} ${styles.textCenter}`}>Cases</th>
                                    <th className={`${styles.tableHeaderCell} ${styles.textCenter}`}>Break Cases</th>
                                    <th className={`${styles.tableHeaderCell} ${styles.textCenter}`}>Hours</th>
                                </tr>
                            </thead>
                            <tbody>
                                {allDepartments.map(dep => (
                                    <tr key={dep} className={styles.tableRowHover}>
                                        <td className={`${styles.tableCell} ${styles.textLeft}`}>{dep}</td>
                                        <td className={`${styles.tableCell} ${styles.textCenter}`}><input type="number" className={`${styles.inputYellow} ${styles.textRight} border rounded`} value={workloadData[dep]?.cases || ''} onChange={e => handleWorkloadChange(dep, 'cases', e.target.value)} /></td>
                                        <td className={`${styles.tableCell} ${styles.textCenter}`}><input type="number" className={`${styles.inputYellow} ${styles.textRight} border rounded`} value={workloadData[dep]?.breakCases || ''} onChange={e => handleWorkloadChange(dep, 'breakCases', e.target.value)} /></td>
                                        <td className={`${styles.tableCell} ${styles.textCenter} ${styles.displayBlue}`}>{formatNumber(workloadData[dep]?.hours)}</td>
                                    </tr>
                                ))}
                                <tr className={`${styles.tableRowHover} font-bold bg-gray-100`}>
                                    <td className={`${styles.tableCell} ${styles.textLeft}`}>Total</td>
                                    <td className={`${styles.tableCell} ${styles.textCenter}`}>{formatNumber(Object.values(workloadData).reduce((sum, item) => sum + (item.cases || 0), 0))}</td>
                                    <td className={`${styles.tableCell} ${styles.textCenter}`}>{formatNumber(Object.values(workloadData).reduce((sum, item) => sum + (item.breakCases || 0), 0))}</td>
                                    <td className={`${styles.tableCell} ${styles.textCenter} ${styles.displayBlue}`}>{formatNumber(Object.values(workloadData).reduce((sum, item) => sum + (item.hours || 0), 0))}</td>
                                </tr>
                            </tbody>
                        </table>
                    </div>
                </div>

                <div className="flex flex-col">
                    <h3 className={styles.sectionTitle}>Category Breakdown</h3>
                    <div className={styles.overflowXAuto}>
                        <table className={styles.tableContainer}>
                            <thead>
                                <tr>
                                    <th className={`${styles.tableHeaderCell} ${styles.textLeft}`}>Category Breakdown</th>
                                    <th className={`${styles.tableHeaderCell} ${styles.textCenter}`}>Hours</th>
                                    <th className={`${styles.tableHeaderCell} ${styles.textCenter}`}>Suggested Staffing</th>
                                </tr>
                            </thead>
                            <tbody>
                                <tr className={styles.tableRowHover}><td className={`${styles.tableCell} ${styles.textLeft}`}>Food and Consumables</td><td className={`${styles.tableCell} ${styles.textCenter}`}>{formatNumber(categoryBreakdown.FoodAndConsumables.hours)}</td><td className={`${styles.tableCell} ${styles.textCenter}`}>{formatNumber(categoryBreakdown.FoodAndConsumables.suggestedStaffing)}</td></tr>
                                <tr className={styles.tableRowHover}><td className={`${styles.tableCell} ${styles.textLeft}`}>General Merchandise</td><td className={`${styles.tableCell} ${styles.textCenter}`}>{formatNumber(categoryBreakdown.GeneralMerchandise.hours)}</td><td className={`${styles.tableCell} ${styles.textCenter}`}>{formatNumber(categoryBreakdown.GeneralMerchandise.suggestingStaffing)}</td></tr>
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
        </div>
    );
}
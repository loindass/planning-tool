// pages/shift-data.jsx
import React, { useState, useEffect } from 'react';
import axios from 'axios';
import Tabs from '../components/Tabs';
import styles from './ShiftData.module.css';
import { toast } from 'react-toastify';

/* ----------------------- Constants ----------------------- */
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
  'Paper', 'Chem', 'Pets', 'OTC', 'HBA', 'Beauty',
];

const generalMerchandiseDepartments = [
  'Stationary', 'Crafts', 'Celebration', 'Home Decor', 'Bath & Shower',
  'Bedding', 'Closet Organization', 'Auto', 'Hardware', 'Motor Oil', 'Paint',
  'Sporting', 'Kitchen & Dining', 'Furniture & Luggage', 'Toys', 'L&G',
  'Seasonal', 'Apparel',
];

const defaultRateMap = Object.fromEntries(allDepartments.map(d => [d, 70]));
const defaultWorkload = Object.fromEntries(
  allDepartments.map(d => [d, { cases: 0, breakCases: 0, hours: 0 }])
);

const formatNumber = (num, decimals = 2) =>
  typeof num === 'number' && !Number.isNaN(num) ? num.toFixed(decimals) : '';

/* ----------------------- Component ----------------------- */
export default function ShiftDataPage() {
  const [totalAssociateHours, setTotalAssociateHours] = useState(0);
  const [totalWorkLoadHours, setTotalWorkLoadHours] = useState(0);
  const [associateHoursToWorkLoad, setAssociateHoursToWorkLoad] = useState(0);

  const [cph, setCph] = useState(defaultRateMap);
  const [bcph, setBcph] = useState(defaultRateMap);
  const [workloadData, setWorkloadData] = useState(defaultWorkload);

  const [categoryBreakdown, setCategoryBreakdown] = useState({
    FoodAndConsumables: { hours: 0, suggestedStaffing: 0 },
    GeneralMerchandise: { hours: 0, suggestedStaffing: 0 },
  });

  // Freight card state
  const [freight, setFreight] = useState({
    fdd: 0, hdvc1: 0, hdvc2: 0, rdc1: 0, rdc2: 0,
  });

  /* ----------------------- Load initial data ----------------------- */
  useEffect(() => {
    async function fetchAppData() {
      try {
        const response = await axios.get('/api/app-data');
        const fetchedShiftData = response.data?.shiftData;

        if (fetchedShiftData) {
          setCph(fetchedShiftData.cph || defaultRateMap);
          setBcph(fetchedShiftData.bcph || defaultRateMap);
          setWorkloadData(fetchedShiftData.workloadData || defaultWorkload);
          setTotalAssociateHours(fetchedShiftData.totalAssociateHours || 0);
          setFreight(
            fetchedShiftData.freight || { fdd: 0, hdvc1: 0, hdvc2: 0, rdc1: 0, rdc2: 0 }
          );
        } else {
          setCph(defaultRateMap);
          setBcph(defaultRateMap);
          setWorkloadData(defaultWorkload);
        }
      } catch (error) {
        console.error('ShiftDataPage: Failed to fetch app data:', error);
        toast.error('Failed to fetch initial data.');
      }
    }
    fetchAppData();
  }, []);

  /* ----------------------- Calculations ----------------------- */
  useEffect(() => {
    let newTotalWorkLoadHours = 0;
    const newData = { ...workloadData };
    let changed = false;

    allDepartments.forEach(dep => {
      const depData = workloadData[dep] || { cases: 0, breakCases: 0 };
      const cases = parseFloat(depData.cases) || 0;
      const breaks = parseFloat(depData.breakCases) || 0;

      const effectiveCph = (cph[dep] || 70) === 0 ? 1 : (cph[dep] || 70);
      const effectiveBcph = (bcph[dep] || 70) === 0 ? 1 : (bcph[dep] || 70);

      const hours = cases / effectiveCph + breaks / effectiveBcph;

      if (newData[dep]?.hours !== hours) {
        newData[dep] = { ...depData, hours };
        changed = true;
      }
      newTotalWorkLoadHours += hours;
    });

    if (changed) setWorkloadData(newData);

    setTotalWorkLoadHours(newTotalWorkLoadHours);
    setAssociateHoursToWorkLoad(totalAssociateHours - newTotalWorkLoadHours);

    const foodHours = foodAndConsumablesDepartments.reduce(
      (sum, d) => sum + (newData[d]?.hours || 0),
      0
    );
    const gmHours = generalMerchandiseDepartments.reduce(
      (sum, d) => sum + (newData[d]?.hours || 0),
      0
    );

    setCategoryBreakdown({
      FoodAndConsumables: { hours: foodHours, suggestedStaffing: foodHours / 6 },
      GeneralMerchandise: { hours: gmHours, suggestedStaffing: gmHours / 6 },
    });
  }, [workloadData, cph, bcph, totalAssociateHours]);

  /* ----------------------- Handlers ----------------------- */
  const handleCphChange = (department, value) =>
    setCph(prev => ({ ...prev, [department]: parseFloat(value) || 0 }));

  const handleBcphChange = (department, value) =>
    setBcph(prev => ({ ...prev, [department]: parseFloat(value) || 0 }));

  const handleWorkloadChange = (department, field, value) =>
    setWorkloadData(prev => ({
      ...prev,
      [department]: { ...(prev[department] || {}), [field]: parseFloat(value) || 0 },
    }));

  const handleResetShiftData = async () => {
    if (
      window.confirm(
        'Are you sure you want to reset ALL shift data? This will clear the roster, assignments, and summary, and cannot be undone.'
      )
    ) {
      try {
        await axios.post('/api/app-data', { type: 'reset_all_data' });
        toast.success('All shift data has been reset!');
        window.location.reload();
      } catch (error) {
        console.error('Error resetting shift data:', error);
        toast.error('An error occurred while resetting the data.');
      }
    }
  };

  const handleSaveShiftData = async () => {
    try {
      const dataToSave = {
        cph,
        bcph,
        workloadData,
        totalWorkLoadHours,
        associateHoursToWorkLoad,
        categoryBreakdown,
        freight,
      };

      const response = await axios.post('/api/app-data', {
        type: 'shiftData',
        data: dataToSave,
      });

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

  /* ----------------------- Render ----------------------- */
  return (
    <div className={styles.shiftDataContainer}>
      <Tabs onSaveShiftData={handleSaveShiftData} onResetShiftData={handleResetShiftData} />
      <h2 className={styles.pageHeading}>Shift Data</h2>

      {/* CPH / BCPH */}
      <div className={styles.topHeaderSection}>
        <div className={styles.cphSection}>
          {/* CPH column */}
          <div className={styles.cphColumn}>
            <h3 className={styles.sectionTitle}>CPH (Cases Per Hour)</h3>
            <div className={styles.gridCols2Gap2}>
              {allDepartments.map((dep, idx) => (
                <div
                  key={`cph-${dep}`}
                  className={`${styles.flexItemsCenterJustifyBetween} ${styles.cphEntryContainer} ${styles.labelSmall} ${
                    idx % 2 === 0 ? styles.cphRowEven : styles.cphRowOdd
                  }`}
                >
                  <label className={styles.labelSmall}>{dep}</label>
                  <input
                    type="number"
                    className={`${styles.w24} ${styles.inputYellow} ${styles.textRight}`}
                    value={cph[dep] ?? ''}
                    onChange={e => handleCphChange(dep, e.target.value)}
                  />
                </div>
              ))}
            </div>
          </div>

          {/* BCPH column */}
          <div className={styles.cphColumn}>
            <h3 className={styles.sectionTitle}>BCPH (Breakpack Cases Per Hour)</h3>
            <div className={styles.gridCols2Gap2}>
              {allDepartments.map((dep, idx) => (
                <div
                  key={`bcph-${dep}`}
                  className={`${styles.flexItemsCenterJustifyBetween} ${styles.cphEntryContainer} ${styles.labelSmall} ${
                    idx % 2 === 0 ? styles.cphRowEven : styles.cphRowOdd
                  }`}
                >
                  <label className={styles.labelSmall}>{dep}</label>
                  <input
                    type="number"
                    className={`${styles.w24} ${styles.inputYellow} ${styles.textRight}`}
                    value={bcph[dep] ?? ''}
                    onChange={e => handleBcphChange(dep, e.target.value)}
                  />
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Totals row */}
      <div className={styles.gridCols3Gap4}>
        <div className={`${styles.displayBlue} ${styles.tableCell}`}>
          <label className={styles.labelSmall}>Total Associate Hours</label>
          <div className={`${styles.textRight} font-bold`}>{formatNumber(totalAssociateHours)}</div>
        </div>
        <div className={`${styles.displayBlue} ${styles.tableCell}`}>
          <label className={styles.labelSmall}>Total Workload Hours</label>
          <div className={`${styles.textRight} font-bold`}>{formatNumber(totalWorkLoadHours)}</div>
        </div>
        <div className={`${styles.displayBlue} ${styles.tableCell}`}>
          <label className={styles.labelSmall}>Associate Hours to Workload</label>
          <div className={`${styles.textRight} font-bold`}>
            {formatNumber(associateHoursToWorkLoad)}
          </div>
        </div>
      </div>

      {/* Lower 3-column grid: Workload | Freight | Category */}
      <div className={styles.gridCols3Gap4}>
        {/* Left: Workload Breakdown */}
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
                    <td className={`${styles.tableCell} ${styles.textCenter}`}>
                      <input
                        type="number"
                        className={`${styles.inputYellow} ${styles.textRight} border rounded`}
                        value={workloadData[dep]?.cases ?? ''}
                        onChange={e => handleWorkloadChange(dep, 'cases', e.target.value)}
                      />
                    </td>
                    <td className={`${styles.tableCell} ${styles.textCenter}`}>
                      <input
                        type="number"
                        className={`${styles.inputYellow} ${styles.textRight} border rounded`}
                        value={workloadData[dep]?.breakCases ?? ''}
                        onChange={e => handleWorkloadChange(dep, 'breakCases', e.target.value)}
                      />
                    </td>
                    <td className={`${styles.tableCell} ${styles.textCenter} ${styles.displayBlue}`}>
                      {formatNumber(workloadData[dep]?.hours)}
                    </td>
                  </tr>
                ))}
                <tr className={`${styles.tableRowHover} font-bold bg-gray-100`}>
                  <td className={`${styles.tableCell} ${styles.textLeft}`}>Total</td>
                  <td className={`${styles.tableCell} ${styles.textCenter}`}>
                    {formatNumber(
                      Object.values(workloadData).reduce((s, i) => s + (i.cases || 0), 0)
                    )}
                  </td>
                  <td className={`${styles.tableCell} ${styles.textCenter}`}>
                    {formatNumber(
                      Object.values(workloadData).reduce((s, i) => s + (i.breakCases || 0), 0)
                    )}
                  </td>
                  <td className={`${styles.tableCell} ${styles.textCenter} ${styles.displayBlue}`}>
                    {formatNumber(
                      Object.values(workloadData).reduce((s, i) => s + (i.hours || 0), 0)
                    )}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        {/* Middle: Freight Card (table style + blue total) */}
        <div style={{ marginLeft: '140px' }}>
          <h3 className={styles.sectionTitle}>Freight Card</h3>
          <div className={styles.overflowXAuto}>
            <table className={styles.tableContainer}>
              <thead>
                <tr>
                  <th className={`${styles.tableHeaderCell} ${styles.textLeft}`}>Freight Card</th>
                  <th className={`${styles.tableHeaderCell} ${styles.textCenter}`}>Value</th>
                </tr>
              </thead>
              <tbody>
                <tr className={styles.tableRowHover}>
                  <td className={`${styles.tableCell} ${styles.textLeft}`}>FDD</td>
                  <td className={`${styles.tableCell} ${styles.textCenter}`}>
                    <input
                      type="number"
                      className={`${styles.inputYellow} ${styles.textRight}`}
                      value={freight.fdd}
                      onChange={e => setFreight({ ...freight, fdd: Number(e.target.value) || 0 })}
                    />
                  </td>
                </tr>
                <tr className={styles.tableRowHover}>
                  <td className={`${styles.tableCell} ${styles.textLeft}`}>HDVC</td>
                  <td className={`${styles.tableCell} ${styles.textCenter}`}>
                    <input
                      type="number"
                      className={`${styles.inputYellow} ${styles.textRight}`}
                      value={freight.hdvc1}
                      onChange={e => setFreight({ ...freight, hdvc1: Number(e.target.value) || 0 })}
                    />
                  </td>
                </tr>
                <tr className={styles.tableRowHover}>
                  <td className={`${styles.tableCell} ${styles.textLeft}`}>HDVC</td>
                  <td className={`${styles.tableCell} ${styles.textCenter}`}>
                    <input
                      type="number"
                      className={`${styles.inputYellow} ${styles.textRight}`}
                      value={freight.hdvc2}
                      onChange={e => setFreight({ ...freight, hdvc2: Number(e.target.value) || 0 })}
                    />
                  </td>
                </tr>
                <tr className={styles.tableRowHover}>
                  <td className={`${styles.tableCell} ${styles.textLeft}`}>RDC</td>
                  <td className={`${styles.tableCell} ${styles.textCenter}`}>
                    <input
                      type="number"
                      className={`${styles.inputYellow} ${styles.textRight}`}
                      value={freight.rdc1}
                      onChange={e => setFreight({ ...freight, rdc1: Number(e.target.value) || 0 })}
                    />
                  </td>
                </tr>
                <tr className={styles.tableRowHover}>
                  <td className={`${styles.tableCell} ${styles.textLeft}`}>RDC</td>
                  <td className={`${styles.tableCell} ${styles.textCenter}`}>
                    <input
                      type="number"
                      className={`${styles.inputYellow} ${styles.textRight}`}
                      value={freight.rdc2}
                      onChange={e => setFreight({ ...freight, rdc2: Number(e.target.value) || 0 })}
                    />
                  </td>
                </tr>
                <tr className={`${styles.tableRowHover} font-bold`}>
                  <td className={`${styles.tableCell} ${styles.textLeft}`}>Total</td>
                  <td className={`${styles.tableCell} ${styles.textCenter} ${styles.displayBlue}`}>
                    {(
                      (freight.fdd || 0) +
                      (freight.hdvc1 || 0) +
                      (freight.hdvc2 || 0) +
                      (freight.rdc1 || 0) +
                      (freight.rdc2 || 0)
                    ).toFixed(0)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        {/* Right: Category Breakdown (blue values) */}
        <div>
          <h3 className={styles.sectionTitle}>Category Breakdown</h3>
          <div className={styles.overflowXAuto}>
            <table className={styles.tableContainer}>
              <thead>
                <tr>
                  <th className={`${styles.tableHeaderCell} ${styles.textLeft}`}>
                    Category Breakdown
                  </th>
                  <th className={`${styles.tableHeaderCell} ${styles.textCenter}`}>Hours</th>
                  <th className={`${styles.tableHeaderCell} ${styles.textCenter}`}>
                    Suggested Staffing
                  </th>
                </tr>
              </thead>
              <tbody>
                <tr className={styles.tableRowHover}>
                  <td className={`${styles.tableCell} ${styles.textLeft}`}>Food and Consumables</td>
                  <td className={`${styles.tableCell} ${styles.textCenter} ${styles.displayBlue}`}>
                    {formatNumber(categoryBreakdown.FoodAndConsumables.hours)}
                  </td>
                  <td className={`${styles.tableCell} ${styles.textCenter} ${styles.displayBlue}`}>
                    {formatNumber(categoryBreakdown.FoodAndConsumables.suggestedStaffing)}
                  </td>
                </tr>
                <tr className={styles.tableRowHover}>
                  <td className={`${styles.tableCell} ${styles.textLeft}`}>General Merchandise</td>
                  <td className={`${styles.tableCell} ${styles.textCenter} ${styles.displayBlue}`}>
                    {formatNumber(categoryBreakdown.GeneralMerchandise.hours)}
                  </td>
                  <td className={`${styles.tableCell} ${styles.textCenter} ${styles.displayBlue}`}>
                    {formatNumber(categoryBreakdown.GeneralMerchandise.suggestedStaffing)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}

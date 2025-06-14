// pages/grocery-heat-map.jsx
import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { toast } from 'react-toastify';
import Tabs from '../components/Tabs';
import styles from './GroceryHeatMap.module.css';

const AISLE_LAYOUT = [
  { aisles: ['A1', 'A2'] }, { aisles: ['A3', 'A4'] }, { aisles: ['A8', 'A9'] },
  { aisles: ['A10', 'A11'] }, { aisles: ['A12', 'A13'] }, { aisles: ['A14', 'A15'] },
  { aisles: ['A16', 'A17'] }, { aisles: ['A18', 'A19'] }, { aisles: ['A20', 'A21'] },
  { aisles: ['A22', 'A23'] }, { aisles: ['A24', 'A25'] },
  { aisles: ['A26', 'A27', 'A28', 'A29', 'A30'] },
  { aisles: ['GR', 'H19', 'Unknown'] }
];

const getDepartmentForAisle = (aisle) => {
    if (['A26', 'A27', 'A28', 'A29', 'A30'].includes(aisle)) return 'Liquids';
    return 'Foods';
};

export default function GroceryHeatMapPage() {
    const [aisleData, setAisleData] = useState([]);
    const [groupAssignments, setGroupAssignments] = useState({});
    const [cphData, setCphData] = useState({});
    const [allAssignments, setAllAssignments] = useState([]);

    useEffect(() => {
        const fetchData = async () => {
            try {
                const response = await axios.get('/api/app-data');
                const savedHeatMap = response.data.heatMapData || {};
                const savedAssignments = response.data.shiftAssignments || [];
                const savedCph = response.data.shiftData?.cph || {};
                setCphData(savedCph);
                setAllAssignments(savedAssignments);
                setGroupAssignments(savedHeatMap.groupAssignments || {});
                const allAisles = AISLE_LAYOUT.flatMap(group => group.aisles);
                const initialAisleData = allAisles.map(aisleName => {
                    const savedAisle = savedHeatMap.aisleData?.find(a => a.aisle === aisleName);
                    return { aisle: aisleName, caseTotal: savedAisle?.caseTotal || 0 };
                });
                setAisleData(initialAisleData);
            } catch (error) {
                toast.error("Failed to load page data.");
                console.error(error);
            }
        };
        fetchData();
    }, []);

    const handleCaseChange = (aisle, value) => {
        setAisleData(currentData =>
            currentData.map(item =>
                item.aisle === aisle ? { ...item, caseTotal: parseFloat(value) || 0 } : item
            )
        );
    };
    const handleGroupAssignmentChange = (groupKey, associateName) => {
        setGroupAssignments(prev => ({ ...prev, [groupKey]: associateName }));
    };
    const handleSaveHeatMap = async () => {
        try {
            await axios.post('/api/app-data', { type: 'heatMapData', data: { aisleData, groupAssignments } });
            toast.success("Heat Map data saved successfully!");
        } catch (error) {
            toast.error("Failed to save Heat Map data.");
            console.error(error);
        }
    };

    const foodAndLiquidAssociates = allAssignments
        .filter(a => ['Foods', 'Liquids'].includes(a.primary) || ['Foods', 'Liquids'].includes(a.secondary) || ['Foods', 'Liquids'].includes(a.tertiary))
        .map(a => a.associateName);

    const getGroupTotals = (aisleGroup) => {
        const groupData = { combinedTotal: 0, totalHours: 0 };
        aisleGroup.forEach(aisleName => {
            const aisleItem = aisleData.find(a => a.aisle === aisleName);
            const caseTotal = aisleItem?.caseTotal || 0;
            const dept = getDepartmentForAisle(aisleName);
            const cph = cphData[dept] || 70;
            groupData.combinedTotal += caseTotal;
            groupData.totalHours += caseTotal / (cph || 1);
        });
        return groupData;
    };

    const finalTotals = {
        cases: aisleData.reduce((sum, a) => sum + a.caseTotal, 0),
        hours: AISLE_LAYOUT.reduce((sum, group) => sum + getGroupTotals(group.aisles).totalHours, 0),
    };

    return (
        <div className={styles.container}>
            <Tabs onSaveHeatMap={handleSaveHeatMap} />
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
                            return group.aisles.map((aisle, aisleIndex) => (
                                <tr key={aisle} className={`${styles.tableRow} ${aisleIndex === 0 ? styles.groupStartRow : ''}`}>
                                    <td className={styles.aisleCell}>{aisle}</td>
                                    <td className={styles.caseTotalsCell}>
                                        <input
                                            type="number"
                                            value={aisleData.find(a => a.aisle === aisle)?.caseTotal || ''}
                                            onChange={e => handleCaseChange(aisle, e.target.value)}
                                        />
                                    </td>
                                    {aisleIndex === 0 && (
                                        <>
                                            <td rowSpan={group.aisles.length} className={`${styles.outputCell} ${styles.combinedTotalsCell}`}>
                                                {groupTotals.combinedTotal}
                                            </td>
                                            <td rowSpan={group.aisles.length} className={`${styles.outputCell} ${styles.totalHoursCell}`}>
                                                {groupTotals.totalHours.toFixed(2)}
                                            </td>
                                            <td rowSpan={group.aisles.length} className={styles.assignmentCell}>
                                                <select
                                                    value={groupAssignments[groupKey] || ''}
                                                    onChange={e => handleGroupAssignmentChange(groupKey, e.target.value)}
                                                >
                                                    <option value="">-- Select --</option>
                                                    {foodAndLiquidAssociates.map(name => (
                                                        <option key={name} value={name}>{name}</option>
                                                    ))}
                                                </select>
                                            </td>
                                        </>
                                    )}
                                </tr>
                            ));
                        })}
                        {/* MODIFIED: Rewritten totals row for correct alignment */}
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
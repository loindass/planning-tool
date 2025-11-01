// pages/schedules.jsx
import React, { useState, useEffect, useMemo } from 'react';
import axios from 'axios';
import { toast } from 'react-toastify';
import { useRouter } from 'next/router';
import { Bar } from 'react-chartjs-2';
import { Chart, CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend } from 'chart.js';
import Tabs from '../components/Tabs';
import styles from './Schedules.module.css';
import { addDays, toISODate } from '../src/utils/date';

Chart.register(CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend);

// Saturday → Friday scheduling
const DAYS_OF_WEEK = ['saturday', 'sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday'];
const DAY_OFFSETS = { saturday: 0, sunday: 1, monday: 2, tuesday: 3, wednesday: 4, thursday: 5, friday: 6 };

export default function Schedules() {
  const router = useRouter();
  const [currentWeekStart, setCurrentWeekStart] = useState(new Date());
  const [scheduleData, setScheduleData] = useState([]);

  // Format date for display (e.g., Nov 8, 2025)
  const formatDate = (date) =>
    date.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });

  const handlePrevWeek = () => {
    setCurrentWeekStart((prev) => addDays(prev, -7));
  };

  const handleNextWeek = () => {
    setCurrentWeekStart((prev) => addDays(prev, 7));
  };

  const handleSave = async () => {
    try {
      await axios.post('/api/saveSchedules', { scheduleData });
      toast.success('Schedules saved successfully!');
    } catch (error) {
      console.error('Error saving schedules:', error);
      toast.error('Failed to save schedules.');
    }
  };

  return (
    <div className={styles.pageRoot}>
      <div className={styles.pageContent}>
        <Tabs
          tabs={[
            { label: 'Instructions', href: '/instructions' },
            { label: 'Shift Data', href: '/shiftData' },
            { label: 'Daily Roster', href: '/dailyRoster' },
            { label: 'Zoning Map', href: '/zoning' },
            { label: 'Shift Summary', href: '/shiftSummary' },
            { label: 'Schedules', href: '/schedules' },
          ]}
        />

        <button onClick={handleSave} className={styles.saveButton}>
          Save Schedules
        </button>

        <div className={styles.scheduleContainer}>
          <h2 className={styles.weeklyScheduleTitle}>Weekly Schedule Template</h2>

          <div className={styles.weekDisplay}>
            Week of {toISODate(currentWeekStart)}
          </div>

          <div className={styles.dateSelector}>
            <button onClick={handlePrevWeek}>◀</button>
            <div className={styles.dateBox}>{formatDate(currentWeekStart)}</div>
            <button onClick={handleNextWeek}>▶</button>
          </div>

          <button onClick={handleSave} className={styles.saveTemplateButton}>
            Save Template
          </button>
        </div>
      </div>
    </div>
  );
}
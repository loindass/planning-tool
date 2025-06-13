// components/Tabs.js
import { useState } from 'react';
import { useRouter } from 'next/router';
import Link from 'next/link';
import styles from './Tabs.module.css';

const tabData = [
  { label: 'Instructions', href: '/instructions' },
  { label: 'Shift Data', href: '/shift-data' },
  { label: 'Daily Roster', href: '/roster' },
  { label: 'Daily Assignments', href: '/shift-assignments' },
  { label: 'Grocery Heat Map', href: '/grocery-heat-map' },
  { label: 'Shift Summary', href: '/shift-summary' },
  { label: 'Schedules', href: '/headcount' },
];

// --- MODIFICATION: Added configs for the new pages with save buttons ---
const pageSaveConfigs = {
  '/roster': {
    propName: 'onSaveRoster',
    buttonText: 'Save Roster',
  },
  '/shift-data': {
    propName: 'onSaveShiftData',
    buttonText: 'Save Shift Data',
  },
  '/shift-assignments': {
    propName: 'onSaveAssignments',
    buttonText: 'Save Assignments',
  },
  // New entry for Grocery Heat Map
  '/grocery-heat-map': {
    propName: 'onSaveHeatMap',
    buttonText: 'Save Heat Map',
  },
  // New entry for Shift Summary
  '/shift-summary': {
    propName: 'onSaveShiftSummary',
    buttonText: 'Save Shift Summary',
  },
};

// The component accepts all potential save props
export default function Tabs(props) {
  const router = useRouter();
  const [hoveredTab, setHoveredTab] = useState(null);

  // Look up the config for the current page
  const currentConfig = pageSaveConfigs[router.pathname];
  const onSave = currentConfig ? props[currentConfig.propName] : null;

  return (
    <nav className={styles.nav}>
      <ul className={styles.navList}>
        {tabData.map(({ label, href }, idx) => {
          const isActive = router.pathname === href;
          return (
            <li key={href} className={styles.navItem}>
              <Link href={href}>
                <div
                  className={`${styles.tabButton} ${isActive ? styles.tabButtonActive : ''}`}
                  onMouseEnter={() => setHoveredTab(idx)}
                  onMouseLeave={() => setHoveredTab(null)}
                >
                  {label}
                </div>
              </Link>
            </li>
          );
        })}
      </ul>

      {/* A single, dynamic block to render the correct button */}
      {currentConfig && onSave && (
        <button onClick={onSave} className={styles.saveRosterButton}>
          {currentConfig.buttonText}
        </button>
      )}
    </nav>
  );
}
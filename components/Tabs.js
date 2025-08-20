// components/Tabs.jsx
import React, { useState } from 'react'; // useEffect is not directly used in this snippet, but common
import Link from 'next/link';
import { useRouter } from 'next/router';
import styles from './Tabs.module.css'; // Assuming you have a Tabs.module.css for its styles

const tabData = [
  { label: 'Instructions', href: '/instructions' },
  { label: 'Shift Data', href: '/shift-data' },
  { label: 'Daily Roster', href: '/roster' },
  { label: 'Daily Assignments', href: '/shift-assignments' },
  { label: 'Grocery Heat Map', href: '/grocery-heat-map' },
  { label: 'Shift Summary', href: '/shift-summary' },
  { label: 'Schedules', href: '/schedules' }
];

const pageSaveConfigs = {
  '/roster': { propName: 'onSaveRoster', buttonText: 'Save Roster' },
  '/shift-data': {
    propName: 'onSaveShiftData',
    buttonText: 'Save Shift Data',
    resetProp: 'onResetShiftData' // This tells Tabs to look for onResetShiftData prop
  },
  '/shift-assignments': { propName: 'onSaveAssignments', buttonText: 'Save Assignments' },
  '/grocery-heat-map': { propName: 'onSaveHeatMap', buttonText: 'Save Heat Map' },
  '/schedules': { propName: 'onSaveSchedule', buttonText: 'Save Schedules' },
  '/shift-summary': { propName: 'onSaveShiftSummary', buttonText: 'Save Shift Summary' }
};

export default function Tabs(props) {
  const router = useRouter();
  const [hoveredTab, setHoveredTab] = useState(null); // Keep if you use it for hover effects

  const currentConfig = pageSaveConfigs[router.pathname];
  const onSave = currentConfig ? props[currentConfig.propName] : null;
  const buttonText = currentConfig?.buttonText || 'Save';
  const onReset = currentConfig?.resetProp ? props[currentConfig.resetProp] : null; // Get the reset prop

  return (
    <nav className={styles.nav}>
      <ul className={styles.navList}>
        {tabData.map(({ label, href }, index) => {
          const isActive = router.pathname === href;
          return (
            <li key={href} className={styles.navItem}>
              <Link href={href} legacyBehavior>
                <div
                  className={`${styles.tabButton} ${isActive ? styles.tabButtonActive : ''}`}
                  onMouseEnter={() => setHoveredTab(index)}
                  onMouseLeave={() => setHoveredTab(null)}
                >
                  {label}
                </div>
              </Link>
            </li>
          );
        })}
      </ul>
      {(onSave || onReset) && ( // Only show the div if there's a save or reset button to display
        (<div style={{ display: 'flex', gap: '0.5rem' }}>
          {onSave && (
            <button onClick={onSave} className={styles.saveRosterButton}>
              {buttonText}
            </button>
          )}
          {onReset && ( // Conditionally render the Reset button
            (<button
              onClick={onReset}
              className={styles.saveRosterButton} // Reusing button style
              style={{ backgroundColor: '#c62828' }} // Specific style for reset button
            >Reset
                          </button>)
          )}
        </div>)
      )}
    </nav>
  );
}
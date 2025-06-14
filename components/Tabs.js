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
  { label: 'Schedules', href: '/schedules' }
];

const pageSaveConfigs = {
  '/roster': { propName: 'onSaveRoster', buttonText: 'Save Roster' },
  '/shift-data': { propName: 'onSaveShiftData', buttonText: 'Save Shift Data' },
  '/shift-assignments': { propName: 'onSaveAssignments', buttonText: 'Save Assignments' },
  '/grocery-heat-map': { propName: 'onSaveHeatMap', buttonText: 'Save Heat Map' },
  '/schedules': { propName: 'onSaveSchedule', buttonText: 'Save Template' },
  '/shift-summary': { propName: 'onSaveShiftSummary', buttonText: 'Save Shift Summary' }
};

export default function Tabs(props) {
  const router = useRouter();
  const [hoveredTab, setHoveredTab] = useState(null);

  const currentConfig = pageSaveConfigs[router.pathname];
  const onSave = currentConfig ? props[currentConfig.propName] : null;
  const buttonText = currentConfig?.buttonText || 'Save';

  return (
    <nav className={styles.nav}>
      <ul className={styles.navList}>
        {tabData.map(({ label, href }, index) => {
          const isActive = router.pathname === href;
          return (
            <li key={href} className={styles.navItem}>
              <Link href={href}>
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

      {onSave && (
        <button onClick={onSave} className={styles.saveRosterButton}>
          {buttonText}
        </button>
      )}
    </nav>
  );
}

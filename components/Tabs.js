// components/Tabs.js
import React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import styles from './Tabs.module.css';

const tabData = [
  { label: 'Instructions',      href: '/instructions' },
  { label: 'Shift Data',        href: '/shift-data' },
  { label: 'Daily Roster',      href: '/roster' },
  { label: 'Daily Assignments', href: '/shift-assignments' },
  { label: 'Grocery Heat Map',  href: '/grocery-heat-map' },
  { label: 'Zoning Map',        href: '/zoning' },
  { label: 'Shift Summary',     href: '/shift-summary' },
  { label: 'Schedules',         href: '/schedules' },
];

const pageSaveConfigs = {
  '/roster':            { propName: 'onSaveRoster',       buttonText: 'Save Roster' },
  '/shift-data':        { propName: 'onSaveShiftData',    buttonText: 'Save Shift Data', resetProp: 'onResetShiftData' },
  '/shift-assignments': { propName: 'onSaveAssignments',  buttonText: 'Save Assignments' },
  '/grocery-heat-map':  { propName: 'onSaveHeatMap',      buttonText: 'Save Heat Map' },
  '/zoning':            { propName: 'onSaveZoning',       buttonText: 'Save Zoning Map' },
  '/schedules':         { propName: 'onSaveSchedule',     buttonText: 'Save Schedules' },
  '/shift-summary':     { propName: 'onSaveShiftSummary', buttonText: 'Save Shift Summary' },
};

export default function Tabs(props) {
  const router = useRouter();

  const dateQ =
    typeof router.query.date === 'string' && router.query.date
      ? `?date=${encodeURIComponent(router.query.date)}`
      : '';

  const currentConfig = pageSaveConfigs[router.pathname];
  const onSave     = currentConfig ? props[currentConfig.propName] : null;
  const onReset    = currentConfig?.resetProp ? props[currentConfig.resetProp] : null;
  const buttonText = currentConfig?.buttonText || 'Save';

  return (
    // Outer wrapper ensures the bar spans the viewport consistently
    <div className={styles.navWrapper}>
      <nav className={styles.nav} role="navigation" aria-label="Primary">
        <div className={styles.inner}>
          <ul className={styles.navList}>
            {tabData.map(({ label, href }) => {
              const isActive = router.pathname === href;
              return (
                <li key={href} className={styles.navItem}>
                  <Link
                    href={`${href}${dateQ}`}
                    className={`${styles.tabButton} ${isActive ? styles.tabButtonActive : ''}`}
                  >
                    {label}
                  </Link>
                </li>
              );
            })}
          </ul>

          {(onSave || onReset) && (
            <div className={styles.actions}>
              {onSave && (
                <button onClick={onSave} className={styles.saveRosterButton}>
                  {buttonText}
                </button>
              )}
              {onReset && (
                <button
                  onClick={onReset}
                  className={`${styles.saveRosterButton} ${styles.resetButton}`}
                >
                  Reset
                </button>
              )}
            </div>
          )}
        </div>
      </nav>
    </div>
  );
}

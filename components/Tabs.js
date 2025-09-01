// components/Tabs.js
import React from "react";
import Link from "next/link";
import { useRouter } from "next/router";
import styles from "./Tabs.module.css";

const tabData = [
  { label: "Instructions",      href: "/instructions" },
  { label: "Shift Data",        href: "/shift-data" },
  { label: "Daily Roster",      href: "/roster" },
  { label: "Daily Assignments", href: "/shift-assignments" },
  { label: "Grocery Heat Map",  href: "/grocery-heat-map" },
  { label: "Shift Summary",     href: "/shift-summary" },
  { label: "Schedules",         href: "/schedules" },
];

const pageSaveConfigs = {
  "/roster":            { propName: "onSaveRoster",        buttonText: "Save Roster" },
  "/shift-data":        { propName: "onSaveShiftData",     buttonText: "Save Shift Data", resetProp: "onResetShiftData" },
  "/shift-assignments": { propName: "onSaveAssignments",   buttonText: "Save Assignments" },
  "/grocery-heat-map":  { propName: "onSaveHeatMap",       buttonText: "Save Heat Map" },
  "/schedules":         { propName: "onSaveSchedule",      buttonText: "Save Schedules" },
  "/shift-summary":     { propName: "onSaveShiftSummary",  buttonText: "Save Shift Summary" },
};

export default function Tabs(props) {
  const router = useRouter();

  // carry ?date= across tabs if present
  const dateQ =
    typeof router.query.date === "string" && router.query.date
      ? `?date=${encodeURIComponent(router.query.date)}`
      : "";

  const current = pageSaveConfigs[router.pathname];
  const onSave     = current ? props[current.propName] : null;
  const onReset    = current?.resetProp ? props[current.resetProp] : null;
  const buttonText = current?.buttonText || "Save";

  return (
    <nav className={styles.nav}>
      {/* scrollable, single-line tab row */}
      <div className={styles.tabsScroller}>
        <ul className={styles.navList}>
          {tabData.map(({ label, href }) => {
            const isActive = router.pathname === href;
            return (
              <li key={href} className={styles.navItem}>
                <Link
                  href={`${href}${dateQ}`}
                  className={`${styles.tabButton} ${isActive ? styles.tabButtonActive : ""}`}
                >
                  {label}
                </Link>
              </li>
            );
          })}
        </ul>
      </div>

      {/* actions pinned at right, never wrap */}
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
    </nav>
  );
}

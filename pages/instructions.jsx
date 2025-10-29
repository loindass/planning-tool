// pages/instructions.jsx
import React from 'react';
import Image from 'next/image';
import Tabs from '../components/Tabs';
import styles from './Instructions.module.css';

export default function Instructions() {
  return (
    <div className="pageContainer">
      <Tabs />
      <div className={styles.pageWrapper}>
        <header className={styles.pageHeader}>
          <h1 className={styles.pageTitle}>Shift Planning Tool Instructions</h1>
          <p className={styles.pageSubtitle}>
            Use this guide to record workload inputs, align staffing resources, and standardize shift reporting across all dashboard modules. Each step outlines the data flow process; ensuring consistent input validation, accurate workload forecasting, and clear communication of shift-level metrics throughout the system.
          </p>
        </header>

        <section className={`sectionCard ${styles.section}`}>
          <h2 className={styles.sectionTitle}>Purpose of the Shift Planning Tool</h2>
          <p className={styles.sectionDescription}>
            The Shift Planning Tool is designed to complement, not replace, existing tools like Sidekick. Its primary purpose is to provide a high-level overview of overnight operations, support effective next-day planning, and serve as a concise post-shift summary. By centralizing key data points and decision inputs, it helps leadership teams quickly assess performance, identify coverage gaps, and communicate critical information with clarity and consistency.
          </p>
        </section>

        <section className={`sectionCard ${styles.section}`}>
          <h2 className={styles.sectionTitle}>Step 1: Shift Data Tab</h2>
          <ul className={styles.instructionList}>
            <li>Enter the total number of cases and break cases for each department in the yellow fields.</li>
            <li>Data can be pulled from the &ldquo;Case Visibility Tool&rdquo; &rarr; &ldquo;Cases by Department&rdquo; section.</li>
            <li>Hours are automatically calculated and displayed in the right column.</li>
            <li>Default CPH is 70, but it can be adjusted manually if needed.</li>
            <li>
              Once complete, click <strong>Save Shift Data</strong>.
            </li>
          </ul>
          <div className={styles.imageRow}>
            <div className={styles.imageWrapper}>
              <Image
                src="/images/instructions/step1.1.png"
                alt="Step 1 Workload Breakdown"
                width={800}
                height={500}
                sizes="(max-width: 768px) 100vw, 50vw"
                className={styles.stepImage}
              />
            </div>
            <div className={styles.imageWrapper}>
              <Image
                src="/images/instructions/step1.2.png"
                alt="Step 1 Save Button"
                width={300}
                height={100}
                sizes="(max-width: 768px) 100vw, 30vw"
                className={styles.stepImage}
              />
            </div>
          </div>
        </section>

        <section className={`sectionCard ${styles.section}`}>
          <h2 className={styles.sectionTitle}>Step 2: Load Schedule into the Daily Roster</h2>
          <ul className={styles.instructionList}>
            <li>Unlock the table to allow editing.</li>
            <li>
              Click <strong>Load Roster</strong> to import the scheduled associates for the day.
            </li>
            <li>
              Use <strong>Add Overnight Associate</strong> to manually add newly onboarded team members.
            </li>
            <li>The graph at the top displays headcount trends by day.</li>
            <li>
              Once finalized, click <strong>Lock</strong> and then <strong>Save Template</strong>.
            </li>
          </ul>
          <div className={styles.imageRow}>
            <div className={styles.imageWrapper}>
              <Image
                src="/images/instructions/step2.1.png"
                alt="Step 2 Roster Actions"
                width={800}
                height={150}
                sizes="(max-width: 768px) 100vw, 50vw"
                className={styles.stepImage}
              />
            </div>
            <div className={styles.imageWrapper}>
              <Image
                src="/images/instructions/step2.2.png"
                alt="Step 2 Save Template"
                width={300}
                height={100}
                sizes="(max-width: 768px) 100vw, 30vw"
                className={styles.stepImage}
              />
            </div>
          </div>
        </section>

        <section className={`sectionCard ${styles.section}`}>
          <h2 className={styles.sectionTitle}>Step 3: Daily Roster</h2>
          <ul className={styles.instructionList}>
            <li>Review or adjust the current day&apos;s roster.</li>
            <li>Modify hours using Early In, Call Out / Non-Stocking Hours, or Learning Curve checkboxes.</li>
            <li>
              Learning Curves apply to new hires:
              <ul className={styles.nestedList}>
                <li>LC1 = Week 1 (65%)</li>
                <li>LC2 = Week 2 (75%)</li>
                <li>LC3 = Week 3 (85%)</li>
                <li>LC4 = Week 4 (95%)</li>
              </ul>
            </li>
            <li>
              Click <strong>Save Roster</strong> to continue.
            </li>
          </ul>
          <div className={styles.imageRow}>
            <div className={styles.imageWrapper}>
              <Image
                src="/images/instructions/step3.1.png"
                alt="Step 3 Daily Roster"
                width={800}
                height={400}
                sizes="(max-width: 768px) 100vw, 50vw"
                className={styles.stepImage}
              />
            </div>
            <div className={styles.imageWrapper}>
              <Image
                src="/images/instructions/step3.2.png"
                alt="Step 3 Save Roster"
                width={300}
                height={100}
                sizes="(max-width: 768px) 100vw, 30vw"
                className={styles.stepImage}
              />
            </div>
          </div>
        </section>

        <section className={`sectionCard ${styles.section}`}>
          <h2 className={styles.sectionTitle}>Step 4: Daily Assignments</h2>
          <ul className={styles.instructionList}>
            <li>Associates from the Daily Roster are automatically imported.</li>
            <li>Select primary, secondary, and tertiary assignments for each associate.</li>
            <li>Any associate assigned to &ldquo;Foods&rdquo; will appear on the Grocery Heat Map page.</li>
            <li>
              When finished, click <strong>Save Assignments</strong>.
            </li>
          </ul>
          <div className={styles.imageRow}>
            <div className={styles.imageWrapper}>
              <Image
                src="/images/instructions/step4.1.png"
                alt="Step 4 Daily Assignments"
                width={800}
                height={300}
                sizes="(max-width: 768px) 100vw, 50vw"
                className={styles.stepImage}
              />
            </div>
            <div className={styles.imageWrapper}>
              <Image
                src="/images/instructions/step4.2.png"
                alt="Step 4 Save Assignments"
                width={300}
                height={100}
                sizes="(max-width: 768px) 100vw, 30vw"
                className={styles.stepImage}
              />
            </div>
          </div>
        </section>

        <section className={`sectionCard ${styles.section}`}>
          <h2 className={styles.sectionTitle}>Step 5: Grocery Heat Map</h2>
          <ul className={styles.instructionList}>
            <li>Enter the number of cases by aisle.</li>
            <li>Case data is available from the &ldquo;Case Visibility Tool&rdquo; &rarr; &ldquo;Food/Cons Cases by Aisle&rdquo;.</li>
            <li>Select an associate for each aisle.</li>
            <li>
              Click <strong>Save Heat Map</strong> once done.
            </li>
          </ul>
          <div className={styles.imageRow}>
            <div className={styles.imageWrapper}>
              <Image
                src="/images/instructions/step5.1.png"
                alt="Step 5 Heat Map"
                width={800}
                height={300}
                sizes="(max-width: 768px) 100vw, 50vw"
                className={styles.stepImage}
              />
            </div>
            <div className={styles.imageWrapper}>
              <Image
                src="/images/instructions/step5.2.png"
                alt="Step 5 Save Heat Map"
                width={300}
                height={100}
                sizes="(max-width: 768px) 100vw, 30vw"
                className={styles.stepImage}
              />
            </div>
          </div>
        </section>

        <section className={`sectionCard ${styles.section}`}>
          <h2 className={styles.sectionTitle}>Step 6: Shift Summary</h2>
          <ul className={styles.instructionList}>
            <li>Use the dropdown to select departments not worked and add them to the list.</li>
            <li>Manually enter values in yellow fields such as Hours PVA, Call Out %, and Ulearns Completed.</li>
            <li>Fill out shift notes under Wins, Opportunities, Barriers, and Notes.</li>
            <li>
              Click <strong>Email Shift Summary</strong> to draft an email using your default client.
            </li>
            <li>
              Click <strong>Save Shift Summary</strong> to store your input.
            </li>
          </ul>
          <div className={styles.imageRow}>
            <div className={styles.imageWrapper}>
              <Image
                src="/images/instructions/step6.1ng.png"
                alt="Step 6 Summary Fields"
                width={800}
                height={400}
                sizes="(max-width: 768px) 100vw, 50vw"
                className={styles.stepImage}
              />
            </div>
            <div className={styles.imageWrapper}>
              <Image
                src="/images/instructions/step6.2png.png"
                alt="Step 6 Save and Email"
                width={400}
                height={150}
                sizes="(max-width: 768px) 100vw, 30vw"
                className={styles.stepImage}
              />
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}

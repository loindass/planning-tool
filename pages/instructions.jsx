// pages/instructions.jsx
import React from 'react';
import Image from 'next/image'; // Import Next.js Image component for optimization
import Tabs from '../components/Tabs'; // Ensure this is imported and path is correct
import styles from './Instructions.module.css'; // Your CSS Module

export default function Instructions() {
  return (
    // The main container will now use the styles.instructionsContainer from your CSS module
    <div className={styles.instructionsContainer}>
      {/* --- ADDED: Tabs Component --- */}
      <Tabs /> 

      {/* --- REMOVED: "Back to Previous Page" button --- */}

      <h1 className={styles.pageTitle}>Shift Planning Tool Instructions</h1>

      {/* Example Section 1: Shift Summary - Top Section */}
      <section className={styles.instructionSection}>
        <h2 className={styles.sectionTitle}>Shift Summary</h2>
        <p className={styles.sectionDescription}>
          This section explains the main components of the Shift Summary page.
          All fields with a light green background are automatically calculated based on your inputs from the Daily Roster and Daily Assignments pages.
          Yellow fields are for manual data entry.
        </p>
        <div className={styles.imageContainer}>
          <Image
            src="/images/instructions/shift-summary-hours.png" // Adjust path to your actual image
            alt="Shift Summary Top Section Instructions"
            width={800} // Set width based on your image dimensions
            height={400} // Set height based on your image dimensions
            layout="responsive" // Makes image responsive while maintaining aspect ratio
          />
        </div>
        <p className={styles.imageCaption}>
          *Image showing Total Associate Hours, Total Work Load Hours, and Associate Hours to Work Load.*
        </p>
      </section>

      {/* Example Section 2: Shift Summary - Departments Not Worked */}
      <section className={styles.instructionSection}>
        <h2 className={styles.sectionTitle}>Departments Not Worked</h2>
        <p className={styles.sectionDescription}>
          Use this area to indicate any departments that did not have associate coverage during the shift.
          Select departments from the dropdown list and click 'Add Department' to include them in the summary.
        </p>
        <div className={styles.imageContainer}>
          <Image
            src="/images/instructions/shift-summary-departments.png" // Adjust path to your actual image
            alt="Departments Not Worked Instructions"
            width={600}
            height={300}
            layout="responsive"
          />
        </div>
        <p className={styles.imageCaption}>
          *Image showing the 'Departments Not Worked' list and dropdown.*
        </p>
      </section>

      {/* Example Section 3: Shift Summary - Metrics and Notes */}
      <section className={styles.instructionSection}>
        <h2 className={styles.sectionTitle}>Metrics and Shift Notes</h2>
        <p className={styles.sectionDescription}>
          Manually enter key operational metrics and detailed shift notes in the designated yellow fields.
          The 'Shift Notes' section is divided into 'Wins', 'Opportunities', 'Barriers', and general 'Notes'.
        </p>
        <div className={styles.imageContainer}>
          <Image
            src="/images/instructions/shift-summary-metrics-notes.png" // Adjust path to your actual image
            alt="Metrics and Shift Notes Instructions"
            width={800}
            height={450}
            layout="responsive"
          />
        </div>
        <p className={styles.imageCaption}>
          *Image showing the Hours PVA, Call Out %, Total Volume, Ulearns Completed, and Shift Notes fields.*
        </p>
      </section>
      
      {/* Example Section 4: Email Shift Summary */}
      <section className={styles.instructionSection}>
        <h2 className={styles.sectionTitle}>Email Shift Summary</h2>
        <p className={styles.sectionDescription}>
          Click the 'Email Shift Summary' button to automatically open your default email client with a pre-filled subject and a formatted text summary of your shift data.
        </p>
        <div className={styles.imageContainer}>
          <Image
            src="/images/instructions/email-button.png" // Adjust path to your actual image (just the button)
            alt="Email Shift Summary Button Instructions"
            width={200}
            height={70}
            layout="responsive"
          />
        </div>
        <p className={styles.imageCaption}>
          *Image showing the 'Email Shift Summary' button.*
        </p>
      </section>

      {/* Add more sections here following the same pattern for other pages/features */}
      <section className={styles.instructionSection}>
        <h2 className={styles.sectionTitle}>Daily Roster Page</h2>
        <p className={styles.sectionDescription}>
          (You'll add content and images here when you build this page).
        </p>
         <div className={styles.imageContainer}>
            <Image
                src="/images/instructions/roster-page-example.png" // Placeholder image for now
                alt="Daily Roster Page Screenshot"
                width={800}
                height={400}
                layout="responsive"
            />
        </div>
        <p className={styles.imageCaption}>
            *Example of the Daily Roster page interface.*
        </p>
      </section>

      <section className={styles.instructionSection}>
        <h2 className={styles.sectionTitle}>Important Notes</h2>
        <ul className={styles.bulletList}>
            <li>Always ensure data accuracy.</li>
            <li>Contact IT for technical issues.</li>
            <li>Regularly check for updates to this tool.</li>
        </ul>
      </section>

    </div>
  );
}
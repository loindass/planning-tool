// pages/shift-summary.jsx
import React from 'react';
import Tabs from '../components/Tabs';
import BackButton from '../components/BackButton';

export default function ShiftSummaryPage() {
  return (
    <>
      <Tabs />
      <div style={{ padding: '1rem' }}>
        {/* Back button goes here */}
        <BackButton label="← Back to Previous Page" />

        {/* Summary content */}
        <h2 className="text-xl font-bold text-blue-700 mb-4">Shift Summary</h2>
        <p>This page will show calculated summaries of all shift data.</p>
        {/* You can add visual summaries, graphs, or totals here */}
      </div>
    </>
  );
}

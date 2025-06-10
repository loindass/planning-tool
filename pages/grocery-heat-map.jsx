// pages/grocery-heat-map.jsx

import React, { useState } from 'react';
import Tabs from '../components/Tabs';       // <-- your shared tab bar
import BackButton from '../components/BackButton';

// 1) ROSTER SECTION
function RosterSection() {
  const [roster, setRoster] = useState([
    { name: 'Jane Doe', finalHours: 6 /* … */ },
  ]);

  // … your roster logic (checkbox handlers, etc) …

  return (
    <div className="bg-white p-4 shadow-md rounded mb-6">
      <h2 className="text-xl font-bold mb-4 text-blue-700">Roster</h2>
      <p>(Roster UI goes here)</p>
    </div>
  );
}

// 2) GROCERY HEAT MAP SECTION
function GroceryHeatMapSection() {
  const [lanes, setLanes] = useState([
    { laneNumber: 1, aisles: ['A1','A6'], cph:47, /* … */ },
    { laneNumber: 2, aisles: ['A8','A9'], cph:47, /* … */ },
  ]);

  // … your heat-map logic (case totals, etc) …

  return (
    <div className="bg-white p-4 shadow-md rounded">
      <h2 className="text-xl font-bold mb-4 text-blue-700">Grocery Heat Map</h2>
      <p>(Grocery Heat Map table UI goes here)</p>
    </div>
  );
}

// 3) Page entrypoint – this is what Next.js will render at /grocery-heat-map
export default function GroceryHeatMapPage() {
  return (
    <div className="p-4">
      {/*  A: Shared tab bar across all pages */}
      <Tabs />

      {/*  B: Optional “Back” button */}
      <BackButton label="← Back to Previous Page" />

      {/*  C: Your two custom sections */}
      <RosterSection />
      <GroceryHeatMapSection />
    </div>
  );
}

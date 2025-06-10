// pages/shift-data.jsx
import React, { useState } from 'react';
import { useRouter } from 'next/router';
import Tabs from '../components/Tabs';

// ShiftDataPage component renders inputs and calculations for workload vs associate hours
export default function ShiftDataPage() {
  const router = useRouter();

  // Controlled inputs for workload hours
  const [foodConsumablesHours, setFoodConsumablesHours] = useState(0);
  const [generalMerchHours, setGeneralMerchHours] = useState(0);

  // Compute derived state: total workload
  const totalWorkLoadHours = foodConsumablesHours + generalMerchHours;

  // Controlled input for total associate hours (can be fetched from Roster)
  const [totalAssociateHours, setTotalAssociateHours] = useState(0);

  // Compute difference between associate capacity and workload
  const associateHoursToWorkLoad = totalAssociateHours - totalWorkLoadHours;

  // Reset all input fields to zero
  const resetData = () => {
    setFoodConsumablesHours(0);
    setGeneralMerchHours(0);
    setTotalAssociateHours(0);
  };

  // Save handler (placeholder for API call or localStorage)
  const saveData = () => {
    // TODO: implement actual save logic
    alert('Shift Data saved!');
  };

  return (
    <div className="p-4 bg-white shadow-md rounded">
      {/* Navigation tabs */}
      <Tabs />

      {/* Back button to previous page */}
      <button
        onClick={() => router.back()}
        className="mt-4 mb-4 px-3 py-1 bg-blue-600 text-white rounded hover:bg-blue-700"
      >
        ← Back to Previous Page
      </button>

      {/* Page heading */}
      <h2 className="text-xl font-bold mb-4 text-blue-700">Shift Data</h2>

      {/* Workload input fields */}
      <div className="grid grid-cols-2 gap-4 mb-6">
        <div>
          <label className="block font-medium">Food &amp; Consumables Hours</label>
          <input
            type="number"
            className="mt-1 w-full border p-2 bg-yellow-100"
            value={foodConsumablesHours}
            onChange={e => setFoodConsumablesHours(Number(e.target.value))}
          />
        </div>
        <div>
          <label className="block font-medium">General Merch Hours</label>
          <input
            type="number"
            className="mt-1 w-full border p-2 bg-yellow-100"
            value={generalMerchHours}
            onChange={e => setGeneralMerchHours(Number(e.target.value))}
          />
        </div>
      </div>

      {/* Associate hours vs workload calculations */}
      <div className="grid grid-cols-3 gap-4 mb-6">
        <div>
          <label className="block font-medium">Total Associate Hours</label>
          <input
            type="number"
            className="mt-1 w-full border p-2 bg-blue-100"
            value={totalAssociateHours}
            onChange={e => setTotalAssociateHours(Number(e.target.value))}
          />
        </div>
        <div>
          <label className="block font-medium">Total Workload Hours</label>
          <input
            type="number"
            className="mt-1 w-full border p-2 bg-blue-100"
            value={totalWorkLoadHours}
            disabled
          />
        </div>
        <div>
          <label className="block font-medium">Assoc. Hours – Workload</label>
          <input
            type="number"
            className="mt-1 w-full border p-2 bg-blue-100"
            value={associateHoursToWorkLoad}
            disabled
            style={{ color: associateHoursToWorkLoad < 0 ? 'red' : 'green' }}
          />
        </div>
      </div>

      {/* Action buttons: Reset and Save */}
      <div className="flex gap-4">
        <button
          onClick={resetData}
          className="px-4 py-2 bg-red-500 text-white rounded hover:bg-red-600"
        >
          Reset
        </button>
        <button
          onClick={saveData}
          className="px-4 py-2 bg-green-500 text-white rounded hover:bg-green-600"
        >
          Save
        </button>
      </div>
    </div>
  );
}

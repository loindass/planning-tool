// pages/roster.jsx
import React, { useState } from 'react';
import { useRouter } from 'next/router';
import Tabs from '../components/Tabs';

// RosterPage component to manage and display associate hours
export default function RosterPage() {
  const router = useRouter();
  const baseHours = 6;

  // State: list of associates with their checkboxes and final hours
  const [roster, setRoster] = useState([
    {
      name: '',
      earlyIn8: false,
      earlyIn830: false,
      earlyIn9: false,
      callOut: false,
      lc1: false,
      lc2: false,
      lc3: false,
      lc4: false,
      finalHours: baseHours,
    },
  ]);

  // Compute final hours based on which checkboxes are checked
  const calculateHours = (assoc) => {
    let hours = baseHours;
    if (assoc.earlyIn8)   hours += 2;
    if (assoc.earlyIn830) hours += 1.5;
    if (assoc.earlyIn9)   hours += 1;
    if (assoc.callOut)    hours -= baseHours;
    if (assoc.lc1)        hours -= 2.1;
    if (assoc.lc2)        hours -= 1.5;
    if (assoc.lc3)        hours -= 0.9;
    if (assoc.lc4)        hours -= 0.3;
    return hours;
  };

  // Handler to toggle a checkbox and recalc hours
  const handleCheckboxChange = (idx, field, checked) => {
    const copy = [...roster];
    copy[idx][field] = checked;
    copy[idx].finalHours = calculateHours(copy[idx]);
    setRoster(copy);
  };

  // Add and remove rows
  const addAssociate = () =>
    setRoster([
      ...roster,
      { name: '', earlyIn8: false, earlyIn830: false, earlyIn9: false, callOut: false, lc1: false, lc2: false, lc3: false, lc4: false, finalHours: baseHours },
    ]);
  const removeAssociate = (idx) =>
    setRoster(roster.filter((_, i) => i !== idx));

  // Totals for summary
  const totalCount = roster.length;
  const extraHours = roster.reduce((sum, a) => sum + (a.finalHours - baseHours), 0);
  const finalTotal = totalCount * baseHours - extraHours;

  return (
    <div className="p-4 bg-white shadow-md rounded">
      {/* Shared tab bar */}
      <Tabs />

      {/* Back button */}
      <button
        onClick={() => router.back()}
        className="mb-4 px-3 py-1 bg-blue-600 text-white rounded hover:bg-blue-700"
      >
        ← Back to Previous Page
      </button>

      {/* Page header */}
      <h2 className="text-xl font-bold mb-4 text-blue-700">Roster</h2>

      {/* Data table */}
      <table className="min-w-full border-collapse mb-4">
        <thead>
          <tr className="bg-gray-200">
            <th className="border p-2">Name</th>
            <th className="border p-2">Early 8:00</th>
            <th className="border p-2">Early 8:30</th>
            <th className="border p-2">Early 9:00</th>
            <th className="border p-2">Call Out</th>
            <th className="border p-2">LC1</th>
            <th className="border p-2">LC2</th>
            <th className="border p-2">LC3</th>
            <th className="border p-2">LC4</th>
            <th className="border p-2">Final Hours</th>
            <th className="border p-2">Actions</th>
          </tr>
        </thead>
        <tbody>
          {roster.map((assoc, idx) => (
            <tr key={idx} className={idx % 2 ? 'bg-white' : 'bg-gray-50'}>
              <td className="border p-2 bg-yellow-100">
                <input
                  type="text"
                  className="border p-1 w-full"
                  value={assoc.name}
                  onChange={(e) => handleCheckboxChange(idx, 'name', e.target.value)}
                />
              </td>
              {['earlyIn8','earlyIn830','earlyIn9','callOut','lc1','lc2','lc3','lc4'].map((field) => (
                <td key={field} className="border p-2 bg-yellow-100 text-center">
                  <input
                    type="checkbox"
                    checked={assoc[field]}
                    onChange={(e) => handleCheckboxChange(idx, field, e.target.checked)}
                  />
                </td>
              ))}
              <td className="border p-2 bg-blue-100 text-center">{assoc.finalHours.toFixed(2)}</td>
              <td className="border p-2 text-center">
                <button onClick={() => removeAssociate(idx)} className="px-2 py-1 bg-red-500 text-white rounded">
                  Remove
                </button>
              </td>
            </tr>
          ))}
          <tr>
            <td colSpan={11} className="text-center p-2">
              <button onClick={addAssociate} className="px-4 py-2 bg-blue-600 text-white rounded">
                + Add Associate
              </button>
            </td>
          </tr>
        </tbody>
      </table>

      {/* Totals summary */}
      <div className="space-y-1">
        <p><strong>Total Count:</strong> {totalCount}</p>
        <p><strong>Associate Extra Hours:</strong> {extraHours.toFixed(2)}</p>
        <p><strong>Final Total Hours:</strong> {finalTotal.toFixed(2)}</p>
      </div>
    </div>
  );
}

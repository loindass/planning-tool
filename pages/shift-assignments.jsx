// pages/shift-assignments.jsx
import React, { useState } from 'react';
import { useRouter } from 'next/router';
import Tabs from '../components/Tabs';
import BackButton from '../components/BackButton';

export default function ShiftAssignments() {
  const router = useRouter();

  const [assignments, setAssignments] = useState([
    { associateName: 'John Doe', assignment1: '', assignment2: '', assignment3: '' },
  ]);

const departments = [
  'Foods',
  'Liquids',
  'Frozen',
  'Dairy',
  '97 Wall',
  'Infants',
  'Pets',
  'Chem',
  'Paper',
  'Toys',
  'Auto',
  'Hardware',
  'Sporting',
  'Auto/Hardware',
  'Lawn and Garden',
  'Seasonal',
  'HBA',
  'Cosmetics',
  'OTC',
  'Apparel',
  'Housewares',
  'Middle',
  'Clean Up',
  'Seasonal Candy',
  'Candy Aisle',
  'Backroom'
];
  
  const addRow = () => {
    setAssignments(prev => [
      ...prev,
      { associateName: '', assignment1: '', assignment2: '', assignment3: '' },
    ]);
  };

  const removeRow = (idx) => {
    setAssignments(prev => prev.filter((_, i) => i !== idx));
  };

  const handleChange = (idx, field, val) => {
    const updated = [...assignments];
    updated[idx][field] = val;
    setAssignments(updated);
  };

  return (
    <>
      <Tabs />
      <div className="p-4">
        <BackButton label="← Back to Previous Page" />
        <h2 className="text-xl font-bold text-blue-700 mb-4">Shift Assignments</h2>

        <table className="min-w-full border-collapse mb-4">
          <thead>
            <tr className="bg-gray-200">
              <th className="border p-2">Associate Name</th>
              <th className="border p-2">Assignment 1</th>
              <th className="border p-2">Assignment 2</th>
              <th className="border p-2">Assignment 3</th>
              <th className="border p-2">Actions</th>
            </tr>
          </thead>
          <tbody>
            {assignments.map((row, idx) => (
              <tr key={idx} className={idx % 2 ? 'bg-white' : 'bg-gray-50'}>
                <td className="border p-2 bg-yellow-100">
                  <input
                    type="text"
                    className="border w-full p-1"
                    value={row.associateName}
                    onChange={e => handleChange(idx, 'associateName', e.target.value)}
                  />
                </td>
                {['assignment1', 'assignment2', 'assignment3'].map(field => (
                  <td key={field} className="border p-2 bg-yellow-100">
                    <select
                      className="border w-full p-1"
                      value={row[field]}
                      onChange={e => handleChange(idx, field, e.target.value)}
                    >
                      <option value="">-- Select --</option>
                      {departments.map(dep => (
                        <option key={dep} value={dep}>{dep}</option>
                      ))}
                    </select>
                  </td>
                ))}
                <td className="border p-2 text-center">
                  <button
                    onClick={() => removeRow(idx)}
                    className="px-2 py-1 bg-red-500 text-white rounded"
                  >
                    Remove
                  </button>
                </td>
              </tr>
            ))}
            <tr>
              <td colSpan={5} className="text-center p-2">
                <button
                  onClick={addRow}
                  className="px-4 py-2 bg-blue-600 text-white rounded"
                >
                  + Add Row
                </button>
              </td>
            </tr>
          </tbody>
        </table>

        <p><strong>Total Count:</strong> {assignments.length}</p>
      </div>
    </>
  );
}

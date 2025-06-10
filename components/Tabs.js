import { useState } from 'react';
import { useRouter } from 'next/router';
import Link from 'next/link';

// Tab configuration: label for UI, href for routing
const tabData = [
  { label: 'Instructions', href: '/instructions' },
  { label: 'Shift Data', href: '/shift-data' },
  { label: 'Daily Roster', href: '/roster' },
  { label: 'Daily Assignments', href: '/shift-assignments' },
  { label: 'Grocery Heat Map', href: '/grocery-heat-map' }, // correctly linked to your existing route
  { label: 'Shift Summary', href: '/shift-summary' },
  { label: 'Head Count', href: '/headcount' },
];

export default function Tabs() {
  const router = useRouter();
  const [hoveredTab, setHoveredTab] = useState(null);

  return (
    <nav style={{ borderBottom: '1px solid #ccc', marginBottom: '1rem' }}>
      <ul style={{ display: 'flex', listStyle: 'none', padding: 0, margin: 0 }}>
        {tabData.map(({ label, href }, idx) => {
          const isActive = router.pathname === href;

          return (
            <li key={href} style={{ marginRight: '1rem' }}>
              <Link href={href} passHref legacyBehavior>
                <a>
                  <button
                    onMouseEnter={() => setHoveredTab(idx)}
                    onMouseLeave={() => setHoveredTab(null)}
                    style={{
                      backgroundColor: isActive ? '#e3e3e3' : hoveredTab === idx ? '#f5f5f5' : '#fff',
                      border: 'none',
                      borderBottom: isActive ? '2px solid #0070f3' : '2px solid transparent',
                      padding: '0.5rem 1rem',
                      cursor: 'pointer',
                      fontWeight: isActive ? 'bold' : 'normal'
                    }}
                  >
                    {label}
                  </button>
                </a>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
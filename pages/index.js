// pages/index.js

// Import Next.js Link for client-side navigation
import Link from 'next/link';

// Home page component for the Shift Planning Tool
export default function Home() {
  return (
    // Container with padding around content
    <div style={{ padding: '1rem' }}>
      {/* Main application title */}
      <h1>Shift Planning Tool</h1>

      {/* Horizontal tab navigation using flex layout */}
      <nav>
        <ul
          style={{
            display: 'flex',             // Render list items in a row
            listStyle: 'none',           // Remove default bullets
            padding: 0,                  // Remove default padding
            marginTop: '1rem',           // Space below the title
            borderBottom: '1px solid #ccc' // Underline tabs row
          }}
        >
          {/* Map through tab labels to generate navigation links */}
          {[
            'Instructions',
            'Shift Data',
            'Roster',
            'Assignments',
            'Grocery Heat Map',
            'Shift Summary',
            'Head Count'
          ].map((label) => {
            // Construct URL slug from label text
            const href = `/${label.toLowerCase().replace(/\s+/g, '-').replace(/&/g, 'and')}`;
            return (
              <li key={label} style={{ marginRight: '1rem' }}>
                {/*
                  Updated Link usage for Next.js 13+:
                  No nested <a> tag required. Pass styling directly to Link.
                */}
                <Link
                  href={href}
                  style={{
                    display: 'inline-block',  // Allows padding and dimensions
                    padding: '0.5rem 1rem',  // Space around link text
                    textDecoration: 'none',   // Remove underline by default
                    color: '#0070f3'          // Primary link color
                  }}
                >
                  {label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}

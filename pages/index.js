// pages/index.js

import Tabs from '../components/Tabs';

export default function Home() {
  return (
    <div style={{ padding: '1rem' }}>
      <h1>Shift Planning Tool</h1>
      {/* You can add the welcome message here */}
      <p></p>
      {/* The Tabs component provides your Excel-style navigation */}
      <Tabs />
    </div>
  );
}

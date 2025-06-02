import { useState } from "react";

const tabData = [
  { label: "Instructions", content: <div></div> },
  { label: "Shift Data", content: <div></div> },
  { label: "Roster", content: <div></div> },
  { label: "Assignments", content: <div></div> },
  { label: "Grocery Heat Map", content: <div></div> },
  { label: "Shift Summary", content: <div></div> },
  { label: "Volume & Hours Tracker", content: <div></div> },
  { label: "Head Count", content: <div></div> },
];

export default function Tabs() {
  const [activeTab, setActiveTab] = useState(0);

  return (
    <div>
      <div style={{ display: "flex", borderBottom: "1px solid #ccc", marginBottom: 16 }}>
        {tabData.map((tab, idx) => (
          <button
            key={tab.label}
            onClick={() => setActiveTab(idx)}
            style={{
              background: activeTab === idx ? "#e3e3e3" : "#fff",
              border: "none",
              borderBottom: activeTab === idx ? "2px solid #0070f3" : "none",
              padding: "12px 24px",
              cursor: "pointer",
              fontWeight: activeTab === idx ? "bold" : "normal"
            }}
          >
            {tab.label}
          </button>
        ))}
      </div>
      <div style={{ padding: 24 }}>
        {tabData[activeTab].content}
      </div>
    </div>
  );
}

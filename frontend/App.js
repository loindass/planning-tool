import React from "react";
import ShiftPlanner from "./ShiftPlanner";

// Read the maintenance mode flag from environment variables
const MAINTENANCE_MODE = import.meta.env.VITE_MAINTENANCE_MODE === "true";

function App() {
  if (MAINTENANCE_MODE) {
    return (
      <div className="container mt-5 text-center">
        <h1 className="text-warning">🚧 Maintenance In Progress</h1>
        <p>Our Shift Planning Tool is currently offline for updates. Please check back later.</p>
      </div>
    );
  }

  return <ShiftPlanner />;
}

export default App;

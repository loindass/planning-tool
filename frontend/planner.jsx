// Planner.jsx
const [date, setDate] = useState(new Date().toISOString().split("T")[0]);
const [data, setData] = useState(null);

useEffect(() => {
  fetch(`/api/shift-data?date=${date}`)
    .then(r => r.json())
    .then(d => setData(d ?? null))
    .catch(console.error);
}, [date]);

import React, { useEffect, useState } from "react";

function Planner() {
  const [date, setDate] = useState(new Date().toISOString().split("T")[0]);
  const [data, setData] = useState([]);
  main

  useEffect(() => {
    fetch(`/api/shift-data?date=${date}`)
      .then((response) => response.json())
      .then(setData)
      .catch(console.error);
  }, [date]);

  return (
    <React.Fragment>
      <input
        type="date"
        value={date}
        onChange={(event) => setDate(event.target.value)}
      />
      {/* render data */}
    </React.Fragment>
  );
}

export default Planner;

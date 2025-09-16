// Planner.jsx
const [date, setDate] = useState(new Date().toISOString().split("T")[0]);
const [data, setData] = useState(null);

useEffect(() => {
  fetch(`/api/shift-data?date=${date}`)
    .then(r => r.json())
    .then(d => setData(d ?? null))
    .catch(console.error);
}, [date]);

return (
  <>
    <input type="date" value={date} onChange={e => setDate(e.target.value)} />
    {/* render data */}
  </>
);

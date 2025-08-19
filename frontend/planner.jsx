// Planner.jsx
const [date, setDate] = useState(new Date().toISOString().split("T")[0]);
const [data, setData] = useState([]);

useEffect(() => {
  fetch(`/api/shift-data?date=${date}`)
    .then(r => r.json())
    .then(setData)
    .catch(console.error);
}, [date]);

return (
  <>
    <input type="date" value={date} onChange={e => setDate(e.target.value)} />
    {/* render data */}
  </>
);

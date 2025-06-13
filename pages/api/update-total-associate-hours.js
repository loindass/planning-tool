// pages/api/update-total-associate-hours.js

// This is a simple in-memory store for demonstration purposes.
// In a production app, you would use a database (e.g., Cosmos DB).
let storedTotalAssociateHours = 0; // This variable will store the last value received

export default function handler(req, res) {
  if (req.method === 'POST') {
    const { totalAssociateHours } = req.body;

    if (typeof totalAssociateHours !== 'number' || isNaN(totalAssociateHours)) {
      return res.status(400).json({ message: 'Invalid totalAssociateHours provided.' });
    }

    storedTotalAssociateHours = totalAssociateHours;
    console.log('Backend API: Total Associate Hours updated to:', storedTotalAssociateHours);

    res.status(200).json({ message: 'Total Associate Hours updated successfully.', totalAssociateHours: storedTotalAssociateHours });

  } else if (req.method === 'GET') {
    // Allows ShiftDataPage to fetch the latest value
    res.status(200).json({ totalAssociateHours: storedTotalAssociateHours });
  } else {
    res.setHeader('Allow', ['POST', 'GET']);
    res.status(405).end(`Method ${req.method} Not Allowed`);
  }
}
// pages/api/roster-from-schedule.js
const { getContainer } = require("../../lib/cosmosClient");
const DB_ID = process.env.DATABASE_ID || "shiftplanningdb";

module.exports = async function handler(req, res) {
  try {
    const { date } = req.query;
    if (!date) return res.status(400).json({ error: "Missing ?date" });

    const db = (await getContainer(DB_ID)).database;
    const cont = db.container("schedules"); // your schedules container

    // Try exact date first, then same weekday template
    const weekday = new Date(date + "T00:00:00").toLocaleDateString("en-US", { weekday: "long" });

    const read = async (q, p) =>
      (await cont.items.query({ query: q, parameters: p }).fetchNext()).resources?.[0];

    let plan =
      (await read("SELECT * FROM c WHERE c.date = @d", [{ name: "@d", value: date }])) ||
      (await read("SELECT * FROM c WHERE c.weekday = @w", [{ name: "@w", value: weekday }]));

    // shape the roster rows you use client-side
    const names = (plan?.names || plan?.roster || plan?.associates || [])
      .filter(Boolean)
      .map((n) => (typeof n === "string" ? n : n.name))
      .filter(Boolean);

    const roster = names.map((name) => ({
      name,
      earlyIn8: false, earlyIn830: false, earlyIn9: false,
      callOut: false,
      nonStockFull: false, nonStockHalf: false,
      lc1: false, lc2: false, lc3: false, lc4: false,
    }));

    res.json({ date, roster });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: e.message || "roster-from-schedule failed" });
  }
};

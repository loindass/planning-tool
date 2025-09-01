// pages/api/heat-map.js
const { getContainer } = require("../../lib/cosmosClient");

const DB_ID = process.env.DATABASE_ID || "shiftplanningdb";
const HEATMAP_CONTAINER = process.env.HEATMAP_CONTAINER || "heat_map_data_v2";
const ASSIGN_CONTAINER  = process.env.SHIFT_ASSIGN_CONTAINER || "shiftassignments_v2";
const ROSTER_CONTAINER  = process.env.ROSTER_CONTAINER || "roster_v2";

const iso = (s) => {
  if (!s) return null;
  const d = String(s).slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(d) ? d : null;
};

// pull Foods/Liquids names out of a daily-assignments doc
function namesFromAssignments(doc) {
  const foods = new Set();
  const liquids = new Set();
  if (!doc) return { foodsTeam: [], liquidsTeam: [] };

  const rows = Array.isArray(doc.rows)
    ? doc.rows
    : Array.isArray(doc.assignments)
    ? doc.assignments
    : [];

  rows.forEach((r) => {
    const name = (r?.name || "").trim();
    if (!name) return;
    // scan all string fields for “foods” / “liquids”
    const vals = Object.values(r)
      .map((v) => (typeof v === "string" ? v.trim().toLowerCase() : ""))
      .filter(Boolean);

    if (vals.includes("foods"))   foods.add(name);
    if (vals.includes("liquids")) liquids.add(name);
  });

  // also support byDepartment-style shapes
  const maps = [doc.byDepartment, doc.departments, doc.departmentMap];
  maps.forEach((m) => {
    if (!m || typeof m !== "object") return;
    const pushAll = (arr, set) => Array.isArray(arr) && arr.forEach(n => {
      const t = (n || "").trim();
      if (t) set.add(t);
    });
    Object.keys(m).forEach((k) => {
      const key = k.toLowerCase();
      if (key === "foods")   pushAll(m[k], foods);
      if (key === "liquids") pushAll(m[k], liquids);
    });
  });

  return { foodsTeam: [...foods], liquidsTeam: [...liquids] };
}

function namesFromRosterDoc(rosterDoc) {
  const rows = Array.isArray(rosterDoc?.rows)
    ? rosterDoc.rows
    : Array.isArray(rosterDoc?.roster)
    ? rosterDoc.roster
    : [];
  return rows
    .map((r) => (r?.name || "").trim())
    .filter(Boolean);
}

export default async function handler(req, res) {
  try {
    const date = iso(req.query.date);
    if (!date) return res.status(400).json({ error: "date required (YYYY-MM-DD)" });

    // 1) HEAT MAP CONTAINER
    const heatC = await getContainer(DB_ID, HEATMAP_CONTAINER);

    // 1a) Try common id variants first
    const idCandidates = [
      `heatmap-${date}`,
      `heatmap_${date}`,
      `heat_map_${date}`,
      `heatmap${date}`,
    ];

    for (const id of idCandidates) {
      try {
        const { resource } = await heatC.item(id, date).read();
        if (resource) return res.status(200).json([resource]);
      } catch (e) {
        if (e?.code !== 404) {
          console.error("Heat-map read by id error:", e);
          return res.status(500).json({ error: e.message || "read failed" });
        }
      }
    }

    // 1b) Query by partition if id pattern is different
    try {
      const { resources } = await heatC.items
        .query(
          {
            query:
              "SELECT TOP 1 * FROM c WHERE c.date = @d ORDER BY c._ts DESC",
            parameters: [{ name: "@d", value: date }],
          },
          { partitionKey: date }
        )
        .fetchAll();

      if (resources?.[0]) return res.status(200).json([resources[0]]);
    } catch (e) {
      // if the container exists but query fails, log and continue to fallbacks
      console.warn("Heat-map query by date failed, continuing:", e?.message);
    }

    // 2) DAILY ASSIGNMENTS FALLBACK (Foods/Liquids)
    try {
      const assignC = await getContainer(DB_ID, ASSIGN_CONTAINER);
      const { resources: asn } = await assignC.items
        .query(
          {
            query:
              "SELECT TOP 1 * FROM c WHERE c.date = @d ORDER BY c._ts DESC",
            parameters: [{ name: "@d", value: date }],
          },
          { partitionKey: date }
        )
        .fetchAll();

      const assignDoc = asn?.[0] || null;
      if (assignDoc) {
        const { foodsTeam, liquidsTeam } = namesFromAssignments(assignDoc);
        if (foodsTeam.length || liquidsTeam.length) {
          return res.status(200).json([
            {
              id: `heatmap-${date}`,
              date,
              foodsTeam,
              liquidsTeam,
              source: "assignments_fallback",
              _viewNormalizedAt: new Date().toISOString(),
            },
          ]);
        }
      }
    } catch (e) {
      // swallow – we can still fall back to roster
      console.warn("Assignments fallback failed:", e?.message);
    }

    // 3) ROSTER FALLBACK (so the page is still usable)
    try {
      const rosterC = await getContainer(DB_ID, ROSTER_CONTAINER);
      const { resources: ro } = await rosterC.items
        .query(
          {
            query:
              "SELECT TOP 1 * FROM c WHERE c.date = @d ORDER BY c._ts DESC",
            parameters: [{ name: "@d", value: date }],
          },
          { partitionKey: date }
        )
        .fetchAll();

      const rosterDoc = ro?.[0] || null;
      if (rosterDoc) {
        return res.status(200).json([
          {
            id: `heatmap-${date}`,
            date,
            roster: namesFromRosterDoc(rosterDoc),
            foodsTeam: [],
            liquidsTeam: [],
            source: "roster_fallback",
            _viewNormalizedAt: new Date().toISOString(),
          },
        ]);
      }
    } catch (e) {
      console.warn("Roster fallback failed:", e?.message);
    }

    // nothing found anywhere
    return res.status(200).json([]);
  } catch (e) {
    console.error("Cosmos error (heat-map smart):", e);
    return res.status(500).json({ error: e.message });
  }
}

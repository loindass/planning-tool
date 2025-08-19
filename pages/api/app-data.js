// pages/api/app-data.js
import { CosmosClient } from "@azure/cosmos";

/** ===== Env config (kept to your variable names) ===== */
const endpoint   = process.env.COSMOS_DB_ENDPOINT;
const key        = process.env.COSMOS_DB_KEY;
const databaseId = process.env.COSMOS_DB_DATABASE_ID;

/** ===== Container names =====
 * - v2, date-partitioned: /date
 * - single-doc: schedules weekly template, currentHeatMap
 */
const CN = {
  roster: "roster",                       // you keep this; we also support date docs if you add them later
  shiftDataV2: "shiftData_v2",
  assignmentsV2: "shiftAssignments_v2",
  summariesV2: "shiftSummaries_v2",
  heatMap: "heat_map_data",               // single doc: id = currentHeatMap
  schedules: "schedules",                 // single doc: id = weeklyTemplate
};

let client = null;
let ready  = false;

if (endpoint && key && databaseId) {
  try {
    client = new CosmosClient({ endpoint, key });
    ready  = true;
  } catch (err) {
    console.error("Cosmos init failed:", err?.message || err);
  }
}

const db = () => client.database(databaseId);
const cont = (name) => db().container(name);

/** Read 1 doc by date from a v2 container */
async function readOneByDate(containerName, date) {
  const { resources } = await cont(containerName).items
    .query({
      query: "SELECT * FROM c WHERE c.date = @d",
      parameters: [{ name: "@d", value: date }],
    })
    .fetchNext();
  return resources?.[0] ?? null;
}

/** Try roster by date; fall back to single 'currentRoster' document */
async function readRoster(date) {
  // If you later add date-partitioned roster docs, this will pick them up first.
  try {
    const byDate = await readOneByDate(CN.roster, date);
    if (byDate) return byDate;
  } catch {}
  // Fallback to single currentRoster doc (no partition key)
  try {
    const { resource } = await cont(CN.roster).item("currentRoster", "currentRoster").read();
    return resource || null;
  } catch {
    return null;
  }
}

/** Safe read for single-doc containers */
async function readSingle(containerName, id, fallback) {
  try {
    const { resource } = await cont(containerName).item(id, id).read();
    return resource ?? fallback;
  } catch {
    return fallback;
  }
}

/** Upsert helper with partition key when date is present */
async function upsertWithDate(containerName, doc) {
  const c = cont(containerName);
  return c.items.upsert(doc, doc?.date ? { partitionKey: doc.date } : undefined);
}

/** ---------- API Handler ---------- */
export default async function handler(req, res) {
  if (!ready) {
    return res.status(500).json({ message: "Database not connected." });
  }

  if (req.method === "GET") {
    try {
      const date = (req.query?.date || new Date().toISOString().slice(0, 10)).toString();

      // Parallel reads
      const [rosterDoc, shiftData, shiftAssignments, shiftSummary, heatMapData, scheduleData] =
        await Promise.all([
          readRoster(date),
          readOneByDate(CN.shiftDataV2, date),
          readOneByDate(CN.assignmentsV2, date),
          readOneByDate(CN.summariesV2, date),
          readSingle(CN.heatMap, "currentHeatMap", { id: "currentHeatMap", aisleData: [], groupAssignments: {} }),
          readSingle(CN.schedules, "weeklyTemplate", {
            id: "weeklyTemplate",
            monday: [], tuesday: [], wednesday: [], thursday: [],
            friday: [], saturday: [], sunday: []
          }),
        ]);

      // Backfill totalAssociateHours for shiftData (do NOT write — just return it)
      const rosterFinalTotalHours = Number(
        rosterDoc?.finalTotalHoursSummary ?? rosterDoc?.finalTotalHours ?? 0
      );

      let shiftDataOut = shiftData ? { ...shiftData } : null;
      if (shiftDataOut) {
        const hasTotal = Number.isFinite(shiftDataOut.totalAssociateHours);
        if (!hasTotal && Number.isFinite(rosterFinalTotalHours)) {
          shiftDataOut.totalAssociateHours = rosterFinalTotalHours;
        }
        const wl = Number(shiftDataOut.totalWorkLoadHours ?? 0);
        const ta = Number(shiftDataOut.totalAssociateHours ?? 0);
        shiftDataOut.associateHoursToWorkLoad = ta - wl;
      }

      // Normalize roster array back to what your UI expects
      const rosterArray =
        Array.isArray(rosterDoc?.data) ? rosterDoc.data :
        Array.isArray(rosterDoc?.roster) ? rosterDoc.roster :
        [];

      // Normalize assignments to array
      const assignmentsArray =
        Array.isArray(shiftAssignments?.assignments) ? shiftAssignments.assignments :
        Array.isArray(shiftAssignments) ? shiftAssignments :
        [];

      return res.status(200).json({
        date,
        roster: rosterArray,
        rosterFinalTotalHours,
        shiftData: shiftDataOut,
        shiftAssignments: assignmentsArray,
        shiftSummary: shiftSummary || {},
        heatMapData,
        scheduleData,
      });
    } catch (err) {
      console.error("app-data GET error:", err?.message || err);
      return res.status(500).json({ message: "Failed to fetch app data.", error: err?.message || String(err) });
    }
  }

  if (req.method === "POST") {
    try {
      const { type, data, date: bodyDate } = req.body || {};
      const date = (bodyDate || data?.date || new Date().toISOString().slice(0, 10)).toString();

      switch (type) {
        case "schedule": {
          await upsertWithDate(CN.schedules, { id: "weeklyTemplate", ...data });
          return res.status(200).json({ message: "Schedule template saved." });
        }

        case "roster": {
          // Persist the roster and its computed finalTotalHoursSummary for backfill
          const rosterDoc = {
            id: "currentRoster",
            data: Array.isArray(data?.roster) ? data.roster : [],
            finalTotalHoursSummary: Number(data?.finalTotalHoursSummary ?? 0),
          };
          await upsertWithDate(CN.roster, rosterDoc);

          // Also update shiftData_v2 for this date with the new totalAssociateHours
          const sdId = `shiftdata-${date}`;
          const { resources } = await cont(CN.shiftDataV2).items
            .query({ query: "SELECT * FROM c WHERE c.date = @d", parameters: [{ name: "@d", value: date }] })
            .fetchNext();
          const existing = resources?.[0] || {};
          const toSave = {
            ...existing,
            id: existing.id || sdId,
            date,
            totalAssociateHours: Number(data?.finalTotalHoursSummary ?? 0),
            version: existing.version || 1,
          };
          await upsertWithDate(CN.shiftDataV2, toSave);

          return res.status(200).json({ message: "Roster updated successfully." });
        }

        case "reset_all_data": {
          // Clear single-doc spaces; v2 (date) docs are not mass-deleted here. 
          await Promise.all([
            upsertWithDate(CN.roster,     { id: "currentRoster", data: [], finalTotalHoursSummary: 0 }),
            upsertWithDate(CN.heatMap,    { id: "currentHeatMap", aisleData: [], groupAssignments: {} }),
            upsertWithDate(CN.schedules,  {
              id: "weeklyTemplate",
              monday: [], tuesday: [], wednesday: [], thursday: [],
              friday: [], saturday: [], sunday: []
            }),
          ]);
          return res.status(200).json({ message: "Data reset (single-doc areas). v2 per-date docs preserved." });
        }

        // Generic upserts (keep for compatibility). Prefer date-aware docs.
        case "shiftData": {
          const id = data?.id || `shiftdata-${date}`;
          await upsertWithDate(CN.shiftDataV2, { ...data, id, date });
          return res.status(200).json({ message: "shiftData updated." });
        }
        case "shiftAssignments": {
          const id = data?.id || `assign-${date}`;
          await upsertWithDate(CN.assignmentsV2, { ...data, id, date });
          return res.status(200).json({ message: "shiftAssignments updated." });
        }
        case "shiftSummary": {
          const id = data?.id || `summary-${date}`;
          await upsertWithDate(CN.summariesV2, { ...data, id, date });
          return res.status(200).json({ message: "shiftSummary updated." });
        }
        case "heatMapData": {
          await upsertWithDate(CN.heatMap, { id: "currentHeatMap", ...data });
          return res.status(200).json({ message: "heatMapData updated." });
        }

        default:
          return res.status(400).json({ message: "Invalid data type." });
      }
    } catch (err) {
      console.error("app-data POST error:", err?.message || err);
      return res.status(500).json({ message: "Save failed.", error: err?.message || String(err) });
    }
  }

  res.setHeader("Allow", ["GET", "POST"]);
  return res.status(405).end(`Method ${req.method} Not Allowed`);
}

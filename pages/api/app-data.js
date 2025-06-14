import { CosmosClient } from "@azure/cosmos";

// --- Configuration ---
const endpoint = process.env.COSMOS_DB_ENDPOINT;
const key = process.env.COSMOS_DB_KEY;
const databaseId = process.env.COSMOS_DB_DATABASE_ID;

const containerIdRoster = "roster";
const containerIdShiftData = "shiftData";
const containerIdAssignments = "shiftAssignments";
const containerIdShiftSummaries = "shift_summaries";
const containerIdHeatMap = "heat_map_data";
const containerIdSchedules = "schedules";

// --- Default Data Structures ---
const defaultShiftData = {};
const defaultRoster = { data: [] };
const defaultAssignments = { assignments: [] };
const defaultShiftSummary = {};
const defaultHeatMapData = { aisleData: [], groupAssignments: {} };
const defaultScheduleData = {
  monday: [], tuesday: [], wednesday: [], thursday: [],
  friday: [], saturday: [], sunday: []
};

// --- Cosmos Client Initialization ---
let cosmosClient = null;
let useCosmosDb = false;

if (endpoint && key && databaseId) {
  try {
    cosmosClient = new CosmosClient({ endpoint, key });
    useCosmosDb = true;
  } catch (error) {
    console.error("Backend API: Failed to initialize Cosmos DB client.", error.message);
  }
}

export default async function handler(req, res) {
  if (!useCosmosDb) {
    return res.status(500).json({ message: "Database not connected." });
  }

  const getContainer = (id) => cosmosClient.database(databaseId).container(id);
  const containers = {
    roster: getContainer(containerIdRoster),
    shiftData: getContainer(containerIdShiftData),
    assignments: getContainer(containerIdAssignments),
    summaries: getContainer(containerIdShiftSummaries),
    heatMap: getContainer(containerIdHeatMap),
    schedules: getContainer(containerIdSchedules)
  };

  const ensureDoc = async (container, docId, defaultData) => {
    try {
      const { resource } = await container.item(docId, docId).read();
      return resource;
    } catch (error) {
      if (error.code === 404) {
        const { resource } = await container.items.upsert({ id: docId, ...defaultData });
        return resource;
      }
      throw error;
    }
  };

  if (req.method === 'GET') {
    try {
      const [
        rosterDoc,
        shiftDataDoc,
        assignmentsDoc,
        shiftSummaryDoc,
        heatMapDoc,
        scheduleDoc
      ] = await Promise.all([
        ensureDoc(containers.roster, 'currentRoster', defaultRoster),
        ensureDoc(containers.shiftData, 'currentShiftData', defaultShiftData),
        ensureDoc(containers.assignments, 'currentAssignments', defaultAssignments),
        ensureDoc(containers.summaries, 'currentShiftSummary', defaultShiftSummary),
        ensureDoc(containers.heatMap, 'currentHeatMap', defaultHeatMapData),
        ensureDoc(containers.schedules, 'weeklyTemplate', defaultScheduleData)
      ]);

      return res.status(200).json({
        roster: rosterDoc.data,
        shiftData: shiftDataDoc,
        shiftAssignments: assignmentsDoc.assignments || [],
        shiftSummary: shiftSummaryDoc,
        heatMapData: heatMapDoc,
        scheduleData: scheduleDoc
      });
    } catch (error) {
      console.error("Backend API GET error:", error.message);
      return res.status(500).json({ message: "Failed to fetch app data.", error: error.message });
    }
  }

  if (req.method === 'POST') {
    const { type, data } = req.body;
    try {
      switch (type) {
        case 'schedule':
          await containers.schedules.items.upsert({ id: 'weeklyTemplate', ...data });
          return res.status(200).json({ message: 'Schedule template saved.' });

        case 'roster':
          await containers.roster.items.upsert({ id: 'currentRoster', data: data.roster });
          const { resource: existingShift } = await containers.shiftData
            .item('currentShiftData', 'currentShiftData')
            .read();
          await containers.shiftData.items.upsert({
            ...existingShift,
            id: 'currentShiftData',
            totalAssociateHours: data.finalTotalHoursSummary
          });
          return res.status(200).json({ message: 'Roster updated successfully.' });

        case 'reset_all_data':
          await Promise.all([
            containers.roster.items.upsert({ id: 'currentRoster', ...defaultRoster }),
            containers.shiftData.items.upsert({ id: 'currentShiftData', ...defaultShiftData }),
            containers.assignments.items.upsert({ id: 'currentAssignments', ...defaultAssignments }),
            containers.summaries.items.upsert({ id: 'currentShiftSummary', ...defaultShiftSummary }),
            containers.heatMap.items.upsert({ id: 'currentHeatMap', ...defaultHeatMapData })
            // schedules intentionally preserved
          ]);
          return res.status(200).json({ message: 'All data reset to defaults (except schedules).' });

        default: {
          const containerMap = {
            shiftData: containers.shiftData,
            shiftAssignments: containers.assignments,
            shiftSummary: containers.summaries,
            heatMapData: containers.heatMap
          };

          const docIdMap = {
            shiftData: 'currentShiftData',
            shiftAssignments: 'currentAssignments',
            shiftSummary: 'currentShiftSummary',
            heatMapData: 'currentHeatMap'
          };

          const containerToUpdate = containerMap[type];
          if (containerToUpdate) {
            const docId = docIdMap[type];
            const { resource: existingDoc } = await containerToUpdate.item(docId, docId).read();
            await containerToUpdate.items.upsert({ ...existingDoc, ...data, id: docId });
            return res.status(200).json({ message: `${type} data updated.` });
          }

          return res.status(400).json({ message: 'Invalid data type.' });
        }
      }
    } catch (error) {
      console.error(`[API] Error saving '${type}':`, error.message);
      return res.status(500).json({ message: `Failed to save ${type} data.`, error: error.message });
    }
  }

  res.setHeader('Allow', ['GET', 'POST']);
  return res.status(405).end(`Method ${req.method} Not Allowed`);
}

// pages/api/app-data.js
import { CosmosClient } from "@azure/cosmos";

// --- Cosmos DB Configuration ---
const endpoint = process.env.COSMOS_DB_ENDPOINT;
const key = process.env.COSMOS_DB_KEY;
const databaseId = process.env.COSMOS_DB_DATABASE_ID;

const containerIdRoster = "roster";
const containerIdShiftData = "shiftData";
const containerIdAssignments = "shiftAssignments";
const containerIdShiftSummaries = "shift_summaries";

const allDepartments = [
  'Foods', 'Liquids', 'Candy', 'Wine', 'Dairy', '97 Wall', 'Frozen', 'Infants',
  'Paper', 'Chem', 'Pets', 'OTC', 'HBA', 'Beauty',
  'Stationary', 'Crafts', 'Celebration', 'Home Decor', 'Bath & Shower',
  'Bedding', 'Closet Organization', 'Auto', 'Hardware', 'Motor Oil', 'Paint',
  'Sporting', 'Kitchen & Dining', 'Furniture & Luggage', 'Toys',
  'L&G', 'Seasonal', 'Apparel',
];

// --- Default Data Structures (for resetting) ---
const defaultShiftData = {
    cph: Object.fromEntries(allDepartments.map(d => [d, 70])),
    bcph: Object.fromEntries(allDepartments.map(d => [d, 70])),
    workloadData: Object.fromEntries(allDepartments.map(d => [d, { cases: 0, breakCases: 0, hours: 0 }])),
    totalAssociateHours: 0,
    totalWorkLoadHours: 0,
    associateHoursToWorkLoad: 0,
    categoryBreakdown: { FoodAndConsumables: { hours: 0, suggestedStaffing: 0 }, GeneralMerchandise: { hours: 0, suggestedStaffing: 0 } }
};
const defaultRoster = { data: [] };
const defaultAssignments = { data: [] };
const defaultShiftSummary = {
    metrics: { hoursPVA: '', callOutPercent: '', totalVolume: '', ulearnsCompleted: '' },
    notes: { wins: '', opportunities: '', barriers: '', otherNotes: '' },
    selectedDepartmentsNotWorked: []
};


// --- Cosmos DB Client Initialization ---
let cosmosClient = null;
let useCosmosDb = false;
if (endpoint && key && databaseId) {
    try {
        cosmosClient = new CosmosClient({ endpoint, key });
        useCosmosDb = true;
    } catch (error) {
        console.error("Backend API: Failed to initialize Cosmos DB client.", error.message);
        useCosmosDb = false;
    }
}

// --- Main API Handler ---
export default async function handler(req, res) {
    if (!useCosmosDb) {
        res.status(500).json({ message: "Database not connected." });
        return;
    }

    const rosterContainer = cosmosClient.database(databaseId).container(containerIdRoster);
    const shiftDataContainer = cosmosClient.database(databaseId).container(containerIdShiftData);
    const assignmentsContainer = cosmosClient.database(databaseId).container(containerIdAssignments);
    const shiftSummariesContainer = cosmosClient.database(databaseId).container(containerIdShiftSummaries);

    if (req.method === 'GET') {
        try {
            const { resource: rosterDoc } = await rosterContainer.item('currentRoster', 'currentRoster').read();
            const { resource: shiftDataDoc } = await shiftDataContainer.item('currentShiftData', 'currentShiftData').read();
            const { resource: assignmentsDoc } = await assignmentsContainer.item('currentAssignments', 'currentAssignments').read();
            const { resource: shiftSummaryDoc } = await shiftSummariesContainer.item('currentShiftSummary', 'currentShiftSummary').read();
            res.status(200).json({
                roster: rosterDoc.data,
                shiftData: shiftDataDoc,
                shiftAssignments: assignmentsDoc.data,
                shiftSummary: shiftSummaryDoc,
            });
        } catch (error) {
            res.status(500).json({ message: "Failed to fetch app data from DB.", error: error.message });
        }
    } else if (req.method === 'POST') {
        const { type, data } = req.body;
        try {
            switch (type) {
                // --- NEW: Case for resetting all data ---
                case 'reset_all_data':
                    await Promise.all([
                        shiftDataContainer.items.upsert({ id: 'currentShiftData', ...defaultShiftData }),
                        rosterContainer.items.upsert({ id: 'currentRoster', ...defaultRoster }),
                        assignmentsContainer.items.upsert({ id: 'currentAssignments', ...defaultAssignments }),
                        shiftSummariesContainer.items.upsert({ id: 'currentShiftSummary', ...defaultShiftSummary })
                    ]);
                    res.status(200).json({ message: 'All shift data has been reset successfully.' });
                    break;
                
                // --- Existing cases ---
                case 'shiftData':
                    const { resource: existingShiftData } = await shiftDataContainer.item('currentShiftData', 'currentShiftData').read();
                    const shiftDataToUpsert = { ...existingShiftData, ...data, id: 'currentShiftData' };
                    await shiftDataContainer.items.upsert(shiftDataToUpsert);
                    res.status(200).json({ message: 'Shift Data updated successfully.' });
                    break;
                case 'roster':
                    await rosterContainer.items.upsert({ id: 'currentRoster', data: data.roster });
                     // Also update total hours in shiftData
                    const { resource: currentShiftDataForRoster } = await shiftDataContainer.item('currentShiftData', 'currentShiftData').read();
                    await shiftDataContainer.items.upsert({ ...currentShiftDataForRoster, id: 'currentShiftData', totalAssociateHours: data.finalTotalHoursSummary });
                    res.status(200).json({ message: 'Roster updated successfully.' });
                    break;
                case 'shiftAssignments':
                    await assignmentsContainer.items.upsert({ id: 'currentAssignments', data: data.assignments });
                    res.status(200).json({ message: 'Assignments updated successfully.' });
                    break;
                case 'shiftSummary':
                     const { resource: existingSummary } = await shiftSummariesContainer.item('currentShiftSummary', 'currentShiftSummary').read();
                     const summaryToUpsert = { ...existingSummary, ...data, id: 'currentShiftSummary' };
                    await shiftSummariesContainer.items.upsert(summaryToUpsert);
                    res.status(200).json({ message: 'Shift Summary updated successfully.' });
                    break;
                default:
                    res.status(400).json({ message: 'Invalid data type provided.' });
            }
        } catch (error) {
            console.error(`[API] CRITICAL ERROR saving '${type}' data:`, error);
            res.status(500).json({ message: `Failed to save ${type} data to DB.`, error: error.message });
        }
    } else {
        res.setHeader('Allow', ['POST', 'GET']);
        res.status(405).end(`Method ${req.method} Not Allowed`);
    }
}
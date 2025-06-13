import { getClient } from '../../lib/cosmosClient';

export default async function handler(req, res) {
  try {
    const client = await getClient();
    const db = client.database('shiftplanningdb');
    const container = db.container('shiftplanning');

    const query = {
      query: 'SELECT * FROM c WHERE c.tab = "Shift Data"'
    };

    const { resources = [] } = await container.items.query(query).fetchAll();

    if (resources.length === 0) {
      return res.status(200).json({
        totalAssociateHours: 0,
        totalWorkLoadHours: 0,
        gap: 0
      });
    }

    const totalAssociateHours = resources.reduce((sum, item) => sum + (parseFloat(item['Total Associate Hours']) || 0), 0);
    const totalWorkLoadHours = resources.reduce((sum, item) => sum + (parseFloat(item['Total Work Load Hours']) || 0), 0);
    const gap = totalAssociateHours - totalWorkLoadHours;

    res.status(200).json({ totalAssociateHours, totalWorkLoadHours, gap });
  } catch (err) {
    console.error('❌ [API ERROR]', err);
    res.status(500).json({ error: 'Failed to fetch shift data from Cosmos DB' });
  }
}

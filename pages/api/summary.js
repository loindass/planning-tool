import { getCosmosClient } from '../../lib/cosmosClient';

export default async function handler(req, res) {
  const client = getCosmosClient();
  const database = client.database(process.env.DATABASE_ID);
  const container = database.container(process.env.CONTAINER_ID);

  try {
    const { resources } = await container.items
      .query('SELECT * FROM c') // Adjust this query to match your structure
      .fetchAll();

    res.status(200).json(resources);
  } catch (error) {
    console.error('Cosmos fetch error:', error);
    res.status(500).json({ error: 'Failed to fetch data' });
  }
}

//pages/api/_util/cosmos.js

import { CosmosClient } from '@azure/cosmos';

const DB_ID =
  process.env.DATABASE_ID ||
  process.env.COSMOS_DB_DATABASE_ID ||
  'shiftplanningdb';

const ENDPOINT =
  process.env.COSMOSDB_ENDPOINT ||
  process.env.COSMOS_DB_ENDPOINT;

const KEY =
  process.env.COSMOSDB_KEY ||
  process.env.COSMOS_DB_KEY;

if (!ENDPOINT || !KEY) {
  console.warn('[cosmos] Missing ENDPOINT/KEY env. API calls will fail.');
}

let _client;
function getClient() {
  if (!_client) _client = new CosmosClient({ endpoint: ENDPOINT, key: KEY });
  return _client;
}

/** Get (and create if needed) a container with partition key /siteId */
export async function getCosmosContainer(containerId) {
  const client = getClient();
  const { database } = await client.databases.createIfNotExists({ id: DB_ID });
  const { container } = await database.containers.createIfNotExists({
    id: containerId,
    partitionKey: { paths: ['/siteId'] },
  });
  return container;
}

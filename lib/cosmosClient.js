import { CosmosClient } from '@azure/cosmos';

let client;

export function getClient() {
  if (!client) {
    client = new CosmosClient({
      endpoint: process.env.COSMOS_DB_ENDPOINT,
      key: process.env.COSMOS_DB_KEY,
    });
  }
  return client;
}

// handy helper if you use it
export function getContainer() {
  const db = process.env.COSMOS_DB_DATABASE;
  const container = process.env.COSMOS_DB_CONTAINER;
  return getClient().database(db).container(container);
}

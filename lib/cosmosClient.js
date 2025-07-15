import { CosmosClient } from '@azure/cosmos';

let client;

// Renamed the function to match the import in your API files
export function getCosmosClient() {
  if (!client) {
    client = new CosmosClient({
      endpoint: process.env.COSMOS_DB_ENDPOINT,
      key: process.env.COSMOS_DB_KEY
    });
  }
  return client;
}

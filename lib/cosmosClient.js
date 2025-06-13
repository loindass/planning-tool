// lib/cosmosClient.js
import { CosmosClient } from '@azure/cosmos';

let client;

export function getClient() {
  if (!client) {
    client = new CosmosClient({
      endpoint: process.env.COSMOS_DB_ENDPOINT,
      key: process.env.COSMOS_DB_KEY
    });
  }
  return client;
}

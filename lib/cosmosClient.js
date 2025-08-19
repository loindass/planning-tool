// lib/cosmosClient.js
require("dotenv").config();
const { CosmosClient } = require("@azure/cosmos");

const client = new CosmosClient({
  endpoint: process.env.COSMOS_ENDPOINT,
  key: process.env.COSMOS_KEY,
});

function getContainer(dbId, containerId) {
  return client.database(dbId).container(containerId);
}

module.exports = { getContainer };

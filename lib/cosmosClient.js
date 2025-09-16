// lib/cosmosClient.js
require("dotenv").config();
const { CosmosClient } = require("@azure/cosmos");

const requiredEnvVars = ["COSMOS_ENDPOINT", "COSMOS_KEY"];
const missingEnvVars = requiredEnvVars.filter((name) => !process.env[name]);

if (missingEnvVars.length) {
  throw new Error(
    `Missing required environment variable${missingEnvVars.length > 1 ? "s" : ""}: ${missingEnvVars.join(", ")}`
  );
}

const client = new CosmosClient({
  endpoint: process.env.COSMOS_ENDPOINT,
  key: process.env.COSMOS_KEY,
});

function getContainer(dbId, containerId) {
  return client.database(dbId).container(containerId);
}

module.exports = { getContainer };

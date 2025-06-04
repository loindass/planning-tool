const { CosmosClient } = require("@azure/cosmos");

module.exports = async function (context, req) {
  const endpoint = process.env.COSMOS_ENDPOINT;
  const key = process.env.COSMOS_KEY;
  const databaseId = process.env.DATABASE_ID;
  const containerId = process.env.CONTAINER_ID;

  const client = new CosmosClient({ endpoint, key });
  const container = client.database(databaseId).container(containerId);

  try {
    const query = "SELECT * FROM c WHERE c.sheetName = 'Shift Data'";
    const { resources } = await container.items.query(query).fetchAll();

    context.res = {
      status: 200,
      body: resources,
    };
  } catch (error) {
    context.res = {
      status: 500,
      body: { error: error.message },
    };
  }
};

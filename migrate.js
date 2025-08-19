// migrate.js
require("dotenv").config();
const { CosmosClient } = require("@azure/cosmos");

const endpoint = process.env.COSMOS_ENDPOINT;
const key = process.env.COSMOS_KEY;
const dbId = "shiftplanningdb";

const maps = [
  { src: "shiftData",        dst: "shiftData_v2" },
  { src: "shiftAssignments", dst: "shiftAssignments_v2" },
  { src: "shift_summaries",  dst: "shiftSummaries_v2" }
];

const client = new CosmosClient({ endpoint, key });

function sanitize(doc) {
  const d = { ...doc };
  delete d._rid; delete d._ts; delete d._etag; delete d._self; delete d._attachments;
  return d;
}
function rand() { return Math.random().toString(36).slice(2, 8); }

async function migrateOne(srcName, dstName) {
  const src = client.database(dbId).container(srcName);
  const dst = client.database(dbId).container(dstName);

  const iterator = src.items.query({ query: "SELECT * FROM c" }, { maxItemCount: 200 });

  while (true) {
    const { resources } = await iterator.fetchNext();
    if (!resources || resources.length === 0) break;

    const ops = resources.map((c) => {
      if (!c.date) throw new Error(`Missing date in ${srcName} id=${c.id}`);
      const id = c.id ?? `${srcName}-${c.date}-${rand()}`;
      return {
        operationType: "Upsert",
        resourceBody: { ...sanitize(c), id },
        partitionKey: c.date
      };
    });

    await dst.items.bulk(ops);
  }

  console.log(`Migrated ${srcName} → ${dstName}`);
}

(async () => {
  for (const m of maps) await migrateOne(m.src, m.dst);
  console.log("Done");
})().catch((e) => { console.error(e); process.exit(1); });

// pages/api/zoning.js

import cors from "./_util/cors";
import { getCosmosContainer } from "./_util/cosmos";

const CONTAINER = process.env.ZONING_CONTAINER || "zoning";

export default async function handler(req, res) {
  await cors(req, res);
  try {
    const { date } = req.query;
    if (!date) return res.status(400).json({ error: "Missing ?date" });

    const container = await getCosmosContainer(CONTAINER);
    const id = `zoning_${date}`;

    try {
      // read with PK = date
      const { resource } = await container.item(id, date).read();
      return res.status(200).json(resource || null);
    } catch {
      return res.status(200).json(null);
    }
  } catch (e) {
    console.error("zoning GET error", e);
    return res.status(500).json({ error: "Failed to load zoning map." });
  }
}

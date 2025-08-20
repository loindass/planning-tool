// pages/api/shift-assignments-save.js
import { getContainer } from "../../lib/cosmosClient";

const DB_ID = process.env.DATABASE_ID || "shiftplanningdb";
const CONTAINERS = ["shift_assignments", "shiftAssignments_v2"];

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", ["POST"]);
    return res.status(405).end("Method Not Allowed");
  }

  try {
    const body = req.body || {};
    const date = body.date;
    if (!date) return res.status(400).json({ error: "Missing date in body" });

    const siteId = body.siteId || "NH-01";
    const rows = Array.isArray(body.rows)
      ? body.rows
      : Array.isArray(body.assignments)
      ? body.assignments
      : [];

    const baseDoc = {
      date,
      siteId,
      rows,          // new key
      assignments: rows, // legacy key
      version: 1,
    };

    const { database } = await getContainer(DB_ID);
    const wrote = [];
    const ids = [`assignments_${date}`, `assignments-${date}`];

    for (const containerName of CONTAINERS) {
      try {
        const cont = database.container(containerName);
        for (const id of ids) {
          await cont.items.upsert({ ...baseDoc, id });
          wrote.push(`${containerName}:${id}`);
        }
      } catch {
        // container may not exist; skip
      }
    }

    return res.status(200).json({ ok: true, savedCount: rows.length, wrote });
  } catch (e) {
    console.error("POST /api/shift-assignments-save failed:", e);
    return res.status(500).json({ error: "Failed to save assignments" });
  }
}

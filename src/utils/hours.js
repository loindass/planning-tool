export const BASE_HOURS_PER_ASSOCIATE = 6;

export function calcAssocHours(assoc = {}) {
  let hours = BASE_HOURS_PER_ASSOCIATE;

  if (assoc?.earlyIn8) hours += 2;
  if (assoc?.earlyIn830) hours += 1.5;
  if (assoc?.earlyIn9) hours += 1;
  if (assoc?.lc1) hours += -3.3;
  if (assoc?.lc2) hours += -1.5;
  if (assoc?.lc3) hours += -0.9;
  if (assoc?.lc4) hours += -0.3;
  if (assoc?.nonStockFull) hours += -6;
  if (assoc?.nonStockHalf) hours += -3;
  if (assoc?.callOut) hours = 0;

  return Math.max(0, parseFloat(hours.toFixed(2)));
}

export function sumRosterHours(rows = []) {
  const activeRows = rows.filter((row) => (row?.name || "").trim() !== "");
  return activeRows.reduce((sum, assoc) => sum + calcAssocHours(assoc), 0);
}

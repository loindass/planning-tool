/**
 * Shared date utilities for consistent ISO date handling across the app.
 * All helpers operate on local dates to avoid timezone-induced off-by-one errors.
 */

/**
 * Convert a Date (or value accepted by the Date constructor) to a YYYY-MM-DD string
 * representing the local date.
 *
 * @param {Date|string|number} [value]
 * @returns {string}
 */
export const toISODate = (value = new Date()) => {
  const date = coerceDate(value);
  ensureValidDate(date);
  const offsetMs = date.getTimezoneOffset() * 60000;
  return new Date(date.getTime() - offsetMs).toISOString().slice(0, 10);
};

/**
 * Today's date in YYYY-MM-DD format.
 *
 * @returns {string}
 */
export const isoToday = () => toISODate(new Date());

/**
 * Add `amount` days to the provided ISO date (or Date) and return the result as YYYY-MM-DD.
 *
 * @param {string|Date|number} base
 * @param {number} amount
 * @returns {string}
 */
export const addDays = (base, amount) => {
  const date = coerceDate(base);
  ensureValidDate(date);
  date.setDate(date.getDate() + amount);
  return toISODate(date);
};

/**
 * Extract a YYYY-MM-DD date from a value (commonly a query string).
 * Returns null when the value does not contain a valid ISO date prefix.
 *
 * @param {unknown} value
 * @returns {string | null}
 */
export const parseISODate = (value) => {
  if (typeof value !== "string") return null;
  const match = value.match(/^(\d{4}-\d{2}-\d{2})/);
  return match ? match[1] : null;
};

/* ------------------------------ Internal helpers ------------------------------ */

const coerceDate = (value) => {
  if (value instanceof Date) return new Date(value.getTime());
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return new Date(`${value}T00:00:00`);
  }
  if (typeof value === "number") return new Date(value);
  if (value === undefined) return new Date();
  return new Date(value);
};

const ensureValidDate = (date) => {
  if (Number.isNaN(date.getTime())) {
    throw new RangeError("Invalid time value");
  }
};

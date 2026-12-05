/**
 * Formatting helpers for template placeholders — spec 1.8.
 *
 * Dates and times use the en-MY locale: `2026-12-06` renders as
 * "Sun, 6 Dec 2026" and `14:30` as "2:30 pm" (`00:05` → "12:05 am").
 */

/** Format a price in sen as a display string, e.g. 18000 → "RM 180.00". */
export function formatPrice(priceSen: number): string {
  return `RM ${(priceSen / 100).toFixed(2)}`;
}

/** Format a YYYY-MM-DD string as "Sun, 6 Dec 2026" (en-MY locale). */
export function formatPickupDate(pickupDate: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(pickupDate);
  if (!match) return pickupDate;
  const [, year, month, day] = match;
  // Parsed in local time to avoid timezone shifting of the calendar date.
  const date = new Date(Number(year), Number(month) - 1, Number(day));
  return new Intl.DateTimeFormat("en-MY", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}

/** Format a HH:MM string as "2:30 pm" (en-MY locale, 12-hour clock). */
export function formatPickupTime(pickupTime: string): string {
  const match = /^(\d{2}):(\d{2})$/.exec(pickupTime);
  if (!match) return pickupTime;
  const [, hours, minutes] = match;
  const date = new Date(2000, 0, 1, Number(hours), Number(minutes));
  return new Intl.DateTimeFormat("en-MY", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(date);
}

/** Combine pickup date and time, e.g. "Sun, 6 Dec 2026 at 2:30 pm". */
export function formatPickup(pickupDate: string, pickupTime: string): string {
  return `${formatPickupDate(pickupDate)} at ${formatPickupTime(pickupTime)}`;
}

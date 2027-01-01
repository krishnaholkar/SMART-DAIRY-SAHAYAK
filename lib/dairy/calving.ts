/**
 * Smart Dairy Manager — Exact Calendar-Month Calving Prediction Engine
 *
 * Exact business rules:
 * - Cow:     earliest = crossingDate + 9 calendar months;  latest = earliest + 10 days
 * - Buffalo: earliest = crossingDate + 10 calendar months; latest = earliest + 10 days
 *
 * Calendar arithmetic rules:
 * - Always uses pure UTC date components (YYYY-MM-DD) to avoid DST / timezone shifts.
 * - Month-end clamping: if the target month has fewer days than the crossing day
 *   (e.g., Jan 31 + 1 month -> Feb 28 in non-leap year, Feb 29 in leap year;
 *    May 31 + 9 months -> Feb 28/29), the day is clamped to the last valid day of that month.
 * - Clearly labeled as an ESTIMATE, never a guarantee.
 * - A breeding/crossing event NEVER automatically means pregnancy confirmation.
 */

export type CalvingSpecies = "cow" | "buffalo";

export interface CalvingPrediction {
  species: CalvingSpecies;
  crossingDate: string; // YYYY-MM-DD
  monthsAdded: number;
  earliestExpectedDate: string; // YYYY-MM-DD
  latestExpectedDate: string; // YYYY-MM-DD
  windowDays: number;
  isEstimate: true;
  reminders: CalvingReminderDate[];
}

export interface CalvingReminderDate {
  kind:
    | "before_30"
    | "before_15"
    | "before_7"
    | "before_3"
    | "window_start"
    | "window_mid"
    | "overdue";
  dueDate: string; // YYYY-MM-DD
  dedupeKey: string;
}

function parseIsoDate(dateStr: string): { year: number; month: number; day: number } {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr.trim());
  if (!match) throw new Error(`Invalid ISO date format (expected YYYY-MM-DD): ${dateStr}`);
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const test = new Date(Date.UTC(year, month - 1, day));
  if (
    test.getUTCFullYear() !== year ||
    test.getUTCMonth() + 1 !== month ||
    test.getUTCDate() !== day
  ) {
    throw new Error(`Invalid calendar date: ${dateStr}`);
  }
  return { year, month, day };
}

function formatIsoDate(year: number, month: number, day: number): string {
  return `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

export function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

export function addCalendarMonths(dateStr: string, monthsToAdd: number): string {
  const { year, month, day } = parseIsoDate(dateStr);
  const totalMonths = (year * 12 + (month - 1)) + monthsToAdd;
  const targetYear = Math.floor(totalMonths / 12);
  const targetMonth = (totalMonths % 12) + 1;
  const maxDay = daysInMonth(targetYear, targetMonth);
  const targetDay = Math.min(day, maxDay);
  return formatIsoDate(targetYear, targetMonth, targetDay);
}

export function addDays(dateStr: string, days: number): string {
  const { year, month, day } = parseIsoDate(dateStr);
  const dt = new Date(Date.UTC(year, month - 1, day));
  dt.setUTCDate(dt.getUTCDate() + days);
  return formatIsoDate(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
}

export function calculateCalvingPrediction(
  species: CalvingSpecies,
  crossingDate: string,
  pregnancyRecordId = "preview"
): CalvingPrediction {
  const monthsAdded = species === "cow" ? 9 : 10;
  const earliestExpectedDate = addCalendarMonths(crossingDate, monthsAdded);
  const latestExpectedDate = addDays(earliestExpectedDate, 10);

  const reminders: CalvingReminderDate[] = (
    [
      { kind: "before_30", dueDate: addDays(earliestExpectedDate, -30) },
      { kind: "before_15", dueDate: addDays(earliestExpectedDate, -15) },
      { kind: "before_7", dueDate: addDays(earliestExpectedDate, -7) },
      { kind: "before_3", dueDate: addDays(earliestExpectedDate, -3) },
      { kind: "window_start", dueDate: earliestExpectedDate },
      { kind: "window_mid", dueDate: addDays(earliestExpectedDate, 5) },
      { kind: "overdue", dueDate: addDays(latestExpectedDate, 1) }
    ] as const
  ).map((item) => ({
    ...item,
    dedupeKey: `calving:${pregnancyRecordId}:${item.kind}`
  }));

  return {
    species,
    crossingDate,
    monthsAdded,
    earliestExpectedDate,
    latestExpectedDate,
    windowDays: 10,
    isEstimate: true,
    reminders
  };
}

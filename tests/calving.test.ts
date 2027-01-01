import { describe, it, expect } from "vitest";
import {
  addCalendarMonths,
  addDays,
  calculateCalvingPrediction,
  isLeapYear
} from "@/lib/dairy/calving";

describe("Calving Prediction Engine (exact calendar months)", () => {
  it("calculates cow calving date (+9 calendar months, +10 day window)", () => {
    const result = calculateCalvingPrediction("cow", "2026-01-15", "preg-1");
    expect(result.monthsAdded).toBe(9);
    expect(result.earliestExpectedDate).toBe("2026-10-15");
    expect(result.latestExpectedDate).toBe("2026-10-25");
    expect(result.isEstimate).toBe(true);
    expect(result.reminders).toHaveLength(7);
  });

  it("calculates buffalo calving date (+10 calendar months, +10 day window)", () => {
    const result = calculateCalvingPrediction("buffalo", "2026-01-15", "preg-2");
    expect(result.monthsAdded).toBe(10);
    expect(result.earliestExpectedDate).toBe("2026-11-15");
    expect(result.latestExpectedDate).toBe("2026-11-25");
  });

  it("clamps month-end dates properly in non-leap years (May 31 + 9 months -> Feb 28)", () => {
    const result = calculateCalvingPrediction("cow", "2026-05-31", "preg-nonleap");
    expect(result.earliestExpectedDate).toBe("2027-02-28");
    expect(result.latestExpectedDate).toBe("2027-03-10");
  });

  it("clamps month-end dates properly in leap years (May 31, 2027 + 9 months -> Feb 29, 2028)", () => {
    expect(isLeapYear(2028)).toBe(true);
    expect(isLeapYear(2026)).toBe(false);
    const result = calculateCalvingPrediction("cow", "2027-05-31", "preg-leap");
    expect(result.earliestExpectedDate).toBe("2028-02-29");
    expect(result.latestExpectedDate).toBe("2028-03-10");
  });

  it("handles buffalo crossing on April 30 across leap-year February", () => {
    const result = calculateCalvingPrediction("buffalo", "2027-04-30", "preg-buff-leap");
    expect(result.earliestExpectedDate).toBe("2028-02-29");
    expect(result.latestExpectedDate).toBe("2028-03-10");
  });

  it("handles year rollover cleanly", () => {
    expect(addCalendarMonths("2026-11-20", 9)).toBe("2027-08-20");
    expect(addDays("2026-12-28", 10)).toBe("2027-01-07");
  });

  it("generates unique deduplicated reminder keys per pregnancy record", () => {
    const result = calculateCalvingPrediction("cow", "2026-03-10", "abc-123");
    const keys = result.reminders.map((r) => r.dedupeKey);
    expect(new Set(keys).size).toBe(7);
    expect(keys).toContain("calving:abc-123:before_30");
    expect(keys).toContain("calving:abc-123:overdue");
  });

  it("rejects invalid calendar dates", () => {
    expect(() => calculateCalvingPrediction("cow", "2026-02-30")).toThrow();
    expect(() => calculateCalvingPrediction("cow", "15-01-2026")).toThrow();
  });
});

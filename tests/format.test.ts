import { describe, it, expect } from "vitest";
import { formatINR, formatLitres, rupeesToPaise } from "@/lib/format";

describe("Financial & unit formatting (exact integer paise)", () => {
  it("converts rupees to exact integer paise without float errors", () => {
    expect(rupeesToPaise("19.99")).toBe(1999);
    expect(rupeesToPaise("100")).toBe(10000);
    expect(rupeesToPaise("1,250.5")).toBe(125050);
    expect(rupeesToPaise("-42.75")).toBe(-4275);
  });

  it("rejects malformed rupee strings", () => {
    expect(() => rupeesToPaise("10.123")).toThrow();
    expect(() => rupeesToPaise("abc")).toThrow();
  });

  it("formats INR with Indian numbering and symbol", () => {
    expect(formatINR(12500000)).toBe("₹1,25,000");
    expect(formatINR(12550)).toBe("₹125.50");
    expect(formatINR(-50000)).toBe("-₹500");
    expect(formatINR(0, true)).toBe("₹0.00");
  });

  it("formats litres safely", () => {
    expect(formatLitres(12.5)).toBe("12.5 L");
    expect(formatLitres(null)).toBe("0 L");
    expect(formatLitres("")).toBe("0 L");
  });
});

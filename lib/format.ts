/**
 * Formatting helpers for Indian dairy farmers.
 * All money math uses exact integer paise (BIGINT / safe integer) — never floats.
 */

export function formatINR(paise: number | bigint, showDecimals = false): string {
  const big = typeof paise === "bigint" ? paise : BigInt(Math.round(paise));
  const isNegative = big < BigInt(0);
  const abs = isNegative ? -big : big;
  const rupees = abs / BigInt(100);
  const remPaise = abs % BigInt(100);

  const rupeeStr = new Intl.NumberFormat("en-IN").format(rupees);
  const sign = isNegative ? "-" : "";

  if (!showDecimals && remPaise === BigInt(0)) {
    return `${sign}₹${rupeeStr}`;
  }
  const paiseStr = remPaise.toString().padStart(2, "0");
  return `${sign}₹${rupeeStr}.${paiseStr}`;
}

export function rupeesToPaise(input: string | number): number {
  const raw = String(input).trim().replaceAll(",", "");
  if (!/^-?\d+(\.\d{1,2})?$/.test(raw)) {
    throw new Error(`Invalid rupee amount: ${input}`);
  }
  const negative = raw.startsWith("-");
  const unsigned = negative ? raw.slice(1) : raw;
  const [rupeePart, paisePart = ""] = unsigned.split(".");
  const total = Number(rupeePart) * 100 + Number(paisePart.padEnd(2, "0"));
  if (!Number.isSafeInteger(total)) {
    throw new Error("Amount exceeds safe integer range.");
  }
  return negative ? -total : total;
}

export function formatDateIN(dateInput: string | Date | null | undefined, lang: "hi" | "en" = "hi"): string {
  if (!dateInput) return "—";
  const date = typeof dateInput === "string" ? new Date(dateInput) : dateInput;
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat(lang === "hi" ? "hi-IN" : "en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kolkata"
  }).format(date);
}

export function formatLitres(value: number | string | null | undefined): string {
  if (value === null || value === undefined || value === "") return "0 L";
  const num = Number(value);
  if (!Number.isFinite(num)) return "0 L";
  return `${new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 }).format(num)} L`;
}

export function getTodayIST(): string {
  // Returns YYYY-MM-DD in Asia/Kolkata timezone
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).format(new Date());
}

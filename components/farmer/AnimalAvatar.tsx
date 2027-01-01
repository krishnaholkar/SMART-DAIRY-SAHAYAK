"use client";

export type AnimalAvatarType = "cow" | "buffalo" | "calf" | "other";

const STYLES: Record<
  AnimalAvatarType,
  { bg: string; ring: string; emoji: string; labelHi: string; labelEn: string }
> = {
  cow: {
    bg: "bg-gradient-to-br from-emerald-50 to-amber-50",
    ring: "ring-emerald-200",
    emoji: "🐄",
    labelHi: "गाय",
    labelEn: "Cow"
  },
  buffalo: {
    bg: "bg-gradient-to-br from-slate-100 to-emerald-50",
    ring: "ring-slate-300",
    emoji: "🐃",
    labelHi: "भैंस",
    labelEn: "Buffalo"
  },
  calf: {
    bg: "bg-gradient-to-br from-amber-50 to-orange-50",
    ring: "ring-amber-200",
    emoji: "🐮",
    labelHi: "बछिया/बछड़ा",
    labelEn: "Calf"
  },
  other: {
    bg: "bg-gradient-to-br from-teal-50 to-slate-50",
    ring: "ring-teal-200",
    emoji: "🐾",
    labelHi: "अन्य",
    labelEn: "Other"
  }
};

export function AnimalAvatar({
  type,
  size = "md"
}: {
  type: AnimalAvatarType;
  size?: "sm" | "md" | "lg";
}) {
  const meta = STYLES[type] || STYLES.other;
  const dims =
    size === "sm"
      ? "h-10 w-10 text-xl"
      : size === "lg"
      ? "h-16 w-16 text-4xl"
      : "h-14 w-14 text-3xl";

  return (
    <div
      aria-label={meta.labelEn}
      className={`grid shrink-0 place-items-center rounded-2xl ring-2 ${meta.bg} ${meta.ring} ${dims} shadow-xs`}
    >
      <span
        className="inline-block animate-[bounce_3.5s_ease-in-out_infinite] select-none"
        style={{ animationDelay: type === "buffalo" ? "0.6s" : type === "calf" ? "1.1s" : "0s" }}
        aria-hidden="true"
      >
        {meta.emoji}
      </span>
    </div>
  );
}

"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Languages } from "lucide-react";
import type { Locale } from "@/lib/i18n/messages";

export function LanguageSwitcher({ currentLocale }: { currentLocale: Locale }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  async function toggleLanguage() {
    const nextLocale: Locale = currentLocale === "hi" ? "en" : "hi";
    setLoading(true);
    try {
      const res = await fetch("/api/lang", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ locale: nextLocale })
      });
      if (res.ok) {
        router.refresh();
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <button
      type="button"
      onClick={toggleLanguage}
      disabled={loading}
      className="btn btn-outline min-h-[42px] px-3 text-sm font-bold"
      aria-label={currentLocale === "hi" ? "Switch to English" : "हिंदी में बदलें"}
    >
      <Languages size={17} aria-hidden="true" />
      <span>{currentLocale === "hi" ? "English" : "हिंदी"}</span>
    </button>
  );
}

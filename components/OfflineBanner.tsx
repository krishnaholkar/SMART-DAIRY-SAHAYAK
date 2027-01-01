"use client";

import { useEffect, useState } from "react";
import { WifiOff } from "lucide-react";
import { getMessages, type Locale } from "@/lib/i18n/messages";

export function OfflineBanner({ locale }: { locale: Locale }) {
  const [isOffline, setIsOffline] = useState(false);

  useEffect(() => {
    setIsOffline(!navigator.onLine);
    const handleOnline = () => setIsOffline(false);
    const handleOffline = () => setIsOffline(true);
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  if (!isOffline) return null;
  const t = getMessages(locale);

  return (
    <div
      role="status"
      aria-live="polite"
      className="flex items-center justify-center gap-2 bg-amber-100 px-4 py-2 text-center text-sm font-semibold text-amber-950 border-b border-amber-300"
    >
      <WifiOff size={16} aria-hidden="true" />
      <span>{t.dashboard.offlineBanner}</span>
    </div>
  );
}

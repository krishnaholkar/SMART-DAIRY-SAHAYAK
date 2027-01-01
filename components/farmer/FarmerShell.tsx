"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, Milk, Users, Wallet, PawPrint, CalendarHeart } from "lucide-react";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { LogoutButton } from "@/components/auth/LogoutButton";
import { ChromeVoiceHelper } from "@/components/farmer/ChromeVoiceHelper";
import type { Locale } from "@/lib/i18n/messages";

interface FarmerShellProps {
  farmName: string;
  farmerName: string;
  locale: Locale;
  logoutLabel: string;
  children: React.ReactNode;
}

const NAV_ITEMS = [
  { href: "/farmer/dashboard", hi: "होम", en: "Home", icon: Home },
  { href: "/farmer/animals", hi: "पशु", en: "Animals", icon: PawPrint },
  { href: "/farmer/milk", hi: "दूध", en: "Milk", icon: Milk },
  { href: "/farmer/customers", hi: "ग्राहक", en: "Customers", icon: Users },
  { href: "/farmer/accounts", hi: "हिसाब", en: "Accounts", icon: Wallet },
  { href: "/farmer/operations", hi: "ब्याना/टीका", en: "Care", icon: CalendarHeart }
];

export function FarmerShell({
  farmName,
  farmerName,
  locale,
  logoutLabel,
  children
}: FarmerShellProps) {
  const pathname = usePathname();
  const isHi = locale === "hi";

  return (
    <div className="min-h-screen pb-24 md:pb-8">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 border-b border-[#dce5dc] bg-white/95 backdrop-blur">
        <div className="container flex flex-wrap items-center justify-between gap-3 py-3">
          <Link href="/farmer/dashboard" className="flex items-center gap-2.5">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-[#176b43] text-lg text-white">
              🥛
            </span>
            <div className="leading-tight">
              <p className="text-sm font-black text-[#17231d] sm:text-base">{farmName}</p>
              <p className="text-xs font-semibold text-[#176b43]">{farmerName}</p>
            </div>
          </Link>

          <nav className="hidden items-center gap-1 md:flex" aria-label="Farmer navigation">
            {NAV_ITEMS.map(({ href, hi, en, icon: Icon }) => {
              const active = pathname === href || pathname.startsWith(`${href}/`);
              return (
                <Link
                  key={href}
                  href={href}
                  className={`flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-sm font-bold transition ${
                    active
                      ? "bg-[#176b43] text-white"
                      : "text-[#17231d] hover:bg-[#eff7f2]"
                  }`}
                >
                  <Icon size={16} aria-hidden="true" />
                  <span>{isHi ? hi : en}</span>
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-2">
            <LanguageSwitcher currentLocale={locale} />
            <LogoutButton label={logoutLabel} />
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="container py-5 sm:py-7 space-y-5">{children}</main>

      {/* Mobile Bottom Navigation */}
      <nav
        className="fixed bottom-0 left-0 right-0 z-40 grid grid-cols-6 border-t border-[#dce5dc] bg-white/98 px-1 py-1.5 md:hidden"
        aria-label="Mobile navigation"
      >
        {NAV_ITEMS.map(({ href, hi, en, icon: Icon }) => {
          const active = pathname === href || pathname.startsWith(`${href}/`);
          return (
            <Link
              key={href}
              href={href}
              className={`flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[10px] font-bold transition ${
                active ? "bg-[#e6f3ec] text-[#176b43]" : "text-[#5a6960]"
              }`}
            >
              <Icon size={18} aria-hidden="true" />
              <span>{isHi ? hi : en}</span>
            </Link>
          );
        })}
      </nav>

      {/* Chrome-only Hindi Voice Helper (renders nothing on other browsers) */}
      <ChromeVoiceHelper isHi={isHi} />
    </div>
  );
}

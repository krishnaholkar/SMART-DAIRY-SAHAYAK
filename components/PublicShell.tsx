import Link from "next/link";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { getMessages, type Locale } from "@/lib/i18n/messages";

export function PublicHeader({ locale }: { locale: Locale }) {
  const t = getMessages(locale);

  return (
    <header className="sticky top-0 z-20 border-b border-[#dce5dc] bg-white/95 backdrop-blur">
      <div className="container flex flex-wrap items-center justify-between gap-3 py-3">
        <Link href="/" className="flex items-center gap-2.5 text-lg font-extrabold text-[#115333]">
          <span
            className="grid h-10 w-10 place-items-center rounded-xl bg-[#e6f3ec] text-2xl"
            aria-hidden="true"
          >
            🐄
          </span>
          <span className="leading-tight">
            {t.brand}
            <span className="block text-[11px] font-medium text-[#52665a]">{t.tagline}</span>
          </span>
        </Link>

        {/* Public navigation intentionally never contains any admin links */}
        <nav className="flex flex-wrap items-center gap-2">
          <LanguageSwitcher currentLocale={locale} />
          <Link className="btn btn-secondary min-h-[42px] px-4 text-sm" href="/farmer/login">
            {t.nav.login}
          </Link>
          <Link className="btn min-h-[42px] px-4 text-sm" href="/farmer/register">
            {t.nav.register}
          </Link>
        </nav>
      </div>
    </header>
  );
}

export function PublicFooter({ locale }: { locale: Locale }) {
  const t = getMessages(locale);

  return (
    <footer className="mt-16 border-t border-[#dce5dc] bg-white py-8">
      <div className="container flex flex-col gap-4 text-sm sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="font-extrabold text-[#115333]">{t.brand}</p>
          <p className="muted mt-1">{t.tagline}</p>
        </div>
        <div className="flex flex-wrap gap-5 font-semibold text-[#315140]">
          <Link href="/contact" className="hover:underline">
            {t.nav.contact}
          </Link>
          <Link href="/privacy" className="hover:underline">
            {t.nav.privacy}
          </Link>
          <Link href="/terms" className="hover:underline">
            {t.nav.terms}
          </Link>
        </div>
      </div>
    </footer>
  );
}

import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { getServerTranslations } from "@/lib/i18n/server";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { VerifyOtpForm } from "@/components/auth/VerifyOtpForm";

export default async function VerifyOtpPage({
  searchParams
}: {
  searchParams: Promise<{ email?: string; wait?: string }>;
}) {
  const { locale } = await getServerTranslations();
  const isHi = locale === "hi";
  const params = await searchParams;
  const maskedEmail = typeof params.email === "string" ? params.email : "";
  const initialCooldown = Math.max(0, Math.min(300, Number(params.wait || 60)));

  return (
    <main className="container grid min-h-screen place-items-center py-8">
      <section className="card w-full max-w-md">
        <div className="flex items-center justify-between gap-2">
          <Link href="/farmer/login" className="text-sm font-bold text-[#176b43] hover:underline">
            {isHi ? "← लॉगिन" : "← Login"}
          </Link>
          <LanguageSwitcher currentLocale={locale} />
        </div>

        <div className="mt-4 inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-[#e6f3ec] text-[#176b43]">
          <ShieldCheck size={28} aria-hidden="true" />
        </div>

        <h1 className="mt-3 text-2xl font-black">
          {isHi ? "चरण 2: ईमेल OTP सत्यापन" : "Step 2: Email OTP Verification"}
        </h1>

        <VerifyOtpForm
          locale={locale}
          maskedEmail={maskedEmail}
          initialCooldown={Number.isFinite(initialCooldown) ? initialCooldown : 60}
        />
      </section>
    </main>
  );
}

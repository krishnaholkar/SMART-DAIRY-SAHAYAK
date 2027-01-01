import Link from "next/link";
import { getServerTranslations } from "@/lib/i18n/server";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { ResetPasswordForm } from "@/components/auth/ResetPasswordForm";

export default async function ResetPasswordPage() {
  const { locale } = await getServerTranslations();
  const isHi = locale === "hi";

  return (
    <main className="container grid min-h-screen place-items-center py-8">
      <section className="card w-full max-w-md">
        <div className="flex items-center justify-between gap-2">
          <Link href="/farmer/login" className="text-sm font-bold text-[#176b43] hover:underline">
            {isHi ? "← लॉगिन" : "← Login"}
          </Link>
          <LanguageSwitcher currentLocale={locale} />
        </div>

        <h1 className="mt-4 text-2xl font-black">
          {isHi ? "नया पासवर्ड सेट करें" : "Set New Password"}
        </h1>
        <p className="muted mt-1 text-sm">
          {isHi
            ? "कम से कम 12 अक्षरों का नया मजबूत पासवर्ड चुनें।"
            : "Choose a strong new password with at least 12 characters."}
        </p>

        <ResetPasswordForm locale={locale} />
      </section>
    </main>
  );
}

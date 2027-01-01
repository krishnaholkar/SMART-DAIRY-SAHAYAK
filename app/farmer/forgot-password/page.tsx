import Link from "next/link";
import { getServerTranslations } from "@/lib/i18n/server";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { ForgotPasswordForm } from "@/components/auth/ForgotPasswordForm";

export default async function ForgotPasswordPage() {
  const { locale } = await getServerTranslations();
  const isHi = locale === "hi";

  return (
    <main className="container grid min-h-screen place-items-center py-8">
      <section className="card w-full max-w-md">
        <div className="flex items-center justify-between gap-2">
          <Link href="/farmer/login" className="text-sm font-bold text-[#176b43] hover:underline">
            {isHi ? "← लॉगिन पर वापस जाएं" : "← Back to Login"}
          </Link>
          <LanguageSwitcher currentLocale={locale} />
        </div>

        <h1 className="mt-4 text-2xl font-black">
          {isHi ? "पासवर्ड रीसेट करें" : "Reset Password"}
        </h1>
        <p className="muted mt-1 text-sm">
          {isHi
            ? "अपने अकाउंट से जुड़ा ईमेल दर्ज करें। हम आपको सुरक्षित रीसेट लिंक भेजेंगे।"
            : "Enter the email linked to your account. We will send you a secure reset link."}
        </p>

        <ForgotPasswordForm locale={locale} />
      </section>
    </main>
  );
}

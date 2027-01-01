import Link from "next/link";
import { getServerTranslations } from "@/lib/i18n/server";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { FarmerLoginForm } from "@/components/auth/FarmerLoginForm";

export default async function FarmerLoginPage({
  searchParams
}: {
  searchParams: Promise<{ verified?: string; reason?: string }>;
}) {
  const { locale } = await getServerTranslations();
  const isHi = locale === "hi";
  const params = await searchParams;

  let notice: string | null = null;
  if (params.verified === "1") {
    notice = isHi
      ? "आपका ईमेल सफलतापूर्वक सत्यापित हो गया है! अब लॉगिन करें और ईमेल OTP डालें।"
      : "Your email is verified! You can now sign in with your password and email OTP.";
  } else if (params.reason === "auth_required") {
    notice = isHi
      ? "डैशबोर्ड देखने के लिए कृपया पासवर्ड और ईमेल OTP से लॉगिन करें।"
      : "Please sign in with your password and email OTP to access your dashboard.";
  }

  return (
    <main className="container grid min-h-screen place-items-center py-8">
      <section className="card w-full max-w-md">
        <div className="flex items-center justify-between gap-2">
          <Link href="/" className="text-sm font-bold text-[#176b43] hover:underline">
            {isHi ? "← मुख्य पेज" : "← Home"}
          </Link>
          <LanguageSwitcher currentLocale={locale} />
        </div>

        <h1 className="mt-4 text-2xl font-black sm:text-3xl">
          {isHi ? "किसान लॉगिन" : "Farmer Login"}
        </h1>
        <p className="muted mt-1 text-sm">
          {isHi
            ? "अपने फार्म का सुरक्षित रिकॉर्ड देखने के लिए लॉगिन करें।"
            : "Sign in to access your private dairy farm records."}
        </p>

        <FarmerLoginForm locale={locale} notice={notice} />

        <div className="mt-5 flex flex-wrap justify-between gap-2 text-sm">
          <Link className="font-bold text-[#176b43] underline" href="/farmer/register">
            {isHi ? "नया अकाउंट बनाएं" : "Create account"}
          </Link>
          <Link className="font-bold text-[#176b43] underline" href="/farmer/forgot-password">
            {isHi ? "पासवर्ड भूल गए?" : "Forgot password?"}
          </Link>
        </div>
      </section>
    </main>
  );
}

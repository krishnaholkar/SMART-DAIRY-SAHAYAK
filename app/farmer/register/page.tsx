import Link from "next/link";
import { getServerTranslations } from "@/lib/i18n/server";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { FarmerRegisterForm } from "@/components/auth/FarmerRegisterForm";

export default async function RegisterPage() {
  const { locale } = await getServerTranslations();
  const isHi = locale === "hi";

  return (
    <main className="container grid min-h-screen place-items-center py-8">
      <section className="card w-full max-w-lg">
        <div className="flex items-center justify-between gap-2">
          <Link href="/" className="text-sm font-bold text-[#176b43] hover:underline">
            {isHi ? "← मुख्य पेज" : "← Home"}
          </Link>
          <LanguageSwitcher currentLocale={locale} />
        </div>

        <h1 className="mt-4 text-2xl font-black sm:text-3xl">
          {isHi ? "किसान रजिस्ट्रेशन" : "Farmer Registration"}
        </h1>
        <p className="muted mt-1 text-sm">
          {isHi
            ? "शुरुआत में बिल्कुल मुफ्त। अपना अकाउंट और डेयरी फार्म बनाने के लिए नीचे जानकारी भरें।"
            : "Free at launch. Fill in your details below to create your account and dairy farm."}
        </p>

        <FarmerRegisterForm locale={locale} />

        <p className="mt-5 text-center text-sm muted">
          {isHi ? "पहले से अकाउंट है?" : "Already have an account?"}{" "}
          <Link href="/farmer/login" className="font-bold text-[#176b43] underline">
            {isHi ? "लॉगिन करें" : "Sign in"}
          </Link>
        </p>
      </section>
    </main>
  );
}

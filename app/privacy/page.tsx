import type { Metadata } from "next";
import Link from "next/link";
import { getServerTranslations } from "@/lib/i18n/server";
import { PublicHeader, PublicFooter } from "@/components/PublicShell";

export const metadata: Metadata = {
  title: "गोपनीयता नीति / Privacy Policy"
};

export default async function PrivacyPage() {
  const { locale } = await getServerTranslations();
  const isHi = locale === "hi";

  return (
    <div className="min-h-screen flex flex-col">
      <PublicHeader locale={locale} />
      <main className="container flex-1 py-12">
        <article className="mx-auto max-w-3xl card space-y-5">
          <Link href="/" className="text-sm font-bold text-[#176b43] hover:underline">
            {isHi ? "← मुख्य पेज पर वापस जाएं" : "← Back to Home"}
          </Link>
          <h1 className="text-3xl font-black">
            {isHi ? "गोपनीयता नीति (Privacy Policy)" : "Privacy Policy"}
          </h1>
          <p className="muted text-sm">
            {isHi ? "अंतिम अपडेट: 28 दिसंबर 2026" : "Last updated: 28 December 2026"}
          </p>

          <section className="space-y-2">
            <h2 className="text-xl font-extrabold">
              {isHi ? "1. हम कौन-सी जानकारी लेते हैं" : "1. Information We Collect"}
            </h2>
            <p className="muted text-sm">
              {isHi
                ? "रजिस्ट्रेशन के समय हम आपका नाम, ईमेल, मोबाइल नंबर, फार्म का नाम और आपके द्वारा दर्ज किए गए डेयरी रिकॉर्ड (पशु, दूध, आमदनी, खर्च, ग्राहक और स्वास्थ्य जानकारी) सुरक्षित रूप से स्टोर करते हैं।"
                : "We collect your name, email address, mobile number, farm name, and the dairy records you choose to enter (animals, milk, income, expenses, customers, and health records)."}
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-xl font-extrabold">
              {isHi ? "2. आपके डेटा की सुरक्षा" : "2. Data Isolation & Security"}
            </h2>
            <p className="muted text-sm">
              {isHi
                ? "हर किसान का डेटा PostgreSQL Row Level Security (RLS) से अलग रखा जाता है। एक किसान दूसरे किसान का कोई भी रिकॉर्ड नहीं देख सकता। हर लॉगिन पर पासवर्ड के बाद ईमेल OTP सत्यापन अनिवार्य है और सत्र टोकन HttpOnly सुरक्षित कुकी में रखे जाते हैं।"
                : "Every farm's data is isolated using PostgreSQL Row Level Security (RLS). No farmer can read or modify another farmer's records. Login requires mandatory password plus single-use email OTP verification, with tokens kept in HttpOnly cookies."}
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-xl font-extrabold">
              {isHi ? "3. डेटा साझा न करना और नियंत्रण" : "3. No Selling of Data & Retention"}
            </h2>
            <p className="muted text-sm">
              {isHi
                ? "हम किसानों का व्यक्तिगत या वित्तीय डेटा किसी तीसरे पक्ष को नहीं बेचते। आप अपने रिकॉर्ड सुरक्षित रूप से रख सकते हैं और भविष्य में किसी प्लान के बदलने पर भी आपका पुराना ऐतिहासिक डेटा मिटाया या लॉक नहीं किया जाएगा।"
                : "We do not sell farmers' personal or financial data. Historical farm records are preserved and never deleted merely because a future optional subscription plan expires."}
            </p>
          </section>
        </article>
      </main>
      <PublicFooter locale={locale} />
    </div>
  );
}

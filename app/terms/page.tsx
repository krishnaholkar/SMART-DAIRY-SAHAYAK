import type { Metadata } from "next";
import Link from "next/link";
import { getServerTranslations } from "@/lib/i18n/server";
import { PublicHeader, PublicFooter } from "@/components/PublicShell";

export const metadata: Metadata = {
  title: "नियम और शर्तें / Terms & Conditions"
};

export default async function TermsPage() {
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
            {isHi ? "नियम और शर्तें (Terms & Conditions)" : "Terms & Conditions"}
          </h1>
          <p className="muted text-sm">
            {isHi ? "अंतिम अपडेट: 28 दिसंबर 2026" : "Last updated: 28 December 2026"}
          </p>

          <section className="space-y-2">
            <h2 className="text-xl font-extrabold">
              {isHi ? "1. मुफ्त लॉन्च सेवा" : "1. Free Launch Access"}
            </h2>
            <p className="muted text-sm">
              {isHi
                ? "Smart Dairy Manager लॉन्च के समय किसानों के लिए पूरी तरह मुफ्त है। अभी कोई पेमेंट गेटवे, सब्सक्रिप्शन या स्वचालित बिलिंग लागू नहीं है।"
                : "Smart Dairy Manager is completely free for farmers at launch, with no payment gateway, subscriptions, or automatic billing."}
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-xl font-extrabold">
              {isHi ? "2. खाते की सुरक्षा" : "2. Account Security"}
            </h2>
            <p className="muted text-sm">
              {isHi
                ? "कृपया अपना पासवर्ड और ईमेल OTP किसी के साथ साझा न करें। हर किसान अपने खाते में दर्ज किए गए वित्तीय और पशु रिकॉर्ड की शुद्धता के लिए स्वयं जिम्मेदार है।"
                : "Never share your password or email OTP. You are responsible for keeping your credentials safe and verifying the accuracy of your farm records."}
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-xl font-extrabold">
              {isHi ? "3. अनुमानित जानकारी और पशु स्वास्थ्य सूचना" : "3. Estimates & Veterinary Disclaimer"}
            </h2>
            <p className="muted text-sm">
              {isHi
                ? "ब्याने की तारीख़ें केवल कैलेंडर आधारित अनुमान हैं, गारंटी नहीं। यह ऐप या कोई भी AI सहायक पशुओं की बीमारी का निदान (diagnosis) या दवा निर्धारित (prescription) नहीं करता — हमेशा योग्य पशु चिकित्सक से सलाह लें।"
                : "Calving dates are calendar-based estimates, not guarantees. Neither the app nor any AI assistant diagnoses animal illnesses or prescribes medication — always consult a qualified veterinarian."}
            </p>
          </section>
        </article>
      </main>
      <PublicFooter locale={locale} />
    </div>
  );
}

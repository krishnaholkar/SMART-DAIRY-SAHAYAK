import type { Metadata } from "next";
import Link from "next/link";
import { Mail, Phone, Clock } from "lucide-react";
import { getServerTranslations } from "@/lib/i18n/server";
import { PublicHeader, PublicFooter } from "@/components/PublicShell";

export const metadata: Metadata = {
  title: "संपर्क करें / Contact Us"
};

export default async function ContactPage() {
  const { locale } = await getServerTranslations();
  const isHi = locale === "hi";

  return (
    <div className="min-h-screen flex flex-col">
      <PublicHeader locale={locale} />
      <main className="container flex-1 py-12">
        <div className="mx-auto max-w-2xl card">
          <Link href="/" className="text-sm font-bold text-[#176b43] hover:underline">
            {isHi ? "← मुख्य पेज पर वापस जाएं" : "← Back to Home"}
          </Link>
          <h1 className="mt-4 text-3xl font-black">
            {isHi ? "संपर्क और सहायता" : "Contact & Support"}
          </h1>
          <p className="muted mt-2">
            {isHi
              ? "अगर आपको लॉगिन, OTP, खाता सेटअप या डेयरी रिकॉर्ड में कोई समस्या आ रही है तो हमसे संपर्क करें।"
              : "Reach out if you need help with login, OTP verification, onboarding, or your farm records."}
          </p>

          <div className="mt-6 space-y-4">
            <div className="flex items-start gap-3 rounded-xl border border-[#dce5dc] bg-[#f7faf7] p-4">
              <Mail className="mt-0.5 text-[#176b43]" size={20} aria-hidden="true" />
              <div>
                <p className="font-bold">{isHi ? "सहायता ईमेल" : "Support Email"}</p>
                <p className="muted text-sm">support@smartdairymanager.in (सेटअप के बाद अपना ईमेल जोड़ें)</p>
              </div>
            </div>
            <div className="flex items-start gap-3 rounded-xl border border-[#dce5dc] bg-[#f7faf7] p-4">
              <Phone className="mt-0.5 text-[#176b43]" size={20} aria-hidden="true" />
              <div>
                <p className="font-bold">{isHi ? "सहायता फोन" : "Support Phone"}</p>
                <p className="muted text-sm">{isHi ? "प्लेटफॉर्म सेटिंग्स से अपडेट करें।" : "Configure from platform settings."}</p>
              </div>
            </div>
            <div className="flex items-start gap-3 rounded-xl border border-[#dce5dc] bg-[#f7faf7] p-4">
              <Clock className="mt-0.5 text-[#176b43]" size={20} aria-hidden="true" />
              <div>
                <p className="font-bold">{isHi ? "सहायता समय" : "Support Hours"}</p>
                <p className="muted text-sm">
                  {isHi ? "सोमवार से शनिवार, सुबह 9:00 से शाम 6:00 बजे (IST)" : "Monday to Saturday, 9:00 AM – 6:00 PM IST"}
                </p>
              </div>
            </div>
          </div>
        </div>
      </main>
      <PublicFooter locale={locale} />
    </div>
  );
}

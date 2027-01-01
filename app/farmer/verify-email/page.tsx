import Link from "next/link";
import { MailCheck } from "lucide-react";
import { getServerTranslations } from "@/lib/i18n/server";

export default async function VerifyEmailPage() {
  const { locale } = await getServerTranslations();
  const isHi = locale === "hi";

  return (
    <main className="container grid min-h-screen place-items-center py-8">
      <section className="card w-full max-w-md text-center space-y-4">
        <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-[#e6f3ec] text-[#176b43]">
          <MailCheck size={30} aria-hidden="true" />
        </div>
        <h1 className="text-2xl font-black">
          {isHi ? "अपना ईमेल सत्यापित करें" : "Verify Your Email"}
        </h1>
        <p className="muted text-sm">
          {isHi
            ? "रजिस्ट्रेशन के बाद हमने आपके ईमेल पर एक सत्यापन लिंक भेजा है। कृपया अपना इनबॉक्स (या स्पैम फ़ोल्डर) खोलें और लिंक पर क्लिक करें। उसके बाद ही आप लॉगिन और OTP चरण पूरा कर पाएंगे।"
            : "We sent a verification link to your email address. Please check your inbox (or spam folder) and click the link to activate your account before signing in."}
        </p>
        <div className="flex flex-col gap-2 pt-2">
          <Link href="/farmer/login" className="btn w-full">
            {isHi ? "लॉगिन पेज पर जाएं" : "Go to Login"}
          </Link>
          <Link href="/" className="btn btn-secondary w-full">
            {isHi ? "मुख्य पेज" : "Back to Home"}
          </Link>
        </div>
      </section>
    </main>
  );
}

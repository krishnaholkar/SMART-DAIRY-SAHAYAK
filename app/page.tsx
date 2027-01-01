import Link from "next/link";
import {
  Milk,
  Wallet,
  CalendarDays,
  ShieldCheck,
  Languages,
  Smartphone,
  Users,
  Stethoscope,
  Sparkles,
  CheckCircle2
} from "lucide-react";
import { getServerTranslations } from "@/lib/i18n/server";
import { PublicHeader, PublicFooter } from "@/components/PublicShell";

export default async function HomePage() {
  const { locale, t } = await getServerTranslations();
  const isHi = locale === "hi";

  const benefits = isHi
    ? [
        "कागज़ की डायरी खोने का डर नहीं — आपका हिसाब सुरक्षित ऑनलाइन रहता है।",
        "आमदनी, खर्च, बाकी पैसा और मुनाफा एक नज़र में साफ़ दिखाई देता है।",
        "बड़े बटन और सरल हिंदी भाषा — साधारण स्मार्टफोन पर बेहद आसान।",
        "हर किसान का फार्म डेटा बिल्कुल अलग और सुरक्षित रहता है।"
      ]
    : [
        "No more lost paper notebooks — your farm records stay safe and backed up.",
        "See income, expenses, pending customer money, and profit at a glance.",
        "Large buttons and plain Hindi/English text — made for ordinary smartphones.",
        "Every farmer's records are strictly isolated and private."
      ];

  const features = isHi
    ? [
        { icon: Milk, title: "दूध का हिसाब", desc: "सुबह और शाम का कुल व पशु-वार दूध लीटर में दर्ज करें।" },
        { icon: Wallet, title: "आमदनी और खर्च", desc: "नकद, बैंक और UPI के साथ पूरा डेयरी हिसाब और मुनाफा।" },
        { icon: Users, title: "ग्राहक और बाकी पैसा", desc: "रोज़ की दूध डिलीवरी, मासिक बिल और उधार का सही रिकॉर्ड।" },
        { icon: CalendarDays, title: "ब्याने का अनुमान", desc: "गाय (+9 माह) और भैंस (+10 माह) की अनुमानित तारीख़ की रेंज।" },
        { icon: Stethoscope, title: "स्वास्थ्य और टीकाकरण", desc: "टीका, दवाई, डॉक्टर विज़िट और समय पर याद दिलाने वाले रिमाइंडर।" },
        { icon: ShieldCheck, title: "2-स्टेप सुरक्षित लॉगिन", desc: "पासवर्ड के साथ हर लॉगिन पर ईमेल OTP सुरक्षा।" },
        { icon: Languages, title: "हिंदी और English", desc: "जब चाहें एक क्लिक में अपनी भाषा बदलें।" },
        { icon: Smartphone, title: "मोबाइल और कम इंटरनेट", desc: "धीमे इंटरनेट और छोटे स्क्रीन पर भी तेज़ और आसान उपयोग।" },
        { icon: Sparkles, title: "शुरुआत में बिल्कुल मुफ्त", desc: "कोई सब्सक्रिप्शन, पेवॉल या छिपा हुआ शुल्क नहीं।" }
      ]
    : [
        { icon: Milk, title: "Milk Tracking", desc: "Record morning and evening milk per animal and total daily litres." },
        { icon: Wallet, title: "Income & Expenses", desc: "Track cash, bank, UPI, and exact profit using integer-paise math." },
        { icon: Users, title: "Customers & Dues", desc: "Daily milk deliveries, monthly bills, advances, and pending balances." },
        { icon: CalendarDays, title: "Calving Estimates", desc: "Exact calendar-month ranges for cows (+9 mo) and buffaloes (+10 mo)." },
        { icon: Stethoscope, title: "Health & Vaccines", desc: "Vaccination, deworming, treatments, and timely reminders." },
        { icon: ShieldCheck, title: "Mandatory 2-Step Login", desc: "Every farmer login requires both password and single-use email OTP." },
        { icon: Languages, title: "Hindi & English", desc: "Switch language anytime with a single tap." },
        { icon: Smartphone, title: "Mobile-First", desc: "Designed for small Android screens and slow rural networks." },
        { icon: Sparkles, title: "Free at Launch", desc: "No subscriptions, payment gateways, or paywalls at launch." }
      ];

  const previewLabels = isHi
    ? ["कुल पशु", "आज का दूध", "आज की आमदनी", "आज का खर्च"]
    : ["Total Animals", "Today's Milk", "Today's Income", "Today's Expense"];

  return (
    <div className="min-h-screen flex flex-col">
      <PublicHeader locale={locale} />

      <main className="flex-1">
        {/* Hero */}
        <section className="container grid gap-10 py-12 md:grid-cols-2 md:items-center md:py-16">
          <div>
            <span className="badge-free">
              <CheckCircle2 size={16} aria-hidden="true" />
              {t.freeLaunchBadge}
            </span>
            <p className="mt-4 text-sm font-bold text-[#176b43]">{t.hero.eyebrow}</p>
            <h1 className="mt-2 text-3xl font-black leading-tight text-[#102218] sm:text-5xl">
              {t.hero.title}
            </h1>
            <p className="muted mt-4 text-base sm:text-lg">{t.hero.subtitle}</p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link className="btn" href="/farmer/register">
                {t.hero.ctaStart}
              </Link>
              <Link className="btn btn-secondary" href="/farmer/login">
                {t.hero.ctaLogin}
              </Link>
            </div>
          </div>

          <div className="card">
            <div className="rounded-2xl border border-[#cde3d5] bg-[#eff7f2] p-5 sm:p-6">
              <p className="text-sm font-extrabold text-[#115333]">{t.hero.previewTitle}</p>
              <div className="mt-4 grid grid-cols-2 gap-3">
                {previewLabels.map((label) => (
                  <div key={label} className="rounded-xl border border-[#dce5dc] bg-white p-4">
                    <div className="muted text-xs font-semibold sm:text-sm">{label}</div>
                    <div className="mt-1.5 text-2xl font-black text-[#115333]">—</div>
                  </div>
                ))}
              </div>
              <p className="muted mt-4 text-xs">{t.hero.previewDisclaimer}</p>
            </div>
          </div>
        </section>

        {/* Benefits */}
        <section className="container pb-12">
          <div className="card bg-[#eff7f2] border-[#c8e0d1]">
            <h2 className="text-xl font-extrabold text-[#115333] sm:text-2xl">
              {t.benefitsTitle}
            </h2>
            <ul className="mt-4 grid gap-3 sm:grid-cols-2">
              {benefits.map((item) => (
                <li key={item} className="flex items-start gap-2.5 text-sm font-semibold sm:text-base">
                  <CheckCircle2 className="mt-0.5 shrink-0 text-[#176b43]" size={20} aria-hidden="true" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* Features */}
        <section className="container pb-12">
          <h2 className="mb-5 text-2xl font-extrabold text-[#102218]">{t.featuresTitle}</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {features.map(({ icon: Icon, title, desc }) => (
              <article className="card flex flex-col gap-2" key={title}>
                <div className="grid h-11 w-11 place-items-center rounded-xl bg-[#e6f3ec] text-[#176b43]">
                  <Icon size={24} aria-hidden="true" />
                </div>
                <h3 className="mt-1 text-lg font-extrabold">{title}</h3>
                <p className="muted text-sm">{desc}</p>
              </article>
            ))}
          </div>
        </section>

        {/* CTA Banner */}
        <section className="container pb-6">
          <div className="card flex flex-col items-start justify-between gap-4 bg-[#176b43] text-white sm:flex-row sm:items-center">
            <div>
              <h2 className="text-xl font-black sm:text-2xl">
                {isHi
                  ? "आज ही अपनी डेयरी को डिजिटल बनाएं — बिल्कुल मुफ्त।"
                  : "Make your dairy farm digital today — completely free."}
              </h2>
              <p className="mt-1 text-sm text-green-100">
                {isHi
                  ? "कोई भुगतान कार्ड या सब्सक्रिप्शन ज़रूरी नहीं।"
                  : "No payment card or subscription required at launch."}
              </p>
            </div>
            <Link
              href="/farmer/register"
              className="btn bg-white text-[#115333] hover:bg-green-50 shrink-0"
            >
              {t.hero.ctaStart}
            </Link>
          </div>
        </section>
      </main>

      <PublicFooter locale={locale} />
    </div>
  );
}

import type { Metadata, Viewport } from "next";
import { getServerLocale } from "@/lib/i18n/server";
import { OfflineBanner } from "@/components/OfflineBanner";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "Smart Dairy Manager — किसान की मेहनत, अब डिजिटल हिसाब के साथ।",
    template: "%s | Smart Dairy Manager"
  },
  description:
    "छोटे डेयरी किसानों के लिए सरल हिंदी और English डेयरी प्रबंधन ऐप। गाय-भैंस का दूध, आमदनी, खर्च, ग्राहक बाकी और ब्याने की अनुमानित तारीख़ों का सुरक्षित डिजिटल हिसाब।",
  applicationName: "Smart Dairy Manager",
  keywords: [
    "Smart Dairy Manager",
    "dairy farm management India",
    "डेयरी प्रबंधन",
    "दूध का हिसाब",
    "पशु प्रबंधन",
    "calving prediction"
  ]
};

export const viewport: Viewport = {
  themeColor: "#176b43",
  width: "device-width",
  initialScale: 1
};

export default async function RootLayout({
  children
}: Readonly<{ children: React.ReactNode }>) {
  const locale = await getServerLocale();

  return (
    <html lang={locale}>
      <body className="min-h-screen bg-[#f5f8f5] text-[#14231b] antialiased">
        <OfflineBanner locale={locale} />
        {children}
      </body>
    </html>
  );
}

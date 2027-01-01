import { cookies } from "next/headers";
import { COOKIE_LANG } from "@/lib/security/cookies";
import { getMessages, type Locale } from "@/lib/i18n/messages";

export async function getServerLocale(): Promise<Locale> {
  const cookieStore = await cookies();
  const raw = cookieStore.get(COOKIE_LANG)?.value;
  return raw === "en" ? "en" : "hi";
}

export async function getServerTranslations() {
  const locale = await getServerLocale();
  return { locale, t: getMessages(locale) };
}

import { isOtpEmailConfigured } from "@/lib/env";

export interface SendOtpEmailParams {
  to: string;
  otpCode: string;
  language: "hi" | "en";
  expiresMinutes: number;
}

export interface EmailSendResult {
  ok: boolean;
  devConsoleFallback?: boolean;
  error?: string;
}

function escapeHtml(raw: string): string {
  return raw
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

export async function sendLoginOtpEmail(params: SendOtpEmailParams): Promise<EmailSendResult> {
  const { to, otpCode, language, expiresMinutes } = params;

  const subject =
    language === "en"
      ? "Smart Dairy Manager — Your Login OTP"
      : "Smart Dairy Manager — आपका लॉगिन OTP कोड";

  const textBody =
    language === "en"
      ? `Your Smart Dairy Manager verification code is ${otpCode}. It expires in ${expiresMinutes} minutes. Do not share this code with anyone.`
      : `आपका Smart Dairy Manager सत्यापन OTP कोड ${otpCode} है। यह ${expiresMinutes} मिनट में समाप्त हो जाएगा। इसे किसी के साथ साझा न करें।`;

  const htmlBody = `
    <div style="font-family: Arial, sans-serif; max-width: 480px; margin: 0 auto; padding: 24px; background: #f7f8f4; border-radius: 16px;">
      <h2 style="color: #176b43; margin: 0 0 12px;">Smart Dairy Manager</h2>
      <p style="color: #17231d; font-size: 15px; line-height: 1.5;">
        ${
          language === "en"
            ? "Use the one-time code below to finish signing in to your dairy account:"
            : "अपने डेयरी अकाउंट में सुरक्षित लॉगिन पूरा करने के लिए नीचे दिया गया OTP कोड दर्ज करें:"
        }
      </p>
      <div style="margin: 20px 0; padding: 18px; background: #ffffff; border: 2px solid #176b43; border-radius: 12px; text-align: center; font-size: 32px; font-weight: 800; letter-spacing: 8px; color: #176b43;">
        ${escapeHtml(otpCode)}
      </div>
      <p style="color: #64736a; font-size: 13px;">
        ${
          language === "en"
            ? `This code expires in ${expiresMinutes} minutes and can be used only once. Never share it with anyone.`
            : `यह कोड ${expiresMinutes} मिनट के लिए मान्य है और केवल एक बार उपयोग किया जा सकता है। इसे किसी को न बताएं।`
        }
      </p>
    </div>
  `;

  if (!isOtpEmailConfigured()) {
    if (process.env.NODE_ENV !== "production") {
      // Dev-only server log — NEVER return OTP in HTTP responses
      console.info(`[DEV OTP EMAIL] To=${to} Code=${otpCode} Expires=${expiresMinutes}m`);
      return { ok: true, devConsoleFallback: true };
    }
    return {
      ok: false,
      error: "Transactional email provider (RESEND_API_KEY / EMAIL_FROM) is not configured."
    };
  }

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        from: process.env.EMAIL_FROM,
        to: [to],
        subject,
        text: textBody,
        html: htmlBody
      })
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      console.error("[mailer] Resend API error:", res.status, errText);
      return { ok: false, error: "Email delivery failed." };
    }

    return { ok: true };
  } catch (err) {
    console.error("[mailer] Network error sending OTP:", err);
    return { ok: false, error: "Email delivery network error." };
  }
}

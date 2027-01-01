import { z } from "zod";

export const indianPhoneSchema = z
  .string()
  .trim()
  .transform((val) => val.replace(/[\s\-()]/g, ""))
  .refine((val) => /^(\+91)?[6-9]\d{9}$/.test(val), {
    message: "कृपया सही 10 अंकों का भारतीय मोबाइल नंबर दर्ज करें / Please enter a valid 10-digit Indian mobile number"
  })
  .transform((val) => (val.startsWith("+91") ? val : `+91${val}`));

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .email("कृपया सही ईमेल पता दर्ज करें / Please enter a valid email address")
  .max(254);

export const passwordSchema = z
  .string()
  .min(12, "पासवर्ड कम से कम 12 अक्षरों का होना चाहिए / Password must be at least 12 characters")
  .max(128);

export const registerSchema = z.object({
  full_name: z
    .string()
    .trim()
    .min(2, "कृपया पूरा नाम दर्ज करें / Please enter your full name")
    .max(120),
  phone: indianPhoneSchema,
  email: emailSchema,
  farm_name: z
    .string()
    .trim()
    .min(2, "कृपया फार्म का नाम दर्ज करें / Please enter your farm name")
    .max(120),
  password: passwordSchema,
  preferred_language: z.enum(["hi", "en"]).default("hi"),
  accepted_terms: z.literal(true, {
    errorMap: () => ({
      message: "कृपया नियम और गोपनीयता नीति स्वीकार करें / Please accept the Terms and Privacy Policy"
    })
  })
});

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "पासवर्ड आवश्यक है / Password is required").max(128)
});

export const verifyOtpSchema = z.object({
  otp: z
    .string()
    .trim()
    .regex(/^\d{6}$/, "कृपया 6 अंकों का OTP दर्ज करें / Please enter a 6-digit OTP")
});

export const forgotPasswordSchema = z.object({
  email: emailSchema
});

export const resetPasswordSchema = z
  .object({
    password: passwordSchema,
    confirm_password: z.string()
  })
  .refine((data) => data.password === data.confirm_password, {
    message: "दोनों पासवर्ड एक जैसे होने चाहिए / Passwords must match",
    path: ["confirm_password"]
  });

export const adminStatusUpdateSchema = z.object({
  user_id: z.string().uuid(),
  account_status: z.enum(["active", "suspended", "restricted"]),
  reason: z.string().trim().min(3).max(300)
});

export const adminPlatformSettingsSchema = z.object({
  default_language: z.enum(["hi", "en"]),
  registration_open: z.boolean(),
  maintenance_mode: z.boolean(),
  announcement_hi: z.string().max(500).nullable().optional(),
  announcement_en: z.string().max(500).nullable().optional(),
  notifications_in_app_enabled: z.boolean(),
  notifications_email_enabled: z.boolean(),
  notifications_sms_enabled: z.boolean(),
  notifications_whatsapp_enabled: z.boolean(),
  ai_enabled: z.boolean(),
  subscription_enabled: z.boolean(),
  monthly_price_paise: z.number().int().min(0).max(100_000_000),
  annual_price_paise: z.number().int().min(0).max(1_000_000_000),
  trial_days: z.number().int().min(0).max(365),
  support_email: z.string().trim().email().nullable().optional().or(z.literal("")),
  support_phone: z.string().trim().max(25).nullable().optional()
});

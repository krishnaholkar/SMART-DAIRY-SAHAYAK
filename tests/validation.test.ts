import { describe, it, expect } from "vitest";
import {
  adminPlatformSettingsSchema,
  indianPhoneSchema,
  registerSchema,
  verifyOtpSchema
} from "@/lib/validation/auth";

describe("Input Validation Schemas", () => {
  it("normalizes valid Indian mobile numbers to +91 format", () => {
    expect(indianPhoneSchema.parse("9876543210")).toBe("+919876543210");
    expect(indianPhoneSchema.parse("+91 98765-43210")).toBe("+919876543210");
    expect(() => indianPhoneSchema.parse("1234567890")).toThrow();
  });

  it("requires terms acceptance and 12+ char password for registration", () => {
    const valid = {
      full_name: "राम कुमार",
      phone: "9876543210",
      email: "ram@example.com",
      farm_name: "श्री कृष्ण डेयरी",
      password: "StrongPassword123!",
      preferred_language: "hi" as const,
      accepted_terms: true as const
    };
    expect(registerSchema.safeParse(valid).success).toBe(true);
    expect(registerSchema.safeParse({ ...valid, password: "short" }).success).toBe(false);
    expect(registerSchema.safeParse({ ...valid, accepted_terms: false }).success).toBe(false);
  });

  it("accepts only 6-digit numeric OTP codes", () => {
    expect(verifyOtpSchema.safeParse({ otp: "123456" }).success).toBe(true);
    expect(verifyOtpSchema.safeParse({ otp: "12345" }).success).toBe(false);
    expect(verifyOtpSchema.safeParse({ otp: "12ab56" }).success).toBe(false);
  });

  it("validates integer paise prices in admin platform settings", () => {
    const valid = {
      default_language: "hi" as const,
      registration_open: true,
      maintenance_mode: false,
      notifications_in_app_enabled: true,
      notifications_email_enabled: false,
      notifications_sms_enabled: false,
      notifications_whatsapp_enabled: false,
      ai_enabled: false,
      subscription_enabled: false,
      monthly_price_paise: 0,
      annual_price_paise: 0,
      trial_days: 0
    };
    expect(adminPlatformSettingsSchema.safeParse(valid).success).toBe(true);
    expect(adminPlatformSettingsSchema.safeParse({ ...valid, monthly_price_paise: -1 }).success).toBe(false);
    expect(adminPlatformSettingsSchema.safeParse({ ...valid, monthly_price_paise: 99.5 }).success).toBe(false);
  });
});

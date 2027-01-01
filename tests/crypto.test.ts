import { describe, it, expect } from "vitest";
import {
  generateOpaqueToken,
  generateOtpCode,
  hashOtp,
  sealJson,
  unsealJson,
  verifyOtpHash
} from "@/lib/security/crypto";

describe("OTP & Session Sealing Crypto", () => {
  it("generates 6-digit numeric OTP codes", () => {
    for (let i = 0; i < 20; i++) {
      const code = generateOtpCode();
      expect(code).toMatch(/^\d{6}$/);
    }
  });

  it("verifies valid salted HMAC OTP hashes and rejects wrong codes or salts", () => {
    const code = "482913";
    const salt = generateOpaqueToken(16);
    const otherSalt = generateOpaqueToken(16);
    const hash = hashOtp(code, salt);

    expect(verifyOtpHash(code, salt, hash)).toBe(true);
    expect(verifyOtpHash("482914", salt, hash)).toBe(false);
    expect(verifyOtpHash(code, otherSalt, hash)).toBe(false);
  });

  it("seals and unseals JSON with AES-256-GCM and rejects tampering", () => {
    const payload = { access_token: "tok_abc", refresh_token: "ref_xyz" };
    const sealed = sealJson(payload);
    expect(sealed.split(".")).toHaveLength(3);
    expect(unsealJson<typeof payload>(sealed)).toEqual(payload);

    // Tamper with ciphertext
    const parts = sealed.split(".");
    const flipped = parts[2].slice(0, -1) + (parts[2].endsWith("A") ? "B" : "A");
    expect(() => unsealJson(`${parts[0]}.${parts[1]}.${flipped}`)).toThrow();
  });
});

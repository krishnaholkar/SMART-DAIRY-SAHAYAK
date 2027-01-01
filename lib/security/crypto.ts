import crypto from "node:crypto";
import { getOtpSecret, getSessionEncryptionKey } from "@/lib/env";

const ALGORITHM = "aes-256-gcm";

function deriveAesKey(): Buffer {
  return crypto.createHash("sha256").update(getSessionEncryptionKey(), "utf8").digest();
}

export function generateOtpCode(): string {
  return String(crypto.randomInt(100000, 1000000));
}

export function generateOpaqueToken(bytes = 32): string {
  return crypto.randomBytes(bytes).toString("base64url");
}

export function sha256Hex(value: string): string {
  return crypto.createHash("sha256").update(value, "utf8").digest("hex");
}

export function hashIp(ip: string | null | undefined): string | null {
  if (!ip) return null;
  return sha256Hex(`ip:${getOtpSecret()}:${ip.trim()}`);
}

export function hashOtp(code: string, salt: string): string {
  return crypto
    .createHmac("sha256", getOtpSecret())
    .update(`${salt}:${code.trim()}`, "utf8")
    .digest("hex");
}

export function verifyOtpHash(code: string, salt: string, expectedHex: string): boolean {
  const actualHex = hashOtp(code, salt);
  const actualBuf = Buffer.from(actualHex, "hex");
  const expectedBuf = Buffer.from(expectedHex, "hex");
  if (actualBuf.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(actualBuf, expectedBuf);
}

/**
 * Encrypts sensitive JSON (such as pending step-1 Supabase session tokens)
 * at rest using AES-256-GCM. Format: base64url(iv).base64url(tag).base64url(ciphertext)
 */
export function sealJson<T>(payload: T): string {
  const key = deriveAesKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);
  const plaintext = Buffer.from(JSON.stringify(payload), "utf8");
  const encrypted = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString("base64url")}.${tag.toString("base64url")}.${encrypted.toString("base64url")}`;
}

export function unsealJson<T>(sealed: string): T {
  const parts = sealed.split(".");
  if (parts.length !== 3) {
    throw new Error("Invalid sealed payload format.");
  }
  const [ivB64, tagB64, dataB64] = parts;
  const key = deriveAesKey();
  const iv = Buffer.from(ivB64, "base64url");
  const tag = Buffer.from(tagB64, "base64url");
  const data = Buffer.from(dataB64, "base64url");
  const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
  decipher.setAuthTag(tag);
  const decrypted = Buffer.concat([decipher.update(data), decipher.final()]);
  return JSON.parse(decrypted.toString("utf8")) as T;
}

import { createHmac, timingSafeEqual } from "node:crypto";

/** The two servers prove who they are with a shared secret. Never import this in browser code. */
const MAX_AGE_MS = 5 * 60_000;
export const TIME_HEADER = "x-chaos-time";
export const SIGNATURE_HEADER = "x-chaos-signature";

export const hmac = (secret: string, text: string) => createHmac("sha256", secret).update(text).digest("base64url");
export const sameText = (a: string, b: string) => {
  const [x, y] = [Buffer.from(a), Buffer.from(b)];
  return x.length === y.length && timingSafeEqual(x, y);
};

const material = (method: string, path: string, time: string, body: string) => `${method}\n${path}\n${time}\n${body}`;

export function signRequest(secret: string, method: string, path: string, body: string, now = Date.now()): Record<string, string> {
  const time = String(now);
  return { [TIME_HEADER]: time, [SIGNATURE_HEADER]: hmac(secret, material(method, path, time, body)) };
}

export function verifyRequest(secret: string, method: string, path: string, body: string, headers: { get(name: string): string | null }, now = Date.now()): boolean {
  const time = headers.get(TIME_HEADER) ?? "";
  const given = headers.get(SIGNATURE_HEADER) ?? "";
  if (!secret || !/^\d{13}$/.test(time) || Math.abs(now - Number(time)) > MAX_AGE_MS) return false;
  return sameText(given, hmac(secret, material(method, path, time, body)));
}

/** Small signed tokens for QR codes and admin sessions: `payload.signature`. */
export function seal(secret: string, purpose: string, payload: object): string {
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return `${body}.${hmac(secret, `${purpose}.${body}`)}`;
}
export function unseal(secret: string, purpose: string, token: string): unknown {
  const [body, signature, extra] = token.split(".");
  if (!secret || !body || !signature || extra !== undefined || !sameText(signature, hmac(secret, `${purpose}.${body}`))) return null;
  try {
    return JSON.parse(Buffer.from(body, "base64url").toString("utf8"));
  } catch {
    return null;
  }
}

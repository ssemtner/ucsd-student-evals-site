// Shared PIN gate. The cookie holds an HMAC of the PIN, so it can't be forged
// without the server secret, and changing ACCESS_PIN invalidates old cookies.

export const ACCESS_COOKIE = "evals_access";
export const ACCESS_MAX_AGE = 60 * 60 * 24 * 365; // one year

export const accessPin = () => process.env.ACCESS_PIN ?? "1538";

const secret = () => process.env.ACCESS_SECRET ?? process.env.API_KEY ?? "local-dev-secret";

export async function accessToken(): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(secret()),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(`evals-access:${accessPin()}`));
  return Array.from(new Uint8Array(sig), (b) => b.toString(16).padStart(2, "0")).join("");
}

/** Constant-time-ish comparison for short strings. */
export function safeEqual(a: string, b: string) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

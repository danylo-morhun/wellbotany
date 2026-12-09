// Access tokens for Google APIs (Merchant, Search Console, GA4) from the
// service account in GOOGLE_SERVICE_ACCOUNT_KEY (base64 of the JSON key).
// JWT RS256 grant, no googleapis dependency; one cached token per scope.
import crypto from "node:crypto";

type ServiceAccount = { client_email: string; private_key: string; token_uri: string };

export const GOOGLE_SCOPES = {
  merchant: "https://www.googleapis.com/auth/content",
  searchConsole: "https://www.googleapis.com/auth/webmasters.readonly",
  analytics: "https://www.googleapis.com/auth/analytics.readonly",
} as const;

const cache = new Map<string, { value: string; expiresAt: number }>();

export function serviceAccount(): ServiceAccount | null {
  const key = process.env.GOOGLE_SERVICE_ACCOUNT_KEY;
  if (!key) return null;
  return JSON.parse(Buffer.from(key, "base64").toString("utf8")) as ServiceAccount;
}

export async function googleAccessToken(sa: ServiceAccount, scope: string): Promise<string> {
  const cached = cache.get(scope);
  if (cached && cached.expiresAt > Date.now() + 60_000) return cached.value;
  const b64 = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");
  const now = Math.floor(Date.now() / 1000);
  const unsigned = `${b64({ alg: "RS256", typ: "JWT" })}.${b64({
    iss: sa.client_email,
    scope,
    aud: sa.token_uri,
    iat: now,
    exp: now + 3600,
  })}`;
  const signature = crypto
    .sign("RSA-SHA256", Buffer.from(unsigned), sa.private_key)
    .toString("base64url");
  const res = await fetch(sa.token_uri, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: `grant_type=urn:ietf:params:oauth:grant-type:jwt-bearer&assertion=${unsigned}.${signature}`,
  });
  const body = (await res.json()) as { access_token?: string; expires_in?: number };
  if (!body.access_token) throw new Error(`Google token error: ${res.status}`);
  cache.set(scope, {
    value: body.access_token,
    expiresAt: Date.now() + (body.expires_in ?? 3600) * 1000,
  });
  return body.access_token;
}

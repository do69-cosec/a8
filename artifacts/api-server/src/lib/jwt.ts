import { createHmac, timingSafeEqual, randomBytes } from "crypto";

function getSecret(): string {
  if (process.env.JWT_SECRET) {
    return process.env.JWT_SECRET;
  }

  if (process.env.NODE_ENV !== "production") {
    return "agency_os_default_dev_secret_key_1234567890_abc";
  }

  throw new Error(
    "JWT_SECRET environment variable is required in production."
  );
}

function parseExpirySeconds(): number {
  const envVal = process.env.JWT_EXPIRES_IN || "8h";
  if (/^\d+$/.test(envVal)) {
    return parseInt(envVal, 10);
  }
  if (envVal.endsWith("h")) {
    return parseInt(envVal, 10) * 3600;
  }
  if (envVal.endsWith("d")) {
    return parseInt(envVal, 10) * 86400;
  }
  if (envVal.endsWith("m")) {
    return parseInt(envVal, 10) * 60;
  }
  if (envVal.endsWith("s")) {
    return parseInt(envVal, 10);
  }
  return 8 * 3600; // default 8 hours
}

function base64url(input: string): string {
  return Buffer.from(input).toString("base64url");
}

function decodeBase64url(input: string): string {
  return Buffer.from(input, "base64url").toString("utf8");
}

interface JwtPayload {
  sub: string;
  iat: number;
  exp: number;
}

export function signToken(userId: string): string {
  const secret = getSecret();
  const header = base64url(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const now = Math.floor(Date.now() / 1000);
  const expirySeconds = parseExpirySeconds();
  const payload = base64url(
    JSON.stringify({ sub: userId, iat: now, exp: now + expirySeconds })
  );
  const signature = createHmac("sha256", secret)
    .update(`${header}.${payload}`)
    .digest("base64url");
  return `${header}.${payload}.${signature}`;
}

export function verifyToken(token: string): JwtPayload {
  const secret = getSecret();
  const parts = token.split(".");
  if (parts.length !== 3) throw new Error("Invalid token structure");

  const [header, payload, signature] = parts as [string, string, string];
  const expected = createHmac("sha256", secret)
    .update(`${header}.${payload}`)
    .digest("base64url");

  const sigBuf = Buffer.from(signature, "base64url");
  const expBuf = Buffer.from(expected, "base64url");
  if (sigBuf.length !== expBuf.length || !timingSafeEqual(sigBuf, expBuf)) {
    throw new Error("Invalid signature");
  }

  const data = JSON.parse(decodeBase64url(payload)) as JwtPayload;
  if (data.exp < Math.floor(Date.now() / 1000)) {
    throw new Error("Token expired");
  }
  return data;
}

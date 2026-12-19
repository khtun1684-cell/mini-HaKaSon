import { cookies } from "next/headers";
import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { sessions, users } from "@/db/schema";

export const SESSION_COOKIE = "nearlink_session";
const SESSION_TTL = 7 * 24 * 60 * 60 * 1000;
const SCRYPT_COST = 32768;
const SCRYPT_BLOCK_SIZE = 8;
const SCRYPT_PARALLELIZATION = 1;

function derivePasswordKey(password: string, salt: Uint8Array) {
  return new Promise<Buffer>((resolve, reject) => {
    scrypt(password, salt, 32, {
      N: SCRYPT_COST,
      r: SCRYPT_BLOCK_SIZE,
      p: SCRYPT_PARALLELIZATION,
      maxmem: 64 * 1024 * 1024,
    }, (error, derivedKey) => {
      if (error) reject(error);
      else resolve(derivedKey);
    });
  });
}

function toBase64Url(bytes: Uint8Array) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
}

export async function hashPassword(password: string) {
  const salt = randomBytes(16);
  const derivedKey = await derivePasswordKey(password, salt);
  return `scrypt$${SCRYPT_COST}$${SCRYPT_BLOCK_SIZE}$${SCRYPT_PARALLELIZATION}$${toBase64Url(salt)}$${toBase64Url(derivedKey)}`;
}

export async function verifyPassword(password: string, stored: string) {
  const [scheme, costText, blockSizeText, parallelizationText, saltText, expected] = stored.split("$");
  if (
    scheme !== "scrypt" ||
    costText !== String(SCRYPT_COST) ||
    blockSizeText !== String(SCRYPT_BLOCK_SIZE) ||
    parallelizationText !== String(SCRYPT_PARALLELIZATION) ||
    !saltText ||
    !expected
  ) return false;
  const decode = (value: string) => Uint8Array.from(atob(value.replaceAll("-", "+").replaceAll("_", "/") + "===".slice((value.length + 3) % 4)), (c) => c.charCodeAt(0));
  const actual = await derivePasswordKey(password, decode(saltText));
  const expectedBytes = Buffer.from(expected.replaceAll("-", "+").replaceAll("_", "/") + "===".slice((expected.length + 3) % 4), "base64");
  return actual.length === expectedBytes.length && timingSafeEqual(actual, expectedBytes);
}

async function digest(value: string) {
  const { createHash } = await import("node:crypto");
  return createHash("sha256").update(value).digest("base64url");
}

export async function createSession(userId: string) {
  const token = toBase64Url(crypto.getRandomValues(new Uint8Array(32)));
  const expiresAt = new Date(Date.now() + SESSION_TTL);
  await getDb().insert(sessions).values({ id: await digest(token), userId, expiresAt });
  return { token, expiresAt };
}

export async function getCurrentUser() {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const [row] = await getDb().select({ id: users.id, email: users.email, expiresAt: sessions.expiresAt })
    .from(sessions).innerJoin(users, eq(sessions.userId, users.id)).where(eq(sessions.id, await digest(token))).limit(1);
  if (!row || row.expiresAt.getTime() <= Date.now()) return null;
  return { id: row.id, email: row.email };
}

export async function deleteSession(token: string | undefined) {
  if (token) await getDb().delete(sessions).where(eq(sessions.id, await digest(token)));
}

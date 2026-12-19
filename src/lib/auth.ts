import { cookies } from "next/headers";
import { pbkdf2, randomBytes, timingSafeEqual } from "node:crypto";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { sessions, users } from "@/db/schema";

export const SESSION_COOKIE = "nearlink_session";
const SESSION_TTL = 7 * 24 * 60 * 60 * 1000;
const PASSWORD_HASH_ITERATIONS = 600000;

function derivePasswordKey(password: string, salt: Uint8Array, iterations: number) {
  return new Promise<Buffer>((resolve, reject) => {
    pbkdf2(password, salt, iterations, 32, "sha256", (error, derivedKey) => {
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
  const derivedKey = await derivePasswordKey(password, salt, PASSWORD_HASH_ITERATIONS);
  return `pbkdf2-sha256$${PASSWORD_HASH_ITERATIONS}$${toBase64Url(salt)}$${toBase64Url(derivedKey)}`;
}

export async function verifyPassword(password: string, stored: string) {
  const [scheme, iterationsText, saltText, expected] = stored.split("$");
  if (scheme !== "pbkdf2-sha256" || !iterationsText || !saltText || !expected) return false;
  const decode = (value: string) => Uint8Array.from(atob(value.replaceAll("-", "+").replaceAll("_", "/") + "===".slice((value.length + 3) % 4)), (c) => c.charCodeAt(0));
  const iterations = Number(iterationsText);
  if (!Number.isSafeInteger(iterations) || iterations < 1 || iterations > PASSWORD_HASH_ITERATIONS) return false;
  const actual = await derivePasswordKey(password, decode(saltText), iterations);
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

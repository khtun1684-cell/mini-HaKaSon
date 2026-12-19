import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { createSession, verifyPassword } from "@/lib/auth";
import { cookieOptions, jsonError, readJson, sameOrigin } from "@/lib/http";
import { getDb } from "@/db";
import { profiles, users } from "@/db/schema";

export async function POST(request: Request) {
  if (!sameOrigin(request)) return jsonError("リクエストを確認できませんでした", 403);
  const body = await readJson(request);
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body?.password === "string" ? body.password : "";
  const [row] = await getDb().select({ id: users.id, email: users.email, passwordHash: users.passwordHash, username: profiles.username })
    .from(users).leftJoin(profiles, eq(profiles.userId, users.id)).where(eq(users.email, email)).limit(1);
  if (!row || !(await verifyPassword(password, row.passwordHash))) return jsonError("メールアドレスまたはパスワードが違います", 401);
  const session = await createSession(row.id);
  const response = NextResponse.json({ user: { id: row.id, email: row.email, username: row.username } });
  response.cookies.set("nearlink_session", session.token, cookieOptions(session.expiresAt));
  return response;
}

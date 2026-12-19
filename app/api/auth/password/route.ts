import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { createSession, getCurrentUser, hashPassword, SESSION_COOKIE, verifyPassword } from "@/lib/auth";
import { cookieOptions, jsonError, readJson, sameOrigin } from "@/lib/http";
import { getDb } from "@/db";
import { sessions, users } from "@/db/schema";

export async function PATCH(request: Request) {
  if (!sameOrigin(request)) return jsonError("リクエストを確認できませんでした", 403);
  const user = await getCurrentUser();
  if (!user) return jsonError("ログインしてください", 401);
  const body = await readJson(request);
  const currentPassword = typeof body?.currentPassword === "string" ? body.currentPassword : "";
  const newPassword = typeof body?.newPassword === "string" ? body.newPassword : "";
  if (newPassword.length < 12 || newPassword.length > 128) return jsonError("新しいパスワードは12〜128文字にしてください");
  const db = getDb();
  const [account] = await db.select({ passwordHash: users.passwordHash }).from(users).where(eq(users.id, user.id)).limit(1);
  if (!account || !(await verifyPassword(currentPassword, account.passwordHash))) return jsonError("現在のパスワードが違います", 401);
  await db.update(users).set({ passwordHash: await hashPassword(newPassword), updatedAt: new Date() }).where(eq(users.id, user.id));
  await db.delete(sessions).where(eq(sessions.userId, user.id));
  const session = await createSession(user.id);
  const response = NextResponse.json({ ok: true });
  response.cookies.set(SESSION_COOKIE, session.token, cookieOptions(session.expiresAt));
  return response;
}

import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { createSession, hashPassword } from "@/lib/auth";
import { cookieOptions, jsonError, readJson, sameOrigin } from "@/lib/http";
import { getDb } from "@/db";
import { profiles, users } from "@/db/schema";

export async function POST(request: Request) {
  if (!sameOrigin(request)) return jsonError("リクエストを確認できませんでした", 403);
  const body = await readJson(request);
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body?.password === "string" ? body.password : "";
  const username = typeof body?.username === "string" ? body.username.trim().slice(0, 32) : "";
  if (!/^\S+@\S+\.\S+$/.test(email) || email.length > 254) return jsonError("有効なメールアドレスを入力してください");
  if (password.length < 12 || password.length > 128) return jsonError("パスワードは12文字以上で入力してください");
  if (username.length < 1) return jsonError("ニックネームを入力してください");
  const db = getDb();
  if ((await db.select({ id: users.id }).from(users).where(eq(users.email, email)).limit(1)).length) return jsonError("このメールアドレスは登録済みです", 409);
  let createdUserId: string | undefined;
  try {
    const [user] = await db.insert(users).values({ email, passwordHash: await hashPassword(password) }).returning({ id: users.id });
    createdUserId = user.id;
    await db.insert(profiles).values({ userId: user.id, username });
    const session = await createSession(user.id);
    const response = NextResponse.json({ user: { id: user.id, email, username } }, { status: 201 });
    response.cookies.set("nearlink_session", session.token, cookieOptions(session.expiresAt));
    return response;
  } catch (error) {
    console.error("Registration failed", error);
    if (createdUserId) await db.delete(users).where(eq(users.id, createdUserId)).catch(() => undefined);
    return jsonError("登録に失敗しました。しばらくしてからお試しください", 500);
  }
}

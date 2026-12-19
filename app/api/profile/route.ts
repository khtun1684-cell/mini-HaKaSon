import { eq, inArray } from "drizzle-orm";
import { NextResponse } from "next/server";
import { getDb } from "@/db";
import { interests, profiles, userInterests } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { jsonError, readJson, sameOrigin } from "@/lib/http";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return jsonError("ログインしてください", 401);
  const db = getDb();
  const [profile] = await db.select().from(profiles).where(eq(profiles.userId, user.id)).limit(1);
  const tags = await db.select({ name: interests.name }).from(userInterests).innerJoin(interests, eq(interests.id, userInterests.interestId)).where(eq(userInterests.userId, user.id));
  return NextResponse.json({ profile: profile ? { ...profile, profileImage: profile.profileImage ? `/api/profile/image/${profile.profileImage}` : null } : null, interests: tags.map((item) => item.name) });
}

export async function PATCH(request: Request) {
  if (!sameOrigin(request)) return jsonError("リクエストを確認できませんでした", 403);
  const user = await getCurrentUser();
  if (!user) return jsonError("ログインしてください", 401);
  const body = await readJson(request);
  const username = typeof body?.username === "string" ? body.username.trim() : "";
  const bio = typeof body?.bio === "string" ? body.bio.trim() : "";
  const age = body?.age === null || body?.age === "" ? null : Number(body?.age);
  const gender = typeof body?.gender === "string" ? body.gender.slice(0, 32) : null;
  const choices = Array.isArray(body?.interests) ? body.interests.filter((v): v is string => typeof v === "string").map((v) => v.trim()).filter(Boolean).slice(0, 30) : [];
  if (username.length < 1 || username.length > 32) return jsonError("ニックネームは1〜32文字で入力してください");
  if (bio.length > 500 || (age !== null && (!Number.isInteger(age) || age < 18 || age > 120))) return jsonError("プロフィール内容を確認してください");
  const db = getDb();
  const [existing] = await db.select({ id: profiles.id }).from(profiles).where(eq(profiles.userId, user.id)).limit(1);
  const values = { username, bio, age, gender, updatedAt: new Date() };
  if (existing) await db.update(profiles).set(values).where(eq(profiles.userId, user.id));
  else await db.insert(profiles).values({ userId: user.id, ...values });
  const uniqueChoices = [...new Set(choices)];
  for (const name of uniqueChoices) await db.insert(interests).values({ name, category: "general" }).onConflictDoNothing();
  await db.delete(userInterests).where(eq(userInterests.userId, user.id));
  if (uniqueChoices.length) {
    const rows = await db.select({ id: interests.id }).from(interests).where(inArray(interests.name, uniqueChoices));
    await db.insert(userInterests).values(rows.map((item) => ({ userId: user.id, interestId: item.id }))).onConflictDoNothing();
  }
  return NextResponse.json({ ok: true });
}

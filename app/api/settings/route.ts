import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { getDb } from "@/db";
import { userLocations, userSettings } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { jsonError, readJson, sameOrigin } from "@/lib/http";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return jsonError("ログインしてください", 401);
  const [settings] = await getDb().select().from(userSettings).where(eq(userSettings.userId, user.id)).limit(1);
  return NextResponse.json({ settings: settings ?? { nearbyVisible: false, showAge: true } });
}

export async function PATCH(request: Request) {
  if (!sameOrigin(request)) return jsonError("リクエストを確認できませんでした", 403);
  const user = await getCurrentUser();
  if (!user) return jsonError("ログインしてください", 401);
  const body = await readJson(request);
  if (typeof body?.nearbyVisible !== "boolean" || typeof body?.showAge !== "boolean") return jsonError("設定内容を確認してください");
  await getDb().insert(userSettings).values({ userId: user.id, nearbyVisible: body.nearbyVisible, showAge: body.showAge, updatedAt: new Date() })
    .onConflictDoUpdate({ target: userSettings.userId, set: { nearbyVisible: body.nearbyVisible, showAge: body.showAge, updatedAt: new Date() } });
  if (!body.nearbyVisible) await getDb().delete(userLocations).where(eq(userLocations.userId, user.id));
  return NextResponse.json({ ok: true });
}

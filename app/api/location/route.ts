import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { getDb } from "@/db";
import { userLocations, userSettings } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { jsonError, readJson, sameOrigin } from "@/lib/http";

export async function PUT(request: Request) {
  if (!sameOrigin(request)) return jsonError("リクエストを確認できませんでした", 403);
  const user = await getCurrentUser();
  if (!user) return jsonError("ログインしてください", 401);
  const body = await readJson(request);
  const latitude = Number(body?.latitude), longitude = Number(body?.longitude);
  if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90 || !Number.isFinite(longitude) || longitude < -180 || longitude > 180) return jsonError("位置情報を確認してください");
  // Round coordinates to approximately 1 km; exact coordinates are never retained.
  await getDb().insert(userLocations).values({ userId: user.id, latitude: Math.round(latitude * 100) / 100, longitude: Math.round(longitude * 100) / 100, updatedAt: new Date() })
    .onConflictDoUpdate({ target: userLocations.userId, set: { latitude: Math.round(latitude * 100) / 100, longitude: Math.round(longitude * 100) / 100, updatedAt: new Date() } });
  return NextResponse.json({ ok: true, precision: "約1km" });
}

export async function DELETE(request: Request) {
  if (!sameOrigin(request)) return jsonError("リクエストを確認できませんでした", 403);
  const user = await getCurrentUser();
  if (!user) return jsonError("ログインしてください", 401);
  const db = getDb();
  await db.delete(userLocations).where(eq(userLocations.userId, user.id));
  await db.update(userSettings).set({ nearbyVisible: false, updatedAt: new Date() }).where(eq(userSettings.userId, user.id));
  return NextResponse.json({ ok: true });
}

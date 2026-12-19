import { and, eq, gt, ne } from "drizzle-orm";
import { NextResponse } from "next/server";
import { getDb } from "@/db";
import { interests, matchHistory, matches, profiles, userInterests, userLocations, userSettings, users } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { jsonError, readJson, sameOrigin } from "@/lib/http";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return jsonError("ログインしてください", 401);
  const db = getDb();
  const ownTags = await db.select({ id: userInterests.interestId }).from(userInterests).where(eq(userInterests.userId, user.id));
  const myInterests = new Set(ownTags.map((row) => row.id));
  const activeSince = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const [myLocation] = await db.select().from(userLocations).where(and(eq(userLocations.userId, user.id), gt(userLocations.updatedAt, activeSince))).limit(1);
  if (!myLocation) return NextResponse.json({ people: [] });
  const candidates = await db.select({ userId: profiles.userId, username: profiles.username, age: profiles.age, bio: profiles.bio, profileImage: profiles.profileImage, latitude: userLocations.latitude, longitude: userLocations.longitude, showAge: userSettings.showAge })
    .from(profiles).innerJoin(users, eq(users.id, profiles.userId)).innerJoin(userSettings, eq(userSettings.userId, profiles.userId)).innerJoin(userLocations, eq(userLocations.userId, profiles.userId))
    .where(and(ne(profiles.userId, user.id), eq(userSettings.nearbyVisible, true), gt(userLocations.updatedAt, activeSince))).limit(100);
  const seen = await db.select({ matchedUserId: matchHistory.matchedUserId }).from(matchHistory).where(eq(matchHistory.userId, user.id));
  const seenIds = new Set(seen.map((row) => row.matchedUserId));
  const results = [];
  for (const candidate of candidates) {
    if (seenIds.has(candidate.userId)) continue;
    const rad = (x: number) => x * Math.PI / 180;
    const arc = Math.sin(rad(candidate.latitude - myLocation.latitude) / 2) ** 2 + Math.cos(rad(myLocation.latitude)) * Math.cos(rad(candidate.latitude)) * Math.sin(rad(candidate.longitude - myLocation.longitude) / 2) ** 2;
    const distanceKm = 6371 * 2 * Math.atan2(Math.sqrt(arc), Math.sqrt(1 - arc));
    if (distanceKm > 5) continue;
    const tags = await db.select({ id: userInterests.interestId, name: interests.name }).from(userInterests)
      .innerJoin(interests, eq(interests.id, userInterests.interestId)).where(eq(userInterests.userId, candidate.userId));
    const common = tags.filter((tag) => myInterests.has(tag.id));
    const { latitude: _latitude, longitude: _longitude, showAge, ...person } = candidate;
    results.push({ ...person, profileImage: person.profileImage ? `/api/profile/image/${person.profileImage}` : null, age: showAge ? candidate.age ?? undefined : undefined, distance: distanceKm < 1 ? "1 km未満" : distanceKm < 3 ? "1〜3 km" : "3〜5 km", interests: tags.map((tag) => tag.name), commonInterests: common.map((tag) => tag.name), matchScore: tags.length ? Math.round(common.length / tags.length * 100) : 0 });
  }
  return NextResponse.json({ people: results.sort((a, b) => b.matchScore - a.matchScore) });
}

export async function POST(request: Request) {
  if (!sameOrigin(request)) return jsonError("リクエストを確認できませんでした", 403);
  const user = await getCurrentUser();
  if (!user) return jsonError("ログインしてください", 401);
  const body = await readJson(request);
  const other = typeof body?.userId === "string" ? body.userId : "";
  const action = body?.action === "pass" ? "pass" : body?.action === "like" ? "like" : "";
  if (!other || other === user.id || !action) return jsonError("操作内容を確認してください");
  const db = getDb();
  const activeSince = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const [mineLocation] = await db.select().from(userLocations).where(and(eq(userLocations.userId, user.id), gt(userLocations.updatedAt, activeSince))).limit(1);
  if (!mineLocation) return jsonError("近くの人を探すには、先に位置情報を設定してください");
  const [candidate] = await db.select({ id: profiles.userId, latitude: userLocations.latitude, longitude: userLocations.longitude })
    .from(profiles).innerJoin(userSettings, eq(userSettings.userId, profiles.userId)).innerJoin(userLocations, eq(userLocations.userId, profiles.userId))
    .where(and(eq(profiles.userId, other), eq(userSettings.nearbyVisible, true), gt(userLocations.updatedAt, activeSince))).limit(1);
  if (!candidate) return jsonError("ユーザーが見つかりません", 404);
  const rad = (x: number) => x * Math.PI / 180;
  const arc = Math.sin(rad(candidate.latitude - mineLocation.latitude) / 2) ** 2 + Math.cos(rad(mineLocation.latitude)) * Math.cos(rad(candidate.latitude)) * Math.sin(rad(candidate.longitude - mineLocation.longitude) / 2) ** 2;
  if (6371 * 2 * Math.atan2(Math.sqrt(arc), Math.sqrt(1 - arc)) > 5) return jsonError("ユーザーが見つかりません", 404);
  const mine = await db.select({ id: userInterests.interestId }).from(userInterests).where(eq(userInterests.userId, user.id));
  const theirs = await db.select({ id: userInterests.interestId }).from(userInterests).where(eq(userInterests.userId, other));
  const theirSet = new Set(theirs.map((row) => row.id));
  const score = theirs.length ? Math.round(mine.filter((tag) => theirSet.has(tag.id)).length / theirs.length * 100) : 0;
  await db.insert(matchHistory).values({ userId: user.id, matchedUserId: other, action });
  if (action === "like") {
    const mutual = await db.select({ id: matchHistory.id }).from(matchHistory).where(and(eq(matchHistory.userId, other), eq(matchHistory.matchedUserId, user.id), eq(matchHistory.action, "like"))).limit(1);
    if (mutual.length) {
      const [first, second] = [user.id, other].sort();
      await db.insert(matches).values({ userId: first, matchedUserId: second, matchScore: score, status: "accepted" }).onConflictDoNothing();
      return NextResponse.json({ matched: true, matchScore: score });
    }
  }
  return NextResponse.json({ matched: false, matchScore: score });
}

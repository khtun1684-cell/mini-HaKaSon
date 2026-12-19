import { and, eq, gt, ne } from "drizzle-orm";
import { NextResponse } from "next/server";
import { getDb } from "@/db";
import { profiles, userLocations, userSettings } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { jsonError } from "@/lib/http";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return jsonError("ログインしてください", 401);
  const db = getDb();
  const activeSince = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const [mine] = await db.select().from(userLocations).where(and(eq(userLocations.userId, user.id), gt(userLocations.updatedAt, activeSince))).limit(1);
  if (!mine) return NextResponse.json({ people: [], locationEnabled: false });
  const rows = await db.select({ id: profiles.userId, username: profiles.username, age: profiles.age, bio: profiles.bio, latitude: userLocations.latitude, longitude: userLocations.longitude, showAge: userSettings.showAge })
    .from(profiles).innerJoin(userLocations, eq(userLocations.userId, profiles.userId)).innerJoin(userSettings, eq(userSettings.userId, profiles.userId))
    .where(and(eq(userSettings.nearbyVisible, true), ne(profiles.userId, user.id), gt(userLocations.updatedAt, activeSince))).limit(100);
  const distanceKm = (lat: number, lng: number) => {
    const rad = (x: number) => x * Math.PI / 180;
    const a = Math.sin(rad(lat - mine.latitude) / 2) ** 2 + Math.cos(rad(mine.latitude)) * Math.cos(rad(lat)) * Math.sin(rad(lng - mine.longitude) / 2) ** 2;
    return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  };
  const people = rows.map(({ latitude, longitude, ...person }) => {
    const km = distanceKm(latitude, longitude);
    return { ...person, age: person.showAge ? person.age : null, distance: km < 1 ? "1 km未満" : km < 3 ? "1〜3 km" : km < 5 ? "3〜5 km" : "5 km以上" };
  }).filter((person) => person.distance !== "5 km以上").sort((a, b) => a.distance.localeCompare(b.distance, "ja"));
  return NextResponse.json({ people, locationEnabled: true });
}

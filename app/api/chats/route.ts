import { desc, eq, or } from "drizzle-orm";
import { NextResponse } from "next/server";
import { getDb } from "@/db";
import { matches, profiles, userSettings } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { jsonError } from "@/lib/http";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return jsonError("ログインしてください", 401);
  const db = getDb();
  const rows = await db.select().from(matches).where(or(eq(matches.userId, user.id), eq(matches.matchedUserId, user.id))).orderBy(desc(matches.createdAt));
  const chats = [];
  for (const match of rows) {
    if (match.status !== "accepted") continue;
    const otherId = match.userId === user.id ? match.matchedUserId : match.userId;
    const [profile] = await db.select({ username: profiles.username, age: profiles.age, showAge: userSettings.showAge })
      .from(profiles).leftJoin(userSettings, eq(userSettings.userId, profiles.userId)).where(eq(profiles.userId, otherId)).limit(1);
    chats.push({ matchId: match.id, userId: otherId, username: profile?.username ?? "ユーザー", age: profile?.showAge ? profile.age : null });
  }
  return NextResponse.json({ chats });
}

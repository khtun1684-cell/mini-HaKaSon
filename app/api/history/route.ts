import { desc, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { getDb } from "@/db";
import { matchHistory, profiles } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { jsonError } from "@/lib/http";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return jsonError("ログインしてください", 401);
  const history = await getDb().select({ id: matchHistory.id, action: matchHistory.action, createdAt: matchHistory.createdAt, userId: profiles.userId, username: profiles.username })
    .from(matchHistory).innerJoin(profiles, eq(profiles.userId, matchHistory.matchedUserId)).where(eq(matchHistory.userId, user.id)).orderBy(desc(matchHistory.createdAt)).limit(100);
  return NextResponse.json({ history });
}

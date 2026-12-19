import { and, asc, eq, ne, or } from "drizzle-orm";
import { NextResponse } from "next/server";
import { getDb } from "@/db";
import { matches, messages } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { jsonError, readJson, sameOrigin } from "@/lib/http";

type RouteContext = { params: Promise<{ matchId: string }> };

async function authorizedMatch(matchId: string, userId: string) {
  const [match] = await getDb().select().from(matches).where(and(eq(matches.id, matchId), or(eq(matches.userId, userId), eq(matches.matchedUserId, userId)), eq(matches.status, "accepted"))).limit(1);
  return match;
}

export async function GET(_request: Request, { params }: RouteContext) {
  const user = await getCurrentUser();
  if (!user) return jsonError("ログインしてください", 401);
  const { matchId } = await params;
  if (!(await authorizedMatch(matchId, user.id))) return jsonError("チャットが見つかりません", 404);
  const db = getDb();
  const rows = await db.select().from(messages).where(eq(messages.matchId, matchId)).orderBy(asc(messages.createdAt)).limit(300);
  await db.update(messages).set({ isRead: true }).where(and(eq(messages.matchId, matchId), ne(messages.senderId, user.id)));
  return NextResponse.json({ messages: rows.map(({ id, senderId, message, isRead, createdAt }) => ({ id, senderId, message, isRead, createdAt })) });
}

export async function POST(request: Request, { params }: RouteContext) {
  if (!sameOrigin(request)) return jsonError("リクエストを確認できませんでした", 403);
  const user = await getCurrentUser();
  if (!user) return jsonError("ログインしてください", 401);
  const { matchId } = await params;
  if (!(await authorizedMatch(matchId, user.id))) return jsonError("チャットが見つかりません", 404);
  const body = await readJson(request);
  const message = typeof body?.message === "string" ? body.message.trim() : "";
  if (!message || message.length > 2000) return jsonError("メッセージは1〜2000文字で入力してください");
  const [created] = await getDb().insert(messages).values({ matchId, senderId: user.id, message }).returning();
  return NextResponse.json({ message: created }, { status: 201 });
}

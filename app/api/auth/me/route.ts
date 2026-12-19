import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getDb } from "@/db";
import { profiles } from "@/db/schema";
import { eq } from "drizzle-orm";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ user: null });
  const [profile] = await getDb().select({ username: profiles.username }).from(profiles).where(eq(profiles.userId, user.id)).limit(1);
  return NextResponse.json({ user: { ...user, username: profile?.username ?? "" } });
}

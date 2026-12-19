import { and, eq } from "drizzle-orm";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { NextResponse } from "next/server";
import { getDb } from "@/db";
import { profiles } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { jsonError, sameOrigin } from "@/lib/http";

const MAX_SIZE = 2 * 1024 * 1024;

export async function POST(request: Request) {
  if (!sameOrigin(request)) return jsonError("リクエストを確認できませんでした", 403);
  const user = await getCurrentUser();
  if (!user) return jsonError("ログインしてください", 401);
  let form: FormData;
  try { form = await request.formData(); } catch { return jsonError("画像を読み込めませんでした"); }
  const file = form.get("image");
  if (!(file instanceof File) || file.size < 1 || file.size > MAX_SIZE) return jsonError("画像は2MB以下にしてください");
  const bytes = new Uint8Array(await file.arrayBuffer());
  const type = file.type.toLowerCase();
  const valid = (type === "image/png" && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47)
    || (type === "image/jpeg" && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff)
    || (type === "image/webp" && String.fromCharCode(...bytes.slice(0, 4)) === "RIFF" && String.fromCharCode(...bytes.slice(8, 12)) === "WEBP");
  if (!valid) return jsonError("PNG、JPEG、WebP画像を選択してください");
  try {
    const key = `${user.id}/${crypto.randomUUID()}`;
    const { env } = getCloudflareContext();
    const bucket = (env as CloudflareEnv).PROFILE_IMAGES;
    await bucket.put(key, bytes, { httpMetadata: { contentType: type } });
    const db = getDb();
    const [profile] = await db.select({ id: profiles.id, previous: profiles.profileImage }).from(profiles).where(eq(profiles.userId, user.id)).limit(1);
    if (!profile) { await bucket.delete(key); return jsonError("先にプロフィールを作成してください", 404); }
    await db.update(profiles).set({ profileImage: key, updatedAt: new Date() }).where(and(eq(profiles.userId, user.id), eq(profiles.id, profile.id)));
    if (profile.previous) await bucket.delete(profile.previous).catch(() => undefined);
    return NextResponse.json({ image: `/api/profile/image/${key}` });
  } catch (error) {
    console.error("Profile image upload failed", error);
    return jsonError("画像保存に失敗しました。R2の設定を確認してください", 503);
  }
}

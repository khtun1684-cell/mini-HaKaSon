import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { getDb } from "@/db";
import { profileImages, profiles } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { jsonError, sameOrigin } from "@/lib/http";

// D1 limits each BLOB/row to 2,000,000 bytes. Leave room for row metadata.
const MAX_SIZE = 1_500_000;

export async function POST(request: Request) {
  if (!sameOrigin(request)) return jsonError("リクエストを確認できませんでした", 403);
  const user = await getCurrentUser();
  if (!user) return jsonError("ログインしてください", 401);
  let form: FormData;
  try { form = await request.formData(); } catch { return jsonError("画像を読み込めませんでした"); }
  const file = form.get("image");
  if (!(file instanceof File) || file.size < 1 || file.size > MAX_SIZE) return jsonError("D1に保存できる1.5MB以下の画像を選択してください");
  const bytes = new Uint8Array(await file.arrayBuffer());
  const type = file.type.toLowerCase();
  const valid = (type === "image/png" && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47)
    || (type === "image/jpeg" && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff)
    || (type === "image/webp" && String.fromCharCode(...bytes.slice(0, 4)) === "RIFF" && String.fromCharCode(...bytes.slice(8, 12)) === "WEBP");
  if (!valid) return jsonError("PNG、JPEG、WebP画像を選択してください");
  try {
    const db = getDb();
    const [profile] = await db.select({ id: profiles.id }).from(profiles).where(eq(profiles.userId, user.id)).limit(1);
    if (!profile) return jsonError("先にプロフィールを作成してください", 404);
    const imageId = crypto.randomUUID();
    const createdAt = new Date();
    await db.insert(profileImages).values({ id: imageId, userId: user.id, contentType: type, data: Buffer.from(bytes), createdAt })
      .onConflictDoUpdate({ target: profileImages.userId, set: { id: imageId, contentType: type, data: Buffer.from(bytes), createdAt } });
    await db.update(profiles).set({ profileImage: imageId, updatedAt: createdAt }).where(and(eq(profiles.userId, user.id), eq(profiles.id, profile.id)));
    return NextResponse.json({ image: `/api/profile/image/${imageId}` });
  } catch (error) {
    console.error("Profile image upload failed", error);
    return jsonError("画像をD1に保存できませんでした", 503);
  }
}

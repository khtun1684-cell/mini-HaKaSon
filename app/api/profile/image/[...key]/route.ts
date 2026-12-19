import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { profileImages } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { jsonError } from "@/lib/http";

export async function GET(_request: Request, { params }: { params: Promise<{ key: string[] }> }) {
  const key = (await params).key.join("/");
  if (key.length !== 36 || !/^[0-9a-f-]+$/i.test(key)) return jsonError("画像が見つかりません", 404);
  const user = await getCurrentUser();
  if (!user) return jsonError("ログインしてください", 401);
  const [image] = await getDb().select({ contentType: profileImages.contentType, data: profileImages.data }).from(profileImages).where(eq(profileImages.id, key)).limit(1);
  if (!image) return jsonError("画像が見つかりません", 404);
  return new Response(new Uint8Array(image.data), { headers: { "Content-Type": image.contentType, "Cache-Control": "private, max-age=300", "X-Content-Type-Options": "nosniff" } });
}

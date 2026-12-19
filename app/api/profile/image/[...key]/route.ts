import { and, eq } from "drizzle-orm";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { getDb } from "@/db";
import { profiles } from "@/db/schema";
import { jsonError } from "@/lib/http";

export async function GET(_request: Request, { params }: { params: Promise<{ key: string[] }> }) {
  const key = (await params).key.join("/");
  if (key.length > 160 || key.includes("..")) return jsonError("画像が見つかりません", 404);
  const [profile] = await getDb().select({ image: profiles.profileImage }).from(profiles).where(eq(profiles.profileImage, key)).limit(1);
  if (!profile?.image) return jsonError("画像が見つかりません", 404);
  const { env } = getCloudflareContext();
  const object = await (env as CloudflareEnv).PROFILE_IMAGES.get(key);
  if (!object) return jsonError("画像が見つかりません", 404);
  return new Response(object.body, { headers: { "Content-Type": object.httpMetadata?.contentType ?? "application/octet-stream", "Cache-Control": "public, max-age=3600", "X-Content-Type-Options": "nosniff" } });
}

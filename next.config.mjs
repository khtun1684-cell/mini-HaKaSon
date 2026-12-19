import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare";

initOpenNextCloudflareForDev();

/** @type {import('next').NextConfig} */
const nextConfig = {
  // Keeps a standard .next output by default while allowing builds on synced folders
  // to use a separate, non-synced directory when needed.
  distDir: process.env.NEXT_DIST_DIR || ".next",
};

export default nextConfig;

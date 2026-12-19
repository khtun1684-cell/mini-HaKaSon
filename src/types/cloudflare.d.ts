declare global {
  interface CloudflareEnv {
    DB: D1Database;
    PROFILE_IMAGES: R2Bucket;
  }
}

export {};

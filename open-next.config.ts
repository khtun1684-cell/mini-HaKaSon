import { defineCloudflareConfig } from "@opennextjs/cloudflare";

// The app uses D1 for persistent data; incremental page caching is intentionally disabled.
export default defineCloudflareConfig({});

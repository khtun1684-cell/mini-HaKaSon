import { defineCloudflareConfig } from "@opennextjs/cloudflare";

// The app uses D1 for persistent data; incremental page caching is intentionally disabled.
const cloudflareConfig = defineCloudflareConfig({});

export default {
  ...cloudflareConfig,
  buildCommand: "npm run build:next",
};

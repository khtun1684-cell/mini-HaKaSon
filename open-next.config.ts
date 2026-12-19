import { defineCloudflareConfig } from "@opennextjs/cloudflare";

// The app uses D1 for persistent data; incremental page caching is intentionally disabled.
const cloudflareConfig = defineCloudflareConfig({});

const config = {
  ...cloudflareConfig,
  buildCommand: "npm run build:next",
};

export default config;

import type { NextConfig } from "next";

// cacheComponents is deliberately OFF: every page depends on the (mock) session
// cookie, so classic per-request dynamic rendering is simpler and lower-risk.
const nextConfig: NextConfig = {
  serverExternalPackages: ["mammoth"],
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;

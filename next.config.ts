import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
    // Anchor's NodeWallet reads keypairs with fs; it never runs in the browser.
    resolveAlias: {
      fs: { browser: "./src/shims/empty.js" },
    },
  },
};

export default nextConfig;

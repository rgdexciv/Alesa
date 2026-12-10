import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Static export: Capacitor copies `out/` into the APK, so nothing runs on a server.
  // (Cache Components and Partial Prefetching are not supported with `output: "export"`.)
  output: "export",
  // Emit `/concrete/mix/index.html` so every route is a plain folder of files.
  trailingSlash: true,
  images: { unoptimized: true },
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

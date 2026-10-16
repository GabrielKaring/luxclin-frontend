import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  outputFileTracingExcludes: {
    "*": ["node_modules/sharp/**", "node_modules/@img/**"],
  },
  images: {
    unoptimized: true,
    remotePatterns: [],
  },
};

export default nextConfig;

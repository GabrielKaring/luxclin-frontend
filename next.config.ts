import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [],
  },
  devIndicators: process.env.E2E === "1" ? false : undefined,
};

export default nextConfig;

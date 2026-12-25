import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Configure only a trusted mirror of this build's _next/static files.
  assetPrefix: process.env.STATIC_CDN_URL || undefined,
  images: { formats: ["image/webp"] },
  /* config options here */
};

export default nextConfig;

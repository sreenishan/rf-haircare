import path from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // A stray package-lock.json in the user folder made Next pick the wrong
  // workspace root. Pin it to this app.
  outputFileTracingRoot: path.join(__dirname),
  eslint: { ignoreDuringBuilds: true },
  // Lets a second build (tests) sit beside the one being served.
  distDir: process.env.NEXT_DIST_DIR || ".next",
  // Only small brand marks use next/image; serve them as they are.
  images: { unoptimized: true },
  // The round "N" badge of the development server covers the patient app's Home tab.
  devIndicators: false,
  experimental: {
    // Guided photos are uploaded as compressed JPEG data from the browser.
    serverActions: { bodySizeLimit: "8mb" },
  },
  // The demo store and uploaded photos live in ./data. They are data, never
  // modules: the dev watcher must not rebuild every time a record is saved.
  webpack: (config, { dev }) => {
    if (dev) {
      config.watchOptions = {
        ...config.watchOptions,
        ignored: ["**/node_modules/**", "**/.git/**", "**/data/**"],
      };
    }
    return config;
  },
};

export default nextConfig;

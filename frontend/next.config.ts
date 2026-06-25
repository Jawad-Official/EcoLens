import type { NextConfig } from "next";
import path from "path";

const nextConfig: NextConfig = {
  transpilePackages: ["cesium", "resium", "@cesium/engine", "@cesium/widgets"],
  webpack: (config) => {
    // Cesium requires AMD module support
    config.amd = { toUrlUndefined: true };

    // Fallbacks for Node.js modules
    config.resolve.fallback = {
      ...config.resolve.fallback,
      fs: false,
      net: false,
      tls: false,
      path: false,
      crypto: false,
    };

    // Properly resolve Cesium
    const cesiumPath = path.dirname(require.resolve("cesium"));
    config.resolve.alias = {
      ...config.resolve.alias,
      cesium: cesiumPath,
    };

    return config;
  },
};

export default nextConfig;

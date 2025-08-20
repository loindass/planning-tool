// next.config.js
const path = require("path");

/** @type {import('next').NextConfig} */
const nextConfig = {
  trailingSlash: true,
  images: { unoptimized: true },
  basePath: "",
  assetPrefix: "",
  generateEtags: false,

  experimental: {
    allowedDevOrigins: [
      "http://192.168.171.1:3000",
      "http://localhost:3000"
    ],
  },

  webpack: (config) => {
    config.resolve ??= {};
    config.resolve.alias ??= {};
    config.resolve.alias["next/link"] = path.resolve(__dirname, "lib/legacy-link.js");
    return config;
  },
};

module.exports = nextConfig;

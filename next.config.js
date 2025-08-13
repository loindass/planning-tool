// next.config.js
const path = require("path");

/** @type {import('next').NextConfig} */
const nextConfig = {
  trailingSlash: true,
  images: {
    unoptimized: true,
  },
  swcMinify: true,
  basePath: "",
  assetPrefix: "",
  generateEtags: false,

  // Add a webpack alias so all `next/link` imports use our legacy wrapper
  webpack: (config) => {
    config.resolve = config.resolve || {};
    config.resolve.alias = config.resolve.alias || {};
    config.resolve.alias["next/link"] = path.resolve(__dirname, "lib/legacy-link.js");
    return config;
  },
};

module.exports = nextConfig;

/** @type {import('next').NextConfig} */
const nextConfig = {
  trailingSlash: true,
  images: {
    unoptimized: true,
  },
  swcMinify: true,
  basePath: '',
  assetPrefix: '',
  generateEtags: false,
}

module.exports = nextConfig

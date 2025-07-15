/** @type {import('next').NextConfig} */
const nextConfig = {
  output: 'export',
  trailingSlash: true,
  images: {
    unoptimized: true,
  },
  // Disable server-side features for static export
  swcMinify: true,
  // Add this to handle potential routing issues
  basePath: '',
  assetPrefix: '',
  // Ensure proper handling of static files
  generateEtags: false,
}

module.exports = nextConfig

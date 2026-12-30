/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: {
    // middleware.ts sees uploads too: allow a 10MB PDF plus its form wrapper
    middlewareClientMaxBodySize: '12mb',
  },
  // Increase server timeout for long-running batch operations
  serverRuntimeConfig: {
    timeout: 300000, // 5 minutes in milliseconds
  },
}

module.exports = nextConfig

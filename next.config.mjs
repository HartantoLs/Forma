/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  distDir: process.env.NEXT_DIST_DIR || ".next",
  experimental: {
    // Keep visited dynamic pages in the client router cache briefly so back/forward
    // and revisits are instant. Mutations call router.refresh(), which clears it.
    staleTimes: { dynamic: 30 },
  },
};

export default nextConfig;

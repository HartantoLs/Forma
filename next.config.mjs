/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Tool HTML can be large; Supabase is called from the browser, so no body limits apply here.
};

export default nextConfig;

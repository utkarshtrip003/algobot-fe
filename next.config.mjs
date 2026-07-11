/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // The old Vite build (`tsc -b && vite build`) never ran ESLint; keep that.
  // Lint on demand with `npm run lint`. Types are still checked at build time.
  eslint: { ignoreDuringBuilds: true },
  async redirects() {
    return [
      { source: "/portfolio", destination: "/dashboard", permanent: false },
      { source: "/library", destination: "/strategies", permanent: false },
    ];
  },
};

export default nextConfig;

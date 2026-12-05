/** @type {import('next').NextConfig} */
const testBuild = process.env.NEXT_DIST_DIR; // set only by the Playwright run

const nextConfig = {
  reactStrictMode: true,
  distDir: testBuild || ".next",
  typescript: { tsconfigPath: testBuild ? "tsconfig.e2e.json" : "tsconfig.json" },
  // Old /reports links (docs, bookmarks) now land on the real /explore routes.
  async redirects() {
    return [
      { source: "/reports", destination: "/explore", permanent: false },
      { source: "/reports/:id", destination: "/explore/:id", permanent: false },
    ];
  },
};
export default nextConfig;

/** @type {import('next').NextConfig} */
const testBuild = process.env.NEXT_DIST_DIR; // set only by the Playwright run

const nextConfig = {
  reactStrictMode: true,
  distDir: testBuild || ".next",
  typescript: { tsconfigPath: testBuild ? "tsconfig.e2e.json" : "tsconfig.json" },
};
export default nextConfig;

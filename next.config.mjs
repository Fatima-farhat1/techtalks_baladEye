/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Old /reports links (docs, bookmarks) now land on the real /explore routes.
  async redirects() {
    return [
      { source: "/reports", destination: "/explore", permanent: false },
      { source: "/reports/:id", destination: "/explore/:id", permanent: false },
    ];
  },
};
export default nextConfig;

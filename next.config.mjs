/** @type {import("next").NextConfig} */
const nextConfig = {
  async redirects() {
    return [
      { source: "/profile", destination: "/espace?section=profil", permanent: false },
      { source: "/settings", destination: "/espace?section=preferences", permanent: false },
      { source: "/overlay/promo", destination: "/admin/regie", permanent: false },
      { source: "/overlay/social", destination: "/admin/animations/reseaux", permanent: false },
      { source: "/admin/promo", destination: "/admin/regie", permanent: false },
    ]
  },
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "community.akamai.steamstatic.com",
      },
      {
        protocol: "https",
        hostname: "raw.githubusercontent.com",
      },
    ],
  },
};

export default nextConfig;


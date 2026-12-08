import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    formats: ["image/webp", "image/avif"],
  },
  async headers() {
    return [
      {
        // Private client report links (/r/<token>): never index, never leak the token via Referer.
        source: "/r/:path*",
        headers: [
          { key: "X-Robots-Tag", value: "noindex, nofollow, noarchive" },
          { key: "Referrer-Policy", value: "no-referrer" },
          { key: "Cache-Control", value: "private, no-store" },
        ],
      },
    ];
  },
  async redirects() {
    return [
      {
        source: "/",
        has: [{ type: "host", value: "www.buildkind.tech" }],
        destination: "https://buildkind.tech/",
        permanent: true,
      },
      {
        source: "/:path*",
        has: [{ type: "host", value: "www.buildkind.tech" }],
        destination: "https://buildkind.tech/:path*",
        permanent: true,
      },
    ];
  },
};

export default nextConfig;

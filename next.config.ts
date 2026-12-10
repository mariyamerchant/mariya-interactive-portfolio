import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["pdfkit"],
  outputFileTracingIncludes: { "/demos/*/source": ["./components/demos/demo.tsx"] },
  async redirects() {
    return [
      { source: "/portfolio", destination: "/?gallery=entrance", permanent: true },
      { source: "/about", destination: "/?gallery=biography", permanent: true },
      { source: "/skills", destination: "/?gallery=technology", permanent: true },
      { source: "/projects/:slug", destination: "/?gallery=innovation&exhibit=project-:slug", permanent: true },
      { source: "/projects", destination: "/?gallery=innovation", permanent: true },
      { source: "/lab", destination: "/?view=3d&curator=1", permanent: true },
      { source: "/certifications", destination: "/?gallery=achievement", permanent: true },
      { source: "/research", destination: "/?gallery=literature", permanent: true },
      { source: "/contact", destination: "/?gallery=exit&exhibit=contact", permanent: true },
    ];
  },
  experimental: {
    agentFeedback: true,
  },
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;

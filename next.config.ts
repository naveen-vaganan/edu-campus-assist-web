import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Produces a minimal self-contained server (.next/standalone/server.js) for the Docker image.
  output: "standalone",

  // Tailwind CSS v4 processing for Turbopack builds.
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },

  // Proxy target for /api/* -> NestJS backend (zero CORS: the browser only calls /api/*).
  //
  // NOTE: Next.js resolves rewrite destinations at BUILD time and stores them in the build
  // manifest, so a runtime API_BASE_URL on Cloud Run would be ignored by the rewrite.
  // Requests are therefore proxied at runtime by src/app/api/[...path]/route.ts, which reads
  // process.env.API_BASE_URL on every request. The rewrite is registered under `fallback`,
  // which is only checked AFTER dynamic routes, so the route handler always serves /api/*
  // and the rewrite acts purely as a declaration/backstop of the intended mapping.
  async rewrites() {
    return {
      fallback: [
        {
          source: "/api/:path*",
          destination: `${process.env.API_BASE_URL || "http://localhost:8080"}/api/:path*`,
        },
      ],
    };
  },
};

export default nextConfig;

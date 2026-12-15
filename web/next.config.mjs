const isProduction = process.env.NODE_ENV === "production";

/** @type {import('next').NextConfig} */

const nextConfig = {
  output: isProduction ? "export" : undefined,
  images: { unoptimized: true },
  trailingSlash: false,
  reactCompiler: true,
  // The dev tools badge sits on the Mês tab at 375 and swallows its taps.
  devIndicators: false,
  // The landing must not wait on a render-blocking stylesheet request (SOL-261).
  experimental: { inlineCss: true },
  compiler: {
    removeConsole: isProduction,
  },
  // Dev only: the export has no server, and in production axum answers /api on the same origin.
  ...(isProduction
    ? {}
    : {
        rewrites: async () => [{ source: "/api/:path*", destination: "http://localhost:8080/api/:path*" }],
      }),
};

export default nextConfig;

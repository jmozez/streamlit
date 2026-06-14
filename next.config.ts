import type { NextConfig } from "next";
import { withSentryConfig } from "@sentry/nextjs";

const nextConfig: NextConfig = {
  output: "standalone",
  /* config options here */
  typescript: {
    ignoreBuildErrors: false, // Enable strict TypeScript checking for production
  },
  reactStrictMode: true, // Enable React strict mode for production
  eslint: {
    ignoreDuringBuilds: false, // Enable ESLint checking for production
  },
  // Production optimizations
  poweredByHeader: false,
  compress: true,
  // Security headers
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          {
            key: 'X-Frame-Options',
            value: 'DENY',
          },
          {
            key: 'X-Content-Type-Options',
            value: 'nosniff',
          },
          {
            key: 'Referrer-Policy',
            value: 'origin-when-cross-origin',
          },
          {
            key: 'Permissions-Policy',
            value: 'camera=(), microphone=(), geolocation=()',
          },
          // Required for demucs-wasm SharedArrayBuffer support
          {
            key: 'Cross-Origin-Opener-Policy',
            value: 'same-origin',
          },
          {
            key: 'Cross-Origin-Embedder-Policy',
            value: 'require-corp',
          },
          {
            key: 'Content-Security-Policy',
            value: [
              "default-src 'self'",
              // Next.js inline scripts + WASM eval required for ONNX Runtime
              "script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' https://unpkg.com",
              "style-src 'self' 'unsafe-inline'",
              // Fonts, CDN assets, HuggingFace model downloads
              "font-src 'self' data:",
              "img-src 'self' data: blob: https:",
              // WASM blobs + object URLs for audio
              "worker-src 'self' blob:",
              "connect-src 'self' https://unpkg.com https://huggingface.co https://nominatim.openstreetmap.org https://api.replicate.com",
              "media-src 'self' blob: data:",
              "object-src 'none'",
              "base-uri 'self'",
              "form-action 'self'",
              "frame-ancestors 'none'",
            ].join('; '),
          },
        ],
      },
    ];
  },
  // Environment variables
  env: {
    NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL || 'https://streamlit.in4metrix.dev',
  },
  // Image optimization for production
  images: {
    domains: ['streamlit.in4metrix.dev'],
    formats: ['image/webp', 'image/avif'],
  },
  // Experimental features
  experimental: {
    optimizeCss: true,
    optimizePackageImports: ['lucide-react', '@radix-ui/react-icons'],
  },
};

export default withSentryConfig(nextConfig, {
  silent: true,
  org: process.env.SENTRY_ORG,
  project: process.env.SENTRY_PROJECT,
  widenClientFileUpload: true,
  hideSourceMaps: true,
  disableLogger: true,
  automaticVercelMonitors: false,
});

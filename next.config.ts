import type { NextConfig } from 'next';
import path from 'path';

const backendOrigin = process.env.BACKEND_ORIGIN?.trim().replace(/\/+$/, '') ?? '';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  outputFileTracingRoot: path.resolve(__dirname),
  async rewrites() {
    if (!backendOrigin) {
      return [];
    }

    return [
      {
        source: '/api/v1/:path*',
        destination: `${backendOrigin}/api/v1/:path*`,
      },
    ];
  },
};

export default nextConfig;

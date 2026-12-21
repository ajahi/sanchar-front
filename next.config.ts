import type { NextConfig } from 'next';

// /api/v1/* is proxied to the FastAPI backend in middleware.ts (runtime env,
// so one image runs anywhere). Doing it here via rewrites() would bake the URL at build.
const nextConfig: NextConfig = {
  output: 'standalone',
  // Put <meta> tags in <head> for every visitor, not only known bots: link previews (Facebook, WhatsApp) must see og:image there.
  htmlLimitedBots: /.*/,
};

export default nextConfig;

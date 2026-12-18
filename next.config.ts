import type { NextConfig } from 'next';

// Deriva el host de Storage desde la misma env var que ya usan los clientes
// de Supabase, en vez de hardcodear el dominio: funciona igual en local
// (127.0.0.1:45321) y en el proyecto cloud, sin tocar este archivo por env.
// Ver docs/decisiones.md, fase 6.
const supabaseUrl = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? 'http://127.0.0.1:45321');

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [
      {
        protocol: supabaseUrl.protocol.replace(':', '') as 'http' | 'https',
        hostname: supabaseUrl.hostname,
        port: supabaseUrl.port,
        pathname: '/storage/v1/object/public/**',
      },
    ],
  },
};

export default nextConfig;

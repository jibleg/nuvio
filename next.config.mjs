/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Production Next.js server (PM2 + nginx reverse proxy). Standalone output
  // ships a minimal self-contained server for /opt/nuvio.
  output: "standalone",
  experimental: {
    serverActions: {
      // El logo del emisor admite hasta 2 MB (ver features/sucursales/logo-reglas.ts);
      // el tope de 1 MB por defecto lo rechazaba con 413. Holgura para el multipart.
      bodySizeLimit: "3mb",
    },
  },
};

export default nextConfig;

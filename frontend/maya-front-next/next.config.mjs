import createNextIntlPlugin from "next-intl/plugin";
import { SECURITY_HEADERS } from "./src/lib/securityHeaders.mjs";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.js");

/** @type {import('next').NextConfig} */
const nextConfig = {
  // o2switch (hébergement mutualisé) : limite le build à un seul worker,
  // faute de quoi le build échoue (pthread_create / SIGABRT, voir
  // docs/DEPLOIEMENT_O2SWITCH.md section 3) sur les ressources CPU/RAM
  // limitées du serveur.
  experimental: {
    cpus: 1,
    workerThreads: false,
  },
  // SEC-00 (V6.5) : en-têtes de sécurité sur toutes les réponses (voir src/lib/securityHeaders.mjs).
  poweredByHeader: false,
  async headers() {
    return [{ source: "/:path*", headers: SECURITY_HEADERS }];
  },
  async redirects() {
    return [
      {
        source: "/exigence/analyses-eurofins",
        destination: "/acces-analyses-eurofins",
        permanent: true,
      },
      {
        source: "/gestion",
        destination: "/admin/gestion",
        permanent: true,
      },
    ];
  },
};

export default withNextIntl(nextConfig);

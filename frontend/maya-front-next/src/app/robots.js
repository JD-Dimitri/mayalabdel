import { SITE_URL } from "@/lib/seo";

export default function robots() {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: [
        "/admin",
        "/reception-mails-correspondance-privee",
        "/api/",
        "/maintenance",
        "/entree-residence",
      ],
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}

import type { MetadataRoute } from "next";

// Only the public pages are worth crawling; the app routes just 307 to /login anyway.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{
      userAgent: "*",
      allow: "/",
      disallow: ["/dashboard", "/strategies", "/chart", "/alerts", "/intel", "/onboarding", "/auth/"],
    }],
    sitemap: "https://www.tradepilotai.co.in/sitemap.xml",
  };
}

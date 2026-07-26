import type { MetadataRoute } from "next";

// spec §7.4: only the public product page is meant to be crawlable —
// everything else in this internal ERP is behind auth anyway, but keeping
// crawlers out avoids indexing login pages or leaking route structure.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/p/",
      disallow: "/",
    },
  };
}

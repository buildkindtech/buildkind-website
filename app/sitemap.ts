import type { MetadataRoute } from "next";

// Private client report pages (/r/<token>) are intentionally never listed here.
export default function sitemap(): MetadataRoute.Sitemap {
  return [
    {
      url: "https://buildkind.tech/",
      lastModified: new Date(),
      changeFrequency: "weekly",
      priority: 1,
    },
  ];
}

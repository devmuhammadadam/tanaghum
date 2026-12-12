import type { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  const siteUrl =
    process.env.SITE_URL?.trim() || "https://tanaghum-cloud.vercel.app";

  return [
    {
      url: new URL("/en", siteUrl).toString(),
      lastModified: new Date(),
      changeFrequency: "weekly",
      priority: 1,
      alternates: {
        languages: {
          en: new URL("/en", siteUrl).toString(),
          ar: new URL("/ar", siteUrl).toString(),
        },
      },
    },
    {
      url: new URL("/ar", siteUrl).toString(),
      lastModified: new Date(),
      changeFrequency: "weekly",
      priority: 1,
      alternates: {
        languages: {
          en: new URL("/en", siteUrl).toString(),
          ar: new URL("/ar", siteUrl).toString(),
        },
      },
    },
  ];
}

import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  const siteUrl =
    process.env.SITE_URL?.trim() || "https://tanaghum-cloud.vercel.app";

  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: [
        "/en/dashboard",
        "/ar/dashboard",
        "/en/login",
        "/ar/login",
        "/en/register",
        "/ar/register",
        "/en/forgot-password",
        "/ar/forgot-password",
        "/en/reset-password",
        "/ar/reset-password",
      ],
    },
    sitemap: new URL("/sitemap.xml", siteUrl).toString(),
  };
}

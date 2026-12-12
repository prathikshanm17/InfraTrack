import type { MetadataRoute } from "next";
import { getSiteUrl } from "@/lib/env";

export default function sitemap(): MetadataRoute.Sitemap {
  const siteUrl = getSiteUrl();
  const publicRoutes = [
    "",
    "/issues",
    "/assets",
    "/track",
    "/login",
    "/register",
    "/privacy",
    "/terms",
  ];

  return publicRoutes.map((route) => ({
    url: `${siteUrl}${route}`,
    lastModified: new Date(),
    changeFrequency: route === "" || route === "/issues" ? "daily" : "monthly",
    priority: route === "" ? 1 : 0.7,
  }));
}

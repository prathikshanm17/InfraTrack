import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "InfraTrack",
    short_name: "InfraTrack",
    description:
      "Public Infrastructure Asset Monitoring System for reporting and tracking municipal repairs.",
    start_url: "/",
    display: "standalone",
    background_color: "#F7F6F2",
    theme_color: "#0F5C5C",
    icons: [
      {
        src: "/logo.svg",
        sizes: "any",
        type: "image/svg+xml",
      },
    ],
  };
}

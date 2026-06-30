import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Pulse Tracker",
    short_name: "Pulse",
    description: "Manual heart rate measurement and recovery tracking.",
    start_url: "/",
    display: "standalone",
    background_color: "#f7f7f2",
    theme_color: "#0d9488",
    icons: [
      {
        src: "/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "maskable"
      }
    ]
  };
}

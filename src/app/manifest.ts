import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "AI Checkbook",
    short_name: "Checkbook",
    description: "A calm digital check register with AI cash-flow coaching.",
    start_url: "/",
    display: "standalone",
    background_color: "#f6f7f4",
    theme_color: "#16252b",
    icons: [
      {
        src: "/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
      },
    ],
  };
}

import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "IELTSroutine — 30 Kunlik Safar",
    short_name: "IELTSroutine",
    description: "30 kunlik ingliz tili: Grammatika, Lug‘at va Serial",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#f2efe9",
    theme_color: "#8e3b2e",
    icons: [
      {
        src: "/icon-192.png",
        sizes: "192x192",
        type: "image/png",
      },
      {
        src: "/icon-512.png",
        sizes: "512x512",
        type: "image/png",
      },
      {
        src: "/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
      },
    ],
  };
}

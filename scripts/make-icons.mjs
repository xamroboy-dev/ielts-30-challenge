import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";

const publicDir = path.resolve("public");
const appDir = path.resolve("app");

fs.mkdirSync(publicDir, { recursive: true });
fs.mkdirSync(appDir, { recursive: true });

const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#47494a"/>
      <stop offset="55%" stop-color="#2c2e2f"/>
      <stop offset="100%" stop-color="#191a1b"/>
    </linearGradient>
    <linearGradient id="rim" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#9a9c9e"/>
      <stop offset="50%" stop-color="#5a5d5f"/>
      <stop offset="100%" stop-color="#353738"/>
    </linearGradient>
  </defs>

  <rect x="24" y="24" width="464" height="464" rx="112" ry="112" fill="url(#bg)" stroke="url(#rim)" stroke-width="18"/>

  <!-- Yuqoridagi kitob / yoy -->
  <path d="M138 156 Q256 96 374 156" fill="none" stroke="#e3e4e6" stroke-width="22" stroke-linecap="round"/>

  <!-- IR harflari -->
  <text
    x="256"
    y="312"
    text-anchor="middle"
    fill="#ffffff"
    font-family="Arial, Helvetica, sans-serif"
    font-size="146"
    font-weight="800"
    letter-spacing="4"
  >IR</text>

  <!-- Pastki chiziq -->
  <line x1="176" y1="382" x2="336" y2="382" stroke="#8a8d90" stroke-width="20" stroke-linecap="round"/>
</svg>`;

fs.writeFileSync(path.join(publicDir, "icon.svg"), svg, "utf8");

await sharp(Buffer.from(svg)).resize(192, 192).png().toFile(path.join(publicDir, "icon-192.png"));
await sharp(Buffer.from(svg)).resize(512, 512).png().toFile(path.join(publicDir, "icon-512.png"));

const manifestTs = `import type { MetadataRoute } from "next";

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
`;

fs.writeFileSync(path.join(appDir, "manifest.ts"), manifestTs, "utf8");
console.log("Tayyor: icon.svg, icon-192.png, icon-512.png va app/manifest.ts yaratildi!");

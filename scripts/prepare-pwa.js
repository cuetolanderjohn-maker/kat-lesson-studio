const fs = require("fs");
const path = require("path");

const mode = process.argv[2] || "prod";
const basePath =
  process.env.NEXT_PUBLIC_BASE_PATH !== undefined
    ? process.env.NEXT_PUBLIC_BASE_PATH
    : mode === "dev"
    ? ""
    : "/kat-lesson-studio";

const prefix = basePath ? `${basePath}/` : "/";

const manifest = {
  id: `${prefix}`,
  name: "Kat's Studio — Lesson Plan Maker",
  short_name: "Kat's Studio",
  description:
    "Buttercream curriculum studio for Ms. Kathrynn Ross L. Acola at La Consolacion College - Pasig. Works on iPhone, iPad, and Android.",
  start_url: `${prefix}`,
  scope: `${prefix}`,
  display: "standalone",
  orientation: "any",
  background_color: "#FFFDF4",
  theme_color: "#FEF6D8",
  categories: ["education", "productivity"],
  icons: [
    {
      src: `${prefix}icons/icon-192.png`,
      sizes: "192x192",
      type: "image/png",
      purpose: "any",
    },
    {
      src: `${prefix}icons/icon-512.png`,
      sizes: "512x512",
      type: "image/png",
      purpose: "any",
    },
    {
      src: `${prefix}icons/icon-maskable-512.png`,
      sizes: "512x512",
      type: "image/png",
      purpose: "maskable",
    },
  ],
};

const outPath = path.join(__dirname, "..", "public", "manifest.webmanifest");
fs.writeFileSync(outPath, JSON.stringify(manifest, null, 2) + "\n", "utf8");
console.log(`[PWA] Wrote ${outPath} with basePath="${basePath}"`);

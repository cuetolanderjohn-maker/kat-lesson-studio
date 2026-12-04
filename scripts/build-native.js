const { execSync } = require("child_process");
const fs = require("fs");
const path = require("path");

const rootDir = path.join(__dirname, "..");
const outDir = path.join(rootDir, "out");

// Remove stale out/.git from prior gh-pages deploys so native bundles stay clean
const staleOutGit = path.join(outDir, ".git");
if (fs.existsSync(staleOutGit)) {
  fs.rmSync(staleOutGit, { recursive: true, force: true });
}

const env = {
  ...process.env,
  NEXT_PUBLIC_BASE_PATH: "",
};

console.log("[Capacitor Native] Preparing root-path PWA manifest...");
execSync("node scripts/prepare-pwa.js dev", { stdio: "inherit", cwd: rootDir, env });

console.log("[Capacitor Native] Building root-path static export...");
execSync("npx next build", { stdio: "inherit", cwd: rootDir, env });

if (fs.existsSync(staleOutGit)) {
  fs.rmSync(staleOutGit, { recursive: true, force: true });
}

console.log("[Capacitor Native] Ready in ./out");

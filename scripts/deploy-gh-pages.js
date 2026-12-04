const { execSync } = require("child_process");
const fs = require("fs");
const path = require("path");

const REPO_URL =
  process.env.GH_PAGES_REPO ||
  "https://github.com/cuetolanderjohn-maker/kat-lesson-studio.git";
const LIVE_URL =
  process.env.GH_PAGES_URL ||
  "https://cuetolanderjohn-maker.github.io/kat-lesson-studio/";

console.log("[GitHub Pages] Starting build and export...");
execSync("npm run build", { stdio: "inherit" });

const outDir = path.join(__dirname, "..", "out");
const noJekyllPath = path.join(outDir, ".nojekyll");
fs.writeFileSync(noJekyllPath, "# Bypass Jekyll\n");

console.log("[GitHub Pages] Deploying to gh-pages branch...");
process.chdir(outDir);

execSync("git init", { stdio: "inherit" });
execSync("git add -A", { stdio: "inherit" });
try {
  execSync('git commit -m "deploy: update Kat\'s Studio PWA on GitHub Pages"', {
    stdio: "inherit",
  });
} catch {
  console.log("No changes to commit.");
}
execSync("git branch -M gh-pages", { stdio: "inherit" });
try {
  execSync(`git remote add origin ${REPO_URL}`, { stdio: "ignore" });
} catch {
  // Remote might already exist
}
execSync("git push -f origin gh-pages", { stdio: "inherit" });
console.log(`[GitHub Pages] Successfully deployed to ${LIVE_URL}`);

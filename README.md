# Kat's Studio — Lesson Plan Maker (iPhone, iPad & Android PWA)

Automated DepEd MATATAG & La Consolacion College - Pasig (LCCP) Curriculum Studio tailored for **Ms. Kathrynn Ross L. Acola (Kat)** across **iPhone, iPad, and Android**.

Built with a warm **Buttercream & Honey Blossom** pastel-yellow interface, preserving every API, AI vision fallback, curriculum template, illustration generator, and export engine from the original Lesson Plan Maker.

---

## Install on iPhone, iPad, and Android

- **iPhone & iPad (Safari):** Open the deployed HTTPS URL in Safari, tap the **Share** icon, and choose **Add to Home Screen**.
- **Android (Chrome / Edge / Samsung Internet):** Open the deployed HTTPS URL and tap **Install App Now** on the welcome card (or tap the browser menu and select **Install app**).

Once installed on the Home Screen, Kat's Studio launches in full-screen standalone mode straight into the mobile/tablet workspace.

---

## Development & GitHub Pages Deployment

```bash
npm install
npm run dev       # Starts local dev server at http://localhost:3000
npm test          # Runs the 29-test curriculum, OCR, DOCX, and SlideBot suite
npm run build     # Produces static PWA export in ./out for /kat-lesson-studio
npm run deploy    # Builds and pushes ./out to the gh-pages branch
```

To deploy under a different GitHub Pages repository name or custom root domain, set `NEXT_PUBLIC_BASE_PATH` (for example, `""` for root or `"/my-repo"`), `GH_PAGES_REPO`, and `GH_PAGES_URL` before running `npm run build` or `npm run deploy`.

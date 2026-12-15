# Security & Backend Proxy Deployment Guide

## What Was Hardened
- **Zero frontend API secrets:** Removed all embedded Gemini and Groq API keys from client source code (`lib/sampleData.ts`) and removed all direct browser-to-AI-provider API calls.
- **Backend API Proxy (`backend/core/`):** All AI vision, scene prompt, slide text/image, and telemetry calls now go through server-side endpoints:
  - `GET /api/health`
  - `POST /api/ai/lesson-plan`
  - `POST /api/ai/scene-prompt`
  - `POST /api/ai/slide-text`
  - `POST /api/ai/slide-image`
  - `POST /api/telemetry/log`
- **Backend Controls:**
  - Strict CORS origin allowlist (`ALLOWED_ORIGINS` + GitHub Pages, Capacitor iOS/Android, localhost)
  - Optional timing-safe Studio Access Code (`APP_ACCESS_KEY`, sent via `X-Studio-Key` from `sessionStorage`)
  - Per-IP sliding-window rate limiting (`10 req/min` on vision/image, `20 req/min` on text)
  - Strict JSON Content-Type, byte-size caps, image count & MIME allowlists, and server-side model allowlists (SSRF blocked)
  - Secret redaction in logs and generic sanitized client error messages
- **Frontend & Mobile Hardening:**
  - Removed unused unpinned third-party script (`js.puter.com`)
  - Added Content Security Policy (`CSP`), `Referrer-Policy: no-referrer`, and Vercel HTTP security headers (`HSTS`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`)
  - Disabled Android mixed HTTP content (`allowMixedContent: false`)
  - Added client-side photo upload validation (max 10 MB/file, max 10 pages, strict image MIME/extension allowlist)

---

## Immediate Action Required: Rotate Previously Exposed Keys
Because older commits in Git history contained encoded Gemini and Groq keys, **revoke and regenerate** both keys immediately:
1. Google AI Studio: https://aistudio.google.com/app/apikey — delete the old Gemini key and create a new one.
2. Groq Console: https://console.groq.com/keys — revoke the old Groq key and create a new one.

---

## Deploy Your Secure Backend (Pick One Free Option)

### Option A: Cloudflare Workers (Recommended — keeps GitHub Pages + Android APK + iOS IPA working)
```bash
cd backend/cloudflare-worker
npx wrangler login
npx wrangler secret put GEMINI_API_KEY
npx wrangler secret put GROQ_API_KEY
# Optional: protect your quota with a Studio PIN that Kat enters in Profile
npx wrangler secret put APP_ACCESS_KEY
npx wrangler deploy
```
Copy the deployed Worker URL (e.g., `https://kat-lesson-studio-api.<your-subdomain>.workers.dev`), then:
1. For GitHub Pages / local builds, set `NEXT_PUBLIC_API_BASE_URL=https://kat-lesson-studio-api.<your-subdomain>.workers.dev` and re-run `npm run deploy`.
2. For Android APK & iOS IPA GitHub Actions builds, add a **Repository Variable** (Settings -> Secrets and variables -> Actions -> Variables) named `NEXT_PUBLIC_API_BASE_URL` with your Worker URL.

### Option B: Vercel (Hosts both Web App + `/api/*` Backend Together)
1. Import `cuetolanderjohn-maker/kat-lesson-studio` into Vercel.
2. In **Project Settings -> Environment Variables**, add:
   - `GEMINI_API_KEY` (your new Gemini key)
   - `GROQ_API_KEY` (your new Groq key)
   - `APP_ACCESS_KEY` (optional Studio PIN)
3. Deploy — `vercel.json` automatically configures static hosting, `/api/*` serverless functions, and strict HTTP security headers.

### Local Development
1. Copy `.env.example` to `.env.local` and set `GEMINI_API_KEY` (and optionally `GROQ_API_KEY` / `APP_ACCESS_KEY`).
2. Start the backend proxy in Terminal 1: `npm run dev:api` (runs on `http://127.0.0.1:8787`).
3. Start the frontend in Terminal 2: `npm run dev` (runs on `http://localhost:3000`).

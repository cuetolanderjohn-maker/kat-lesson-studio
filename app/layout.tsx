import type { Metadata, Viewport } from "next";
import "./globals.css";
import { withBasePath } from "@/lib/basePath";
import { ServiceWorkerRegistrar } from "@/components/ServiceWorkerRegistrar";

function getConfiguredApiOrigin(): string {
  const raw = (process.env.NEXT_PUBLIC_API_BASE_URL || "").trim();
  if (!raw) return "";
  try {
    return new URL(raw).origin;
  } catch {
    return "";
  }
}

const configuredApiOrigin = getConfiguredApiOrigin();

const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' blob:",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com data:",
  "img-src 'self' data: blob: https://*.hf.space https://image.pollinations.ai https://*.r2.cloudflarestorage.com https://picsum.photos https://fastly.picsum.photos",
  `connect-src 'self' ${configuredApiOrigin ? `${configuredApiOrigin} ` : ""}http://127.0.0.1:8787 http://localhost:8787 https://*.workers.dev https://*.vercel.app https://*.hf.space https://image.pollinations.ai https://aihorde.net https://cdn.jsdelivr.net https://unpkg.com`,
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join("; ");

export const metadata: Metadata = {
  title: "Kat's Studio | Lesson Plan Maker for iPhone, iPad & Android",
  description:
    "Buttercream curriculum studio for Ms. Kathrynn Ross L. Acola at La Consolacion College - Pasig. Transform textbook photos into official DepEd MATATAG and LCCP lesson plans.",
  manifest: withBasePath("/manifest.webmanifest"),
  referrer: "no-referrer",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Kat's Studio",
  },
  formatDetection: {
    telephone: false,
  },
  icons: {
    icon: [
      { url: withBasePath("/icons/icon-192.png"), sizes: "192x192", type: "image/png" },
      { url: withBasePath("/icons/icon-512.png"), sizes: "512x512", type: "image/png" },
    ],
    apple: [
      { url: withBasePath("/icons/apple-touch-icon.png"), sizes: "180x180", type: "image/png" },
    ],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  viewportFit: "cover",
  themeColor: "#FEF6D8",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <head>
        <meta httpEquiv="Content-Security-Policy" content={CONTENT_SECURITY_POLICY} />
        <meta name="referrer" content="no-referrer" />
        <meta name="mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="default" />
        <meta name="apple-mobile-web-app-title" content="Kat's Studio" />
      </head>
      <body className="min-h-screen flex flex-col bg-canvas text-espresso-900 font-sans selection:bg-butter-200 selection:text-espresso-900">
        <ServiceWorkerRegistrar />
        {children}
      </body>
    </html>
  );
}

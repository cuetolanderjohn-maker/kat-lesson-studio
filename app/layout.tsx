import type { Metadata, Viewport } from "next";
import "./globals.css";
import { withBasePath } from "@/lib/basePath";
import { ServiceWorkerRegistrar } from "@/components/ServiceWorkerRegistrar";

export const metadata: Metadata = {
  title: "Kat's Studio | Lesson Plan Maker for iPhone, iPad & Android",
  description:
    "Buttercream curriculum studio for Ms. Kathrynn Ross L. Acola at La Consolacion College - Pasig. Transform textbook photos into official DepEd MATATAG and LCCP lesson plans.",
  manifest: withBasePath("/manifest.webmanifest"),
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
        <meta name="mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="default" />
        <meta name="apple-mobile-web-app-title" content="Kat's Studio" />
        <script src="https://js.puter.com/v2/" async></script>
      </head>
      <body className="min-h-screen flex flex-col bg-canvas text-espresso-900 font-sans selection:bg-butter-200 selection:text-espresso-900">
        <ServiceWorkerRegistrar />
        {children}
      </body>
    </html>
  );
}

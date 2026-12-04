"use client";

import React, { useEffect, useState } from "react";
import { Download, Share, PlusSquare, Smartphone, Tablet, CheckCircle2, Sparkles } from "lucide-react";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

export type DetectedPlatform = "ios" | "android" | "desktop";

export function usePwaInstall() {
  const [platform, setPlatform] = useState<DetectedPlatform>("desktop");
  const [isStandalone, setIsStandalone] = useState(false);
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [installedNow, setInstalledNow] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const ua = navigator.userAgent || "";
    const isIOS =
      /iPad|iPhone|iPod/i.test(ua) ||
      (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    const isAndroid = /Android/i.test(ua);

    if (isIOS) setPlatform("ios");
    else if (isAndroid) setPlatform("android");
    else setPlatform("desktop");

    const checkStandalone = () => {
      const mediaMatch = window.matchMedia("(display-mode: standalone)").matches;
      const iosStandalone = Boolean((navigator as { standalone?: boolean }).standalone);
      setIsStandalone(mediaMatch || iosStandalone);
    };

    checkStandalone();

    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setInstalledNow(true);
      setDeferredPrompt(null);
      setIsStandalone(true);
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstall);
    window.addEventListener("appinstalled", handleAppInstalled);

    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstall);
      window.removeEventListener("appinstalled", handleAppInstalled);
    };
  }, []);

  const triggerInstall = async (): Promise<"accepted" | "dismissed" | "unavailable"> => {
    if (!deferredPrompt) return "unavailable";
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === "accepted") {
      setDeferredPrompt(null);
      setInstalledNow(true);
    }
    return outcome;
  };

  return {
    platform,
    isStandalone,
    canOneTapInstall: Boolean(deferredPrompt),
    installedNow,
    triggerInstall,
  };
}

interface InstallPromptCardProps {
  compact?: boolean;
}

export const InstallPromptCard: React.FC<InstallPromptCardProps> = ({ compact = false }) => {
  const { platform, isStandalone, canOneTapInstall, installedNow, triggerInstall } = usePwaInstall();
  const [activeTab, setActiveTab] = useState<"ios" | "android">(
    platform === "android" ? "android" : "ios"
  );

  useEffect(() => {
    if (platform === "android") setActiveTab("android");
    else if (platform === "ios") setActiveTab("ios");
  }, [platform]);

  if (isStandalone && compact) {
    return null;
  }

  return (
    <div className="rounded-3xl bg-butter-100/90 border border-borderMuted p-5 sm:p-7 shadow-butter">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-5">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-espresso-700">
            <Sparkles className="w-3.5 h-3.5 text-butter-600" />
            <span>Download App to Home Screen</span>
          </div>
          <h3 className="font-display text-xl sm:text-2xl font-semibold text-espresso-900 tracking-tight">
            {installedNow || isStandalone
              ? "Kat's Studio is installed on this device"
              : "Install on iPhone, iPad, or Android"}
          </h3>
        </div>

        {/* OS Switcher */}
        <div className="inline-flex p-1 rounded-2xl bg-canvas border border-borderMuted self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setActiveTab("ios")}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition-all min-h-[38px] ${
              activeTab === "ios"
                ? "bg-espresso-900 text-canvas shadow-sm"
                : "text-espresso-600 hover:text-espresso-900"
            }`}
          >
            <Tablet className="w-3.5 h-3.5" />
            <span>iPhone &amp; iPad</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("android")}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition-all min-h-[38px] ${
              activeTab === "android"
                ? "bg-espresso-900 text-canvas shadow-sm"
                : "text-espresso-600 hover:text-espresso-900"
            }`}
          >
            <Smartphone className="w-3.5 h-3.5" />
            <span>Android</span>
          </button>
        </div>
      </div>

      {activeTab === "android" ? (
        <div className="space-y-4">
          {canOneTapInstall ? (
            <div className="rounded-2xl bg-surface border border-borderMuted p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <p className="text-sm font-semibold text-espresso-900">
                  One-Tap Android App Ready
                </p>
                <p className="text-xs text-espresso-600 mt-1">
                  Adds Kat&apos;s Studio straight to your Android Home Screen and App Drawer with full-screen mode and offline support.
                </p>
              </div>
              <button
                type="button"
                onClick={triggerInstall}
                className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-butter-400 hover:bg-butter-300 text-espresso-900 font-semibold text-sm shadow-honey transition-all active:scale-[0.98] min-h-[44px] shrink-0"
              >
                <Download className="w-4 h-4" />
                <span>Install App Now</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div className="rounded-2xl bg-surface border border-borderMuted p-4 space-y-1.5">
                <p className="text-xs font-semibold text-butter-600">Open in Chrome</p>
                <p className="text-sm font-semibold text-espresso-900">Use Chrome or Edge</p>
                <p className="text-xs text-espresso-600 leading-relaxed">
                  Visit this studio link in Chrome, Edge, or Samsung Internet on your Android phone or tablet.
                </p>
              </div>
              <div className="rounded-2xl bg-surface border border-borderMuted p-4 space-y-1.5">
                <p className="text-xs font-semibold text-butter-600">Tap Menu</p>
                <p className="text-sm font-semibold text-espresso-900">Add to Home Screen</p>
                <p className="text-xs text-espresso-600 leading-relaxed">
                  Tap the browser menu icon at the top right and select &quot;Install app&quot; or &quot;Add to Home screen&quot;.
                </p>
              </div>
              <div className="rounded-2xl bg-surface border border-borderMuted p-4 space-y-1.5">
                <p className="text-xs font-semibold text-butter-600">Launch Anytime</p>
                <p className="text-sm font-semibold text-espresso-900">Full-Screen Workspace</p>
                <p className="text-xs text-espresso-600 leading-relaxed">
                  Opens from your App Drawer with zero browser bars and direct camera &amp; Share Sheet support.
                </p>
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div className="rounded-2xl bg-surface border border-borderMuted p-4 space-y-2">
            <div className="w-8 h-8 rounded-xl bg-butter-100 border border-borderMuted flex items-center justify-center text-espresso-900">
              <Share className="w-4 h-4" />
            </div>
            <p className="text-sm font-semibold text-espresso-900">1. Tap Share in Safari</p>
            <p className="text-xs text-espresso-600 leading-relaxed">
              Open this page in Safari on your iPhone or iPad, then tap the Share square-with-arrow button.
            </p>
          </div>
          <div className="rounded-2xl bg-surface border border-borderMuted p-4 space-y-2">
            <div className="w-8 h-8 rounded-xl bg-butter-100 border border-borderMuted flex items-center justify-center text-espresso-900">
              <PlusSquare className="w-4 h-4" />
            </div>
            <p className="text-sm font-semibold text-espresso-900">2. Add to Home Screen</p>
            <p className="text-xs text-espresso-600 leading-relaxed">
              Scroll down the Share sheet and tap &quot;Add to Home Screen&quot;, then confirm by tapping Add.
            </p>
          </div>
          <div className="rounded-2xl bg-surface border border-borderMuted p-4 space-y-2">
            <div className="w-8 h-8 rounded-xl bg-blush-100 border border-blush-200 flex items-center justify-center text-espresso-900">
              <CheckCircle2 className="w-4 h-4" />
            </div>
            <p className="text-sm font-semibold text-espresso-900">3. Open Like a Native App</p>
            <p className="text-xs text-espresso-600 leading-relaxed">
              Tap the pastel-yellow Kat&apos;s Studio icon on your Home Screen to launch straight into the editor.
            </p>
          </div>
        </div>
      )}
    </div>
  );
};

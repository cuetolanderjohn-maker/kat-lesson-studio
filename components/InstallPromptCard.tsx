"use client";

import React, { useEffect, useState } from "react";
import { Capacitor } from "@capacitor/core";
import {
  Download,
  Share,
  PlusSquare,
  Smartphone,
  Tablet,
  CheckCircle2,
  Sparkles,
  ExternalLink,
} from "lucide-react";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

export type DetectedPlatform = "ios" | "android" | "desktop";

export const ANDROID_APK_URL =
  "https://github.com/cuetolanderjohn-maker/kat-lesson-studio/releases/download/latest-mobile/kat-studio-android.apk";
export const IOS_IPA_URL =
  "https://github.com/cuetolanderjohn-maker/kat-lesson-studio/releases/download/latest-mobile/kat-studio-ios-unsigned.ipa";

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
      const nativeCap = Capacitor.isNativePlatform();
      const mediaMatch = window.matchMedia("(display-mode: standalone)").matches;
      const iosStandalone = Boolean((navigator as { standalone?: boolean }).standalone);
      setIsStandalone(nativeCap || mediaMatch || iosStandalone);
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
            <span>Download App or Package</span>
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
            <span>Android (.apk)</span>
          </button>
        </div>
      </div>

      {activeTab === "android" ? (
        <div className="space-y-4">
          <div className="rounded-2xl bg-surface border border-borderMuted p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <p className="text-sm font-semibold text-espresso-900">
                Download Android APK Installer
              </p>
              <p className="text-xs text-espresso-600 mt-1">
                Direct APK installer for Android phones and tablets, or use Chrome&apos;s one-tap Web App install.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <a
                href={ANDROID_APK_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-espresso-900 hover:bg-espresso-800 text-canvas font-semibold text-xs sm:text-sm transition-all active:scale-[0.98] min-h-[44px]"
              >
                <Download className="w-4 h-4 text-butter-300" />
                <span>Download .apk</span>
              </a>
              {canOneTapInstall && (
                <button
                  type="button"
                  onClick={triggerInstall}
                  className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-butter-400 hover:bg-butter-300 text-espresso-900 font-semibold text-xs sm:text-sm shadow-honey transition-all active:scale-[0.98] min-h-[44px]"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>One-Tap PWA Install</span>
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="rounded-2xl bg-surface border border-borderMuted p-4 space-y-1.5">
              <p className="text-xs font-semibold text-butter-600">Option A: Direct APK</p>
              <p className="text-sm font-semibold text-espresso-900">Tap Download .apk</p>
              <p className="text-xs text-espresso-600 leading-relaxed">
                Open the downloaded kat-studio-android.apk file and allow Chrome/Files to install it.
              </p>
            </div>
            <div className="rounded-2xl bg-surface border border-borderMuted p-4 space-y-1.5">
              <p className="text-xs font-semibold text-butter-600">Option B: Instant PWA</p>
              <p className="text-sm font-semibold text-espresso-900">Add to Home Screen</p>
              <p className="text-xs text-espresso-600 leading-relaxed">
                In Chrome or Edge, tap the menu icon and choose &quot;Install app&quot; for instant updates.
              </p>
            </div>
            <div className="rounded-2xl bg-surface border border-borderMuted p-4 space-y-1.5">
              <p className="text-xs font-semibold text-butter-600">Launch Anytime</p>
              <p className="text-sm font-semibold text-espresso-900">Full-Screen Workspace</p>
              <p className="text-xs text-espresso-600 leading-relaxed">
                Opens from your App Drawer with camera snap and native Android Share Sheet exports.
              </p>
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="rounded-2xl bg-surface border border-borderMuted p-4 space-y-2">
              <div className="w-8 h-8 rounded-xl bg-butter-100 border border-borderMuted flex items-center justify-center text-espresso-900">
                <Share className="w-4 h-4" />
              </div>
              <p className="text-sm font-semibold text-espresso-900">1. Tap Share in Safari</p>
              <p className="text-xs text-espresso-600 leading-relaxed">
                iOS does not support Android .apk files. Open this page in Safari, then tap the Share square-with-arrow button.
              </p>
            </div>
            <div className="rounded-2xl bg-surface border border-borderMuted p-4 space-y-2">
              <div className="w-8 h-8 rounded-xl bg-butter-100 border border-borderMuted flex items-center justify-center text-espresso-900">
                <PlusSquare className="w-4 h-4" />
              </div>
              <p className="text-sm font-semibold text-espresso-900">2. Add to Home Screen</p>
              <p className="text-xs text-espresso-600 leading-relaxed">
                Scroll down the Share sheet and tap &quot;Add to Home Screen&quot;, then tap Add. Never expires.
              </p>
            </div>
            <div className="rounded-2xl bg-surface border border-borderMuted p-4 space-y-2">
              <div className="w-8 h-8 rounded-xl bg-blush-100 border border-blush-200 flex items-center justify-center text-espresso-900">
                <CheckCircle2 className="w-4 h-4" />
              </div>
              <p className="text-sm font-semibold text-espresso-900">3. Optional iOS .ipa</p>
              <p className="text-xs text-espresso-600 leading-relaxed">
                Need an iOS package for AltStore/Sideloadly? Download the unsigned iOS .ipa below.
              </p>
              <a
                href={IOS_IPA_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-espresso-900 underline underline-offset-2 pt-1"
              >
                <span>Download iOS .ipa</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

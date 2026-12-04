"use client";

import React from "react";
import { Settings, History, Sparkles, Download } from "lucide-react";
import { withBasePath } from "@/lib/basePath";

interface HeaderProps {
  onOpenSettings: () => void;
  onOpenHistory: () => void;
  onOpenWelcome?: () => void;
  historyCount: number;
  isStandalone?: boolean;
  canOneTapInstall?: boolean;
  onTriggerInstall?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  onOpenSettings,
  onOpenHistory,
  onOpenWelcome,
  historyCount,
  isStandalone = false,
  canOneTapInstall = false,
  onTriggerInstall,
}) => {
  return (
    <header className="no-print sticky top-0 z-30 bg-butter-100/88 backdrop-blur-xl border-b border-borderMuted pt-safe">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-2.5 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onOpenWelcome}
          className="flex items-center gap-3 text-left group min-h-[44px]"
          title="About & Install Guide"
        >
          <img
            src={withBasePath("/icons/icon-192.png")}
            alt="Kat's Studio icon"
            className="w-10 h-10 rounded-xl border border-butter-300 shadow-xs group-hover:scale-105 transition-transform"
          />
          <div>
            <div className="flex items-center gap-2">
              <h1 className="font-display font-semibold text-base sm:text-lg text-espresso-900 leading-none tracking-tight">
                Kat&apos;s Studio
              </h1>
              <span className="hidden sm:inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-blush-100 text-espresso-900 border border-blush-200">
                <Sparkles className="w-2.5 h-2.5 text-butter-600" />
                <span>LCCP Edition</span>
              </span>
            </div>
            <p className="text-[11px] text-espresso-600 mt-1">
              Ms. Kathrynn Ross L. Acola • Kinder 2 &amp; Grade 1
            </p>
          </div>
        </button>

        <div className="flex items-center gap-2">
          {!isStandalone && canOneTapInstall && onTriggerInstall && (
            <button
              type="button"
              onClick={onTriggerInstall}
              className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-butter-400 hover:bg-butter-300 text-espresso-900 text-xs font-semibold shadow-xs transition-all min-h-[40px]"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Install App</span>
            </button>
          )}

          {!isStandalone && !canOneTapInstall && onOpenWelcome && (
            <button
              type="button"
              onClick={onOpenWelcome}
              className="hidden md:inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-canvas hover:bg-butter-200/70 border border-borderMuted text-espresso-800 text-xs font-medium transition-colors min-h-[40px]"
            >
              <Download className="w-3.5 h-3.5 text-butter-600" />
              <span>Install Guide</span>
            </button>
          )}

          <button
            type="button"
            onClick={onOpenHistory}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-surface hover:bg-butter-50 border border-borderMuted text-espresso-900 text-xs font-semibold transition-all min-h-[40px]"
            title="Saved Lesson Plans"
          >
            <History className="w-4 h-4 text-butter-600" />
            <span className="hidden sm:inline">History</span>
            {historyCount > 0 && (
              <span className="px-1.5 py-0.5 rounded-full bg-butter-200 text-espresso-900 text-[10px] font-bold">
                {historyCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-espresso-900 hover:bg-espresso-800 text-canvas text-xs font-semibold transition-all min-h-[40px]"
            title="Teacher Profile & Signatories"
          >
            <Settings className="w-4 h-4" />
            <span className="hidden sm:inline">Profile</span>
          </button>
        </div>
      </div>
    </header>
  );
};

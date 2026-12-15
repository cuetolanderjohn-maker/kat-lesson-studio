"use client";

import React, { useState, useEffect } from "react";
import { Check, ShieldCheck, User, School, KeyRound } from "lucide-react";
import type { TeacherProfile } from "@/lib/types";
import { getStudioAccessCode, setStudioAccessCode } from "@/lib/apiClient";
import { InstallPromptCard } from "./InstallPromptCard";
import { KatSealLogo } from "./KatSealLogo";

interface ProfileViewProps {
  profile: TeacherProfile;
  onSaveProfile: (profile: TeacherProfile) => void;
  isStandalone: boolean;
  onOpenWelcome?: () => void;
}

export const ProfileView: React.FC<ProfileViewProps> = ({
  profile,
  onSaveProfile,
  isStandalone,
  onOpenWelcome,
}) => {
  const [formData, setFormData] = useState<TeacherProfile>(profile);
  const [accessCode, setAccessCode] = useState<string>("");
  const [savedBanner, setSavedBanner] = useState(false);

  useEffect(() => {
    setFormData(profile);
    setAccessCode(getStudioAccessCode());
  }, [profile]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setStudioAccessCode(accessCode);
    onSaveProfile(formData);
    setSavedBanner(true);
    setTimeout(() => setSavedBanner(false), 1800);
  };

  return (
    <div className="max-w-2xl mx-auto space-y-5">
      {/* App Identity Banner */}
      <div className="rounded-[28px] bg-gradient-to-br from-butter-200/80 via-butter-100 to-blush-50 border border-butter-300/70 p-5 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <KatSealLogo size={64} className="shrink-0" />
          <div>
            <h2 className="font-display text-lg font-semibold text-espresso-900">
              {formData.teacherName}
            </h2>
            <p className="text-xs text-espresso-700">
              {formData.schoolName} &bull; {formData.schoolYear}
            </p>
          </div>
        </div>
        {!isStandalone && onOpenWelcome && (
          <button
            type="button"
            onClick={onOpenWelcome}
            className="px-3.5 py-2 rounded-full bg-surface border border-borderMuted text-xs font-semibold text-espresso-900 shrink-0"
          >
            App Info
          </button>
        )}
      </div>

      {/* Teacher & Signatories Form */}
      <form
        onSubmit={handleSubmit}
        className="rounded-[28px] bg-surface border border-borderMuted p-5 shadow-butter space-y-5"
      >
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-espresso-700">
          <User className="w-4 h-4 text-butter-600" />
          <span>Teacher &amp; Coordinators</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="text-xs font-semibold text-espresso-700 block mb-1">
              Teacher Name (English)
            </label>
            <input
              type="text"
              value={formData.teacherName}
              onChange={(e) =>
                setFormData({ ...formData, teacherName: e.target.value })
              }
              className="w-full text-sm px-3.5 py-2.5 rounded-2xl bg-canvas border border-borderMuted min-h-[44px]"
              required
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-espresso-700 block mb-1">
              Teacher Name (Filipino)
            </label>
            <input
              type="text"
              value={formData.teacherNameFilipino}
              onChange={(e) =>
                setFormData({ ...formData, teacherNameFilipino: e.target.value })
              }
              className="w-full text-sm px-3.5 py-2.5 rounded-2xl bg-canvas border border-borderMuted min-h-[44px]"
              required
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-espresso-700 block mb-1">
              Kinder 2 Coordinator
            </label>
            <input
              type="text"
              value={formData.coordinatorKinder}
              onChange={(e) =>
                setFormData({ ...formData, coordinatorKinder: e.target.value })
              }
              className="w-full text-sm px-3.5 py-2.5 rounded-2xl bg-canvas border border-borderMuted min-h-[44px]"
              required
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-espresso-700 block mb-1">
              Grade 1 Coordinator
            </label>
            <input
              type="text"
              value={formData.coordinatorGrade1}
              onChange={(e) =>
                setFormData({ ...formData, coordinatorGrade1: e.target.value })
              }
              className="w-full text-sm px-3.5 py-2.5 rounded-2xl bg-canvas border border-borderMuted min-h-[44px]"
              required
            />
          </div>
        </div>

        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-espresso-700 pt-2 border-t border-borderMuted">
          <School className="w-4 h-4 text-butter-600" />
          <span>School &amp; Sections</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="text-xs font-semibold text-espresso-700 block mb-1">
              School Name
            </label>
            <input
              type="text"
              value={formData.schoolName}
              onChange={(e) =>
                setFormData({ ...formData, schoolName: e.target.value })
              }
              className="w-full text-sm px-3.5 py-2.5 rounded-2xl bg-canvas border border-borderMuted min-h-[44px]"
              required
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-espresso-700 block mb-1">
              School Year
            </label>
            <input
              type="text"
              value={formData.schoolYear}
              onChange={(e) =>
                setFormData({ ...formData, schoolYear: e.target.value })
              }
              className="w-full text-sm px-3.5 py-2.5 rounded-2xl bg-canvas border border-borderMuted min-h-[44px]"
              required
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-espresso-700 block mb-1">
              Kinder Section
            </label>
            <input
              type="text"
              value={formData.sectionKinder}
              onChange={(e) =>
                setFormData({ ...formData, sectionKinder: e.target.value })
              }
              className="w-full text-sm px-3.5 py-2.5 rounded-2xl bg-canvas border border-borderMuted min-h-[44px]"
              required
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-espresso-700 block mb-1">
              Grade 1 Section
            </label>
            <input
              type="text"
              value={formData.sectionGrade1}
              onChange={(e) =>
                setFormData({ ...formData, sectionGrade1: e.target.value })
              }
              className="w-full text-sm px-3.5 py-2.5 rounded-2xl bg-canvas border border-borderMuted min-h-[44px]"
              required
            />
          </div>
        </div>

        <label className="flex items-center justify-between gap-3 p-3.5 rounded-2xl bg-butter-100/60 border border-borderMuted cursor-pointer">
          <div>
            <span className="text-xs font-semibold text-espresso-900 block">
              Force Offline OCR Only
            </span>
            <span className="text-[11px] text-espresso-600">
              Automatic mode uses Cloud AI Vision first and falls back offline automatically.
            </span>
          </div>
          <input
            type="checkbox"
            checked={Boolean(formData.forceOfflineOcr)}
            onChange={(e) =>
              setFormData({ ...formData, forceOfflineOcr: e.target.checked })
            }
            className="w-4 h-4 accent-espresso-900"
          />
        </label>

        <div className="space-y-2.5 pt-2 border-t border-borderMuted">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-espresso-700">
            <KeyRound className="w-4 h-4 text-butter-600" />
            <span>Studio Access Code (Optional)</span>
          </div>
          <input
            type="password"
            autoComplete="off"
            value={accessCode}
            onChange={(e) => setAccessCode(e.target.value)}
            placeholder="Only needed if your backend requires a Studio PIN"
            className="w-full text-sm px-3.5 py-2.5 rounded-2xl bg-canvas border border-borderMuted min-h-[44px]"
          />
          <p className="text-[11px] text-espresso-600">
            Stored only for this session (never saved to localStorage). All AI API keys stay hidden on the backend server.
          </p>
        </div>

        <div className="p-3.5 rounded-2xl bg-butter-50 border border-borderMuted flex items-center gap-2.5 text-xs text-espresso-800">
          <ShieldCheck className="w-4 h-4 text-butter-600 shrink-0" />
          <span>API keys are hidden server-side behind the secured backend proxy.</span>
        </div>

        <button
          type="submit"
          className="w-full py-3.5 rounded-2xl bg-espresso-900 hover:bg-espresso-800 text-canvas font-semibold text-sm flex items-center justify-center gap-2 min-h-[48px]"
        >
          {savedBanner ? (
            <>
              <Check className="w-4 h-4 text-butter-300" />
              <span>Profile Saved</span>
            </>
          ) : (
            <span>Save Profile</span>
          )}
        </button>
      </form>

      {!isStandalone && <InstallPromptCard />}
    </div>
  );
};

"use client";

import React, { useState, useEffect } from "react";
import { X, User, School, Check, UserCheck, ShieldCheck } from "lucide-react";
import type { TeacherProfile } from "@/lib/types";

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  profile: TeacherProfile;
  onSaveProfile: (profile: TeacherProfile) => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  onClose,
  profile,
  onSaveProfile,
}) => {
  const [formData, setFormData] = useState<TeacherProfile>(profile);
  const [showSavedFeedback, setShowSavedFeedback] = useState(false);

  useEffect(() => {
    setFormData(profile);
  }, [profile, isOpen]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveProfile(formData);
    setShowSavedFeedback(true);
    setTimeout(() => {
      setShowSavedFeedback(false);
      onClose();
    }, 650);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-espresso-900/40 backdrop-blur-xs">
      <div className="bg-canvas rounded-t-3xl sm:rounded-3xl border border-borderMuted shadow-2xl w-full max-w-xl max-h-[90vh] overflow-y-auto pb-safe">
        {/* Header */}
        <div className="sticky top-0 z-10 bg-butter-100/95 backdrop-blur-md flex items-center justify-between px-5 sm:px-6 py-4 border-b border-borderMuted">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-butter-400 text-espresso-900 flex items-center justify-center">
              <UserCheck className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-espresso-900">
                Teacher Profile &amp; Signatories
              </h3>
              <p className="text-xs text-espresso-600">
                Customize name, coordinators, and school year for official plans
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-espresso-600 hover:text-espresso-900 hover:bg-butter-200 transition-colors min-h-[40px] min-w-[40px] flex items-center justify-center"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-5">
          <div
            aria-hidden="true"
            className="p-4 rounded-2xl bg-butter-100 border border-borderMuted flex items-start gap-3 text-xs text-espresso-900"
          >
            <ShieldCheck className="w-4 h-4 text-butter-600 shrink-0 mt-0.5" />
            <div>
              <span className="font-semibold block">
                Built-In Multimodal Vision &amp; Illustration AI Ready
              </span>
              <span className="text-[11px] text-espresso-700 mt-0.5 block">
                The attached API scanner and 2D storybook image generator are pre-configured automatically with zero extra API key setup needed.
              </span>
            </div>
          </div>

          <div className="space-y-3.5">
            <h4 className="text-xs font-bold text-espresso-700 uppercase tracking-wider flex items-center gap-1.5">
              <User className="w-3.5 h-3.5 text-butter-600" />
              <span>Teacher Information (Kat)</span>
            </h4>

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
                  className="w-full text-sm sm:text-xs px-3.5 py-2.5 rounded-xl bg-surface border border-borderMuted focus:outline-none focus:border-butter-500 min-h-[44px]"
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
                    setFormData({
                      ...formData,
                      teacherNameFilipino: e.target.value,
                    })
                  }
                  className="w-full text-sm sm:text-xs px-3.5 py-2.5 rounded-xl bg-surface border border-borderMuted focus:outline-none focus:border-butter-500 min-h-[44px]"
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-espresso-700 block mb-1">
                  Kinder 2 Coordinator
                </label>
                <input
                  type="text"
                  value={formData.coordinatorKinder}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      coordinatorKinder: e.target.value,
                    })
                  }
                  className="w-full text-sm sm:text-xs px-3.5 py-2.5 rounded-xl bg-surface border border-borderMuted focus:outline-none focus:border-butter-500 min-h-[44px]"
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
                    setFormData({
                      ...formData,
                      coordinatorGrade1: e.target.value,
                    })
                  }
                  className="w-full text-sm sm:text-xs px-3.5 py-2.5 rounded-xl bg-surface border border-borderMuted focus:outline-none focus:border-butter-500 min-h-[44px]"
                  required
                />
              </div>
            </div>
          </div>

          <div className="space-y-3.5 pt-2">
            <h4 className="text-xs font-bold text-espresso-700 uppercase tracking-wider flex items-center gap-1.5">
              <School className="w-3.5 h-3.5 text-butter-600" />
              <span>School Information</span>
            </h4>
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
                  className="w-full text-sm sm:text-xs px-3.5 py-2.5 rounded-xl bg-surface border border-borderMuted focus:outline-none focus:border-butter-500 min-h-[44px]"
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
                  className="w-full text-sm sm:text-xs px-3.5 py-2.5 rounded-xl bg-surface border border-borderMuted focus:outline-none focus:border-butter-500 min-h-[44px]"
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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
                  className="w-full text-sm sm:text-xs px-3.5 py-2.5 rounded-xl bg-surface border border-borderMuted focus:outline-none focus:border-butter-500 min-h-[44px]"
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
                  className="w-full text-sm sm:text-xs px-3.5 py-2.5 rounded-xl bg-surface border border-borderMuted focus:outline-none focus:border-butter-500 min-h-[44px]"
                  required
                />
              </div>
            </div>

            <label className="flex items-center justify-between gap-3 p-3.5 rounded-2xl bg-butter-50 border border-borderMuted cursor-pointer">
              <div>
                <span className="text-xs font-semibold text-espresso-900 block">
                  Force Offline OCR Only (Advanced)
                </span>
                <span className="text-[11px] text-espresso-600">
                  Leave off for automatic Cloud Vision + offline OCR fallback.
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
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-borderMuted">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl text-xs font-semibold text-espresso-700 hover:bg-butter-100 transition-colors min-h-[44px]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2.5 rounded-xl text-xs font-semibold bg-espresso-900 text-canvas hover:bg-espresso-800 transition-colors flex items-center gap-1.5 shadow-sm min-h-[44px]"
            >
              {showSavedFeedback ? (
                <>
                  <Check className="w-4 h-4 text-butter-300" />
                  <span>Saved</span>
                </>
              ) : (
                <span>Save Profile</span>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

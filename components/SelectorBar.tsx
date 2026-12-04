"use client";

import React, { useState } from "react";
import type { GradeLevel, Subject } from "@/lib/types";
import { Calendar, Layers, Library, SlidersHorizontal, X } from "lucide-react";

interface SelectorBarProps {
  gradeLevel: GradeLevel;
  subject: Subject;
  weekNumber: string;
  term: string;
  dateCoverage: string;
  bookReference: string;
  forceOfflineOcr?: boolean;
  onChangeGrade: (grade: GradeLevel) => void;
  onChangeSubject: (subject: Subject) => void;
  onChangeWeekNumber: (week: string) => void;
  onChangeTerm: (term: string) => void;
  onChangeDateCoverage: (date: string) => void;
  onChangeBookReference: (book: string) => void;
  onToggleForceOffline?: (force: boolean) => void;
}

const DEFAULT_BOOK_HINTS: Record<string, string> = {
  "grade1-filipino": "Gr.1 Dawani",
  "kinder2-filipino": "Masayang Mag-aaral ng Filipino",
  "kinder2-language": "Early Beginnings: Language Kinder worktext",
  "kinder2-science": "Early Beginnings: Science Kinder worktext",
  "kinder2-math": "Early Beginnings: Mathematics Kinder worktext",
  "kinder2-rve": "Seed of Faith Christian Life and Character Education Series",
};

const SUBJECTS: { id: Subject; label: string; dot: string }[] = [
  { id: "filipino", label: "Filipino", dot: "#F4C44E" },
  { id: "language", label: "Language", dot: "#F29CA3" },
  { id: "science", label: "Science", dot: "#87C38F" },
  { id: "math", label: "Math", dot: "#8CB9E8" },
  { id: "rve", label: "RVE", dot: "#C7A6E8" },
];

export const SelectorBar: React.FC<SelectorBarProps> = ({
  gradeLevel,
  subject,
  weekNumber,
  term,
  dateCoverage,
  bookReference,
  forceOfflineOcr = false,
  onChangeGrade,
  onChangeSubject,
  onChangeWeekNumber,
  onChangeTerm,
  onChangeDateCoverage,
  onChangeBookReference,
  onToggleForceOffline,
}) => {
  const [showDetailsSheet, setShowDetailsSheet] = useState(false);

  const defaultBookHint =
    DEFAULT_BOOK_HINTS[`${gradeLevel}-${subject}`] ||
    "e.g. Gr.1 Dawani / Early Beginnings Kinder worktext";

  return (
    <div className="space-y-3">
      {/* Compact Grade Switcher + Details Pill */}
      <div className="flex items-center justify-between gap-2">
        <div className="inline-flex p-1 rounded-full bg-butter-100 border border-borderMuted">
          <button
            type="button"
            onClick={() => onChangeGrade("kinder2")}
            className={`px-4 py-2 rounded-full text-xs font-semibold transition-all min-h-[36px] ${
              gradeLevel === "kinder2"
                ? "bg-espresso-900 text-canvas shadow-xs"
                : "text-espresso-700"
            }`}
          >
            Kinder 2
          </button>
          <button
            type="button"
            onClick={() => onChangeGrade("grade1")}
            className={`px-4 py-2 rounded-full text-xs font-semibold transition-all min-h-[36px] ${
              gradeLevel === "grade1"
                ? "bg-espresso-900 text-canvas shadow-xs"
                : "text-espresso-700"
            }`}
          >
            Grade 1
          </button>
        </div>

        <button
          type="button"
          onClick={() => setShowDetailsSheet(true)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-surface border border-borderMuted text-xs font-semibold text-espresso-800 hover:bg-butter-50 min-h-[36px]"
        >
          <SlidersHorizontal className="w-3.5 h-3.5 text-butter-600" />
          <span>{weekNumber || "Week 1"}</span>
        </button>
      </div>

      {/* Tactile Horizontal Subject Strip */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {SUBJECTS.map((item) => {
          const active = subject === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onChangeSubject(item.id)}
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs font-semibold transition-all shrink-0 min-h-[44px] border ${
                active
                  ? "bg-butter-400 border-butter-500 text-espresso-900 shadow-xs"
                  : "bg-surface border-borderMuted text-espresso-700 hover:bg-butter-50"
              }`}
            >
              <span
                className="w-2.5 h-2.5 rounded-full shrink-0"
                style={{ backgroundColor: item.dot }}
              />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* Native-Style Bottom Sheet for Week / Date / Book */}
      {showDetailsSheet && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-espresso-900/40 backdrop-blur-xs sm:p-4"
          onClick={() => setShowDetailsSheet(false)}
        >
          <div
            className="w-full max-w-md bg-canvas rounded-t-3xl sm:rounded-3xl border border-borderMuted p-5 space-y-4 shadow-2xl pb-safe"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-semibold text-espresso-900">
                Lesson Schedule &amp; Book
              </h3>
              <button
                type="button"
                onClick={() => setShowDetailsSheet(false)}
                className="p-2 rounded-xl text-espresso-600 hover:bg-butter-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="flex items-center gap-1 text-[11px] font-semibold text-espresso-700 mb-1">
                  <Layers className="w-3.5 h-3.5 text-butter-600" />
                  <span>Term</span>
                </label>
                <select
                  value={term}
                  onChange={(e) => onChangeTerm(e.target.value)}
                  className="w-full text-sm px-3 py-2.5 rounded-2xl bg-surface border border-borderMuted min-h-[44px]"
                >
                  <option value="1st Term">1st Term</option>
                  <option value="2nd Term">2nd Term</option>
                  <option value="3rd Term">3rd Term</option>
                </select>
              </div>
              <div>
                <label className="flex items-center gap-1 text-[11px] font-semibold text-espresso-700 mb-1">
                  <Calendar className="w-3.5 h-3.5 text-butter-600" />
                  <span>Week</span>
                </label>
                <input
                  type="text"
                  value={weekNumber}
                  onChange={(e) => onChangeWeekNumber(e.target.value)}
                  placeholder="Week 1"
                  className="w-full text-sm px-3 py-2.5 rounded-2xl bg-surface border border-borderMuted min-h-[44px]"
                />
              </div>
            </div>

            <div>
              <label className="flex items-center gap-1 text-[11px] font-semibold text-espresso-700 mb-1">
                <Calendar className="w-3.5 h-3.5 text-butter-600" />
                <span>Date Coverage</span>
              </label>
              <input
                type="text"
                value={dateCoverage}
                onChange={(e) => onChangeDateCoverage(e.target.value)}
                placeholder="e.g. October 26-30, 2026"
                className="w-full text-sm px-3 py-2.5 rounded-2xl bg-surface border border-borderMuted min-h-[44px]"
              />
            </div>

            <div>
              <label className="flex items-center gap-1 text-[11px] font-semibold text-espresso-700 mb-1">
                <Library className="w-3.5 h-3.5 text-butter-600" />
                <span>Textbook Reference</span>
              </label>
              <input
                type="text"
                value={bookReference}
                onChange={(e) => onChangeBookReference(e.target.value)}
                placeholder={defaultBookHint}
                className="w-full text-sm px-3 py-2.5 rounded-2xl bg-surface border border-borderMuted min-h-[44px]"
              />
            </div>

            {onToggleForceOffline && (
              <label className="flex items-center justify-between gap-3 p-3.5 rounded-2xl bg-butter-100/70 border border-borderMuted cursor-pointer">
                <div>
                  <span className="text-xs font-semibold text-espresso-900 block">
                    Force Offline OCR Only
                  </span>
                  <span className="text-[11px] text-espresso-600">
                    Leave off for automatic cloud + offline fallback.
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={forceOfflineOcr}
                  onChange={(e) => onToggleForceOffline(e.target.checked)}
                  className="w-4 h-4 accent-espresso-900"
                />
              </label>
            )}

            <button
              type="button"
              onClick={() => setShowDetailsSheet(false)}
              className="w-full py-3.5 rounded-2xl bg-espresso-900 text-canvas font-semibold text-sm min-h-[48px]"
            >
              Done
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

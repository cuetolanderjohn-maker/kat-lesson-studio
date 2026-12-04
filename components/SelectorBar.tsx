"use client";

import React from "react";
import type { GradeLevel, Subject } from "@/lib/types";
import { GraduationCap, BookOpen, Calendar, Layers, Library } from "lucide-react";

interface SelectorBarProps {
  gradeLevel: GradeLevel;
  subject: Subject;
  weekNumber: string;
  term: string;
  dateCoverage: string;
  bookReference: string;
  onChangeGrade: (grade: GradeLevel) => void;
  onChangeSubject: (subject: Subject) => void;
  onChangeWeekNumber: (week: string) => void;
  onChangeTerm: (term: string) => void;
  onChangeDateCoverage: (date: string) => void;
  onChangeBookReference: (book: string) => void;
}

const DEFAULT_BOOK_HINTS: Record<string, string> = {
  "grade1-filipino": "Gr.1 Dawani",
  "kinder2-filipino": "Masayang Mag-aaral ng Filipino",
  "kinder2-language": "Early Beginnings: Language Kinder worktext",
  "kinder2-science": "Early Beginnings: Science Kinder worktext",
  "kinder2-math": "Early Beginnings: Mathematics Kinder worktext",
  "kinder2-rve": "Seed of Faith Christian Life and Character Education Series",
};

export const SelectorBar: React.FC<SelectorBarProps> = ({
  gradeLevel,
  subject,
  weekNumber,
  term,
  dateCoverage,
  bookReference,
  onChangeGrade,
  onChangeSubject,
  onChangeWeekNumber,
  onChangeTerm,
  onChangeDateCoverage,
  onChangeBookReference,
}) => {
  const defaultBookHint =
    DEFAULT_BOOK_HINTS[`${gradeLevel}-${subject}`] ||
    "e.g. Gr.1 Dawani / Early Beginnings Kinder worktext";

  return (
    <div className="bg-surface rounded-3xl border border-borderMuted p-4 sm:p-5 shadow-butter space-y-4">
      {/* Grade Level */}
      <div>
        <label className="flex items-center gap-1.5 text-xs font-semibold text-espresso-800 mb-2">
          <GraduationCap className="w-4 h-4 text-butter-600 shrink-0" />
          <span>Grade Level</span>
        </label>
        <div className="grid grid-cols-2 gap-2 p-1.5 bg-butter-100/70 rounded-2xl border border-borderMuted">
          <button
            type="button"
            onClick={() => onChangeGrade("kinder2")}
            className={`py-2.5 px-3 rounded-xl text-xs sm:text-sm font-semibold transition-all cursor-pointer text-center min-h-[44px] ${
              gradeLevel === "kinder2"
                ? "bg-butter-400 text-espresso-900 shadow-xs"
                : "text-espresso-600 hover:text-espresso-900 hover:bg-surface/70"
            }`}
          >
            Kinder 2
          </button>
          <button
            type="button"
            onClick={() => onChangeGrade("grade1")}
            className={`py-2.5 px-3 rounded-xl text-xs sm:text-sm font-semibold transition-all cursor-pointer text-center leading-tight min-h-[44px] ${
              gradeLevel === "grade1"
                ? "bg-butter-400 text-espresso-900 shadow-xs"
                : "text-espresso-600 hover:text-espresso-900 hover:bg-surface/70"
            }`}
          >
            Grade 1 (OLOPH &amp; OLOG)
          </button>
        </div>
      </div>

      {/* Subject */}
      <div>
        <label className="flex items-center gap-1.5 text-xs font-semibold text-espresso-800 mb-2">
          <BookOpen className="w-4 h-4 text-butter-600 shrink-0" />
          <span>Subject</span>
        </label>
        <div className="grid grid-cols-3 sm:grid-cols-5 md:grid-cols-3 gap-1.5 p-1.5 bg-butter-100/70 rounded-2xl border border-borderMuted">
          {(
            [
              { id: "filipino", label: "Filipino" },
              { id: "language", label: "Language" },
              { id: "science", label: "Science" },
              { id: "math", label: "Math" },
              { id: "rve", label: "RVE" },
            ] as { id: Subject; label: string }[]
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onChangeSubject(item.id)}
              className={`py-2.5 px-2 rounded-xl text-xs font-semibold transition-all cursor-pointer text-center whitespace-nowrap min-h-[44px] ${
                subject === item.id
                  ? "bg-espresso-900 text-canvas shadow-xs"
                  : "text-espresso-700 hover:text-espresso-900 hover:bg-surface/80"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* Metadata */}
      <div className="space-y-3 pt-3 border-t border-borderMuted">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="flex items-center gap-1 text-[11px] font-semibold text-espresso-700 mb-1">
              <Layers className="w-3.5 h-3.5 text-butter-600 shrink-0" />
              <span>Term</span>
            </label>
            <select
              value={term}
              onChange={(e) => onChangeTerm(e.target.value)}
              className="w-full text-sm sm:text-xs font-medium px-3 py-2.5 rounded-xl bg-canvas border border-borderMuted focus:outline-none focus:border-butter-500 text-espresso-900 min-h-[44px]"
            >
              <option value="1st Term">1st Term</option>
              <option value="2nd Term">2nd Term</option>
              <option value="3rd Term">3rd Term</option>
            </select>
          </div>

          <div>
            <label className="flex items-center gap-1 text-[11px] font-semibold text-espresso-700 mb-1">
              <Calendar className="w-3.5 h-3.5 text-butter-600 shrink-0" />
              <span>Week</span>
            </label>
            <input
              type="text"
              value={weekNumber}
              onChange={(e) => onChangeWeekNumber(e.target.value)}
              placeholder="e.g. Week 14"
              className="w-full text-sm sm:text-xs font-medium px-3 py-2.5 rounded-xl bg-canvas border border-borderMuted focus:outline-none focus:border-butter-500 text-espresso-900 min-h-[44px]"
            />
          </div>
        </div>

        <div>
          <label className="flex items-center gap-1 text-[11px] font-semibold text-espresso-700 mb-1">
            <Calendar className="w-3.5 h-3.5 text-butter-600 shrink-0" />
            <span>Date Coverage</span>
          </label>
          <input
            type="text"
            value={dateCoverage}
            onChange={(e) => onChangeDateCoverage(e.target.value)}
            placeholder="e.g. October 26-30, 2026"
            className="w-full text-sm sm:text-xs font-medium px-3 py-2.5 rounded-xl bg-canvas border border-borderMuted focus:outline-none focus:border-butter-500 text-espresso-900 min-h-[44px]"
          />
        </div>

        <div>
          <label className="flex items-center gap-1 text-[11px] font-semibold text-espresso-700 mb-1">
            <Library className="w-3.5 h-3.5 text-butter-600 shrink-0" />
            <span>Textbook / Worktext Reference</span>
          </label>
          <input
            type="text"
            value={bookReference}
            onChange={(e) => onChangeBookReference(e.target.value)}
            placeholder={defaultBookHint}
            className="w-full text-sm sm:text-xs font-medium px-3 py-2.5 rounded-xl bg-canvas border border-borderMuted focus:outline-none focus:border-butter-500 text-espresso-900 min-h-[44px]"
          />
        </div>
      </div>
    </div>
  );
};

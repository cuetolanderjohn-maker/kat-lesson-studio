"use client";

import React, { useState } from "react";
import {
  Brain,
  CheckCircle2,
  HelpCircle,
  ListOrdered,
  Tag,
  ChevronDown,
  ChevronUp,
  Sparkles,
  FileText,
  Edit3,
} from "lucide-react";
import type { LearnedTextbookContent } from "@/lib/nlpAnalyzer";

interface LearnedInsightsCardProps {
  learned: LearnedTextbookContent;
  onUpdateLearned: (updated: LearnedTextbookContent) => void;
  onGeneratePlan: () => void;
  isGenerating?: boolean;
}

export const LearnedInsightsCard: React.FC<LearnedInsightsCardProps> = ({
  learned,
  onUpdateLearned,
  onGeneratePlan,
  isGenerating = false,
}) => {
  const [showRawText, setShowRawText] = useState(false);
  const [newVocab, setNewVocab] = useState("");

  const handleTopicChange = (newTopic: string) => {
    onUpdateLearned({
      ...learned,
      topic: newTopic,
    });
  };

  const handleAddVocab = () => {
    if (!newVocab.trim()) return;
    const word = newVocab.trim();
    if (!learned.vocabulary.includes(word)) {
      onUpdateLearned({
        ...learned,
        vocabulary: [...learned.vocabulary, word],
      });
    }
    setNewVocab("");
  };

  const handleRemoveVocab = (idx: number) => {
    const next = [...learned.vocabulary];
    next.splice(idx, 1);
    onUpdateLearned({
      ...learned,
      vocabulary: next,
    });
  };

  return (
    <div className="bg-butter-100/75 rounded-3xl border-2 border-butter-300 p-4 sm:p-5 shadow-butter space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-borderMuted pb-3 gap-2">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-2xl bg-butter-400 text-espresso-900 flex items-center justify-center shrink-0">
            <Brain className="w-4 h-4" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-xs font-bold text-espresso-900 uppercase tracking-wider">
                Extracted Textbook Content
              </h3>
              <span className="text-[10px] font-semibold text-espresso-900 bg-surface px-2.5 py-0.5 rounded-full border border-borderMuted">
                {learned.confidenceScore}% Analyzed
              </span>
            </div>
            <p className="text-[11px] text-espresso-600 mt-0.5">
              Review and adjust before building the formatted plan.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1 text-espresso-900 text-xs font-semibold shrink-0">
          <CheckCircle2 className="w-4 h-4 text-butter-600" />
          <span className="hidden sm:inline">Ready</span>
        </div>
      </div>

      {/* Topic */}
      <div className="space-y-1.5">
        <label className="text-xs font-semibold text-espresso-800 flex items-center gap-1.5">
          <Edit3 className="w-3.5 h-3.5 text-butter-600" />
          <span>Lesson Title / Paksa</span>
        </label>
        <div className="relative">
          <input
            type="text"
            value={learned.topic}
            onChange={(e) => handleTopicChange(e.target.value)}
            className="w-full text-sm sm:text-xs font-medium px-3.5 py-2.5 rounded-xl bg-surface border border-borderMuted focus:outline-none focus:border-butter-500 text-espresso-900 min-h-[44px]"
            placeholder="e.g. Aralin 5: Ang Ating Pamilya"
          />
          {learned.pageNumber && (
            <span className="absolute right-3 top-2.5 text-[10px] bg-butter-200 text-espresso-900 px-2 py-0.5 rounded-md font-semibold">
              {learned.pageNumber}
            </span>
          )}
        </div>
      </div>

      {/* Vocabulary */}
      <div className="space-y-1.5">
        <label className="text-xs font-semibold text-espresso-800 flex items-center gap-1.5">
          <Tag className="w-3.5 h-3.5 text-butter-600" />
          <span>Vocabulary &amp; Key Words</span>
        </label>
        <div className="flex flex-wrap gap-1.5 items-center">
          {learned.vocabulary.map((vocab, idx) => (
            <span
              key={idx}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold bg-surface text-espresso-900 border border-borderMuted"
            >
              <span>{vocab}</span>
              <button
                type="button"
                onClick={() => handleRemoveVocab(idx)}
                className="text-espresso-400 hover:text-blush-600 font-bold"
              >
                ×
              </button>
            </span>
          ))}
          <div className="flex items-center gap-1.5">
            <input
              type="text"
              value={newVocab}
              onChange={(e) => setNewVocab(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleAddVocab()}
              placeholder="+ Add word"
              className="text-xs px-3 py-2 rounded-full bg-surface border border-borderMuted focus:outline-none focus:border-butter-500 w-28 min-h-[36px]"
            />
          </div>
        </div>
      </div>

      {/* Questions */}
      {learned.guideQuestions.length > 0 && (
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-espresso-800 flex items-center gap-1.5">
            <HelpCircle className="w-3.5 h-3.5 text-butter-600" />
            <span>Detected Guide Questions ({learned.guideQuestions.length})</span>
          </label>
          <ul className="bg-surface rounded-2xl p-3 border border-borderMuted space-y-1.5 text-xs text-espresso-800">
            {learned.guideQuestions.map((q, idx) => (
              <li key={idx} className="flex items-start gap-2">
                <span className="font-bold text-butter-600 shrink-0">{idx + 1}.</span>
                <span>{q}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Exercises */}
      {learned.exerciseItems.length > 0 && (
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-espresso-800 flex items-center gap-1.5">
            <ListOrdered className="w-3.5 h-3.5 text-butter-600" />
            <span>Exercises &amp; Drills ({learned.exerciseItems.length})</span>
          </label>
          <ul className="bg-surface rounded-2xl p-3 border border-borderMuted space-y-1.5 text-xs text-espresso-800">
            {learned.exerciseItems.map((c, idx) => (
              <li key={idx} className="flex items-start gap-2">
                <span className="text-butter-600 font-bold">•</span>
                <span>{c}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Raw text toggle */}
      <div>
        <button
          type="button"
          onClick={() => setShowRawText(!showRawText)}
          className="flex items-center gap-1.5 text-xs font-semibold text-espresso-700 hover:text-espresso-900 min-h-[36px]"
        >
          <FileText className="w-3.5 h-3.5" />
          <span>{showRawText ? "Hide" : "View"} Raw OCR Text</span>
          {showRawText ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
        </button>
        {showRawText && (
          <textarea
            value={learned.rawText}
            onChange={(e) => onUpdateLearned({ ...learned, rawText: e.target.value })}
            rows={4}
            className="mt-2 w-full text-xs p-3 rounded-2xl bg-surface border border-borderMuted focus:outline-none focus:border-butter-500 font-mono text-espresso-800"
          />
        )}
      </div>

      {/* Assemble button */}
      <button
        type="button"
        onClick={onGeneratePlan}
        disabled={isGenerating}
        className="w-full py-3.5 px-4 rounded-2xl bg-espresso-900 hover:bg-espresso-800 text-canvas font-semibold text-sm shadow-sm flex items-center justify-center gap-2 transition-all active:scale-[0.98] min-h-[48px]"
      >
        <Sparkles className="w-4 h-4 text-butter-300" />
        <span>Assemble Official Lesson Plan</span>
      </button>
    </div>
  );
};

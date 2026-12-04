"use client";

import React from "react";
import { X, Trash2, ArrowRight, FileText, Calendar } from "lucide-react";
import type { LessonPlan } from "@/lib/types";

export interface HistoryItem {
  id: string;
  timestamp: number;
  plan: LessonPlan;
  subject: string;
  grade: string;
  topic: string;
}

interface HistoryListContentProps {
  items: HistoryItem[];
  onSelectPlan: (plan: LessonPlan) => void;
  onDeleteItem: (id: string) => void;
  onClearAll: () => void;
  onClose?: () => void;
}

export const HistoryListContent: React.FC<HistoryListContentProps> = ({
  items,
  onSelectPlan,
  onDeleteItem,
  onClearAll,
  onClose,
}) => {
  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center justify-between px-5 py-4 border-b border-borderMuted bg-butter-100/70">
        <div className="flex items-center gap-2">
          <FileText className="w-4 h-4 text-butter-600" />
          <h3 className="text-sm font-semibold text-espresso-900">
            Saved Lesson Plans
          </h3>
          <span className="text-[11px] bg-surface text-espresso-900 font-semibold px-2.5 py-0.5 rounded-full border border-borderMuted">
            {items.length}
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          {items.length > 0 && (
            <button
              type="button"
              onClick={onClearAll}
              className="text-xs font-semibold text-blush-600 hover:bg-blush-100 px-3 py-1.5 rounded-xl transition-colors min-h-[36px]"
            >
              Clear all
            </button>
          )}
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl text-espresso-600 hover:text-espresso-900 hover:bg-butter-200 transition-colors min-h-[40px] min-w-[40px] flex items-center justify-center"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
        {items.length === 0 ? (
          <div className="h-full min-h-[260px] flex flex-col items-center justify-center text-center p-6 text-espresso-600">
            <FileText className="w-10 h-10 mb-2 stroke-1 text-butter-500" />
            <p className="text-sm font-semibold text-espresso-900">
              No saved lesson plans yet
            </p>
            <p className="text-xs text-espresso-600 mt-1 max-w-xs">
              Generated lesson plans are saved automatically right on this device for quick offline access.
            </p>
          </div>
        ) : (
          items.map((item) => (
            <div
              key={item.id}
              className="group p-4 rounded-2xl border border-borderMuted hover:border-butter-400 bg-surface hover:bg-butter-50 transition-all flex items-start justify-between gap-3 cursor-pointer shadow-xs"
              onClick={() => {
                onSelectPlan(item.plan);
                if (onClose) onClose();
              }}
            >
              <div className="flex-1 min-w-0">
                <div className="flex flex-wrap items-center gap-1.5 mb-1.5">
                  <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-butter-200 text-espresso-900 uppercase">
                    {item.grade}
                  </span>
                  <span className="text-xs text-espresso-700 font-semibold">
                    {item.subject}
                  </span>
                </div>
                <h4 className="text-sm font-semibold text-espresso-900 truncate">
                  {item.topic || "Untitled Lesson"}
                </h4>
                <div className="flex items-center gap-1 text-[11px] text-espresso-600 mt-1">
                  <Calendar className="w-3 h-3 text-butter-600" />
                  <span>{new Date(item.timestamp).toLocaleDateString()}</span>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0 pt-1">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onDeleteItem(item.id);
                  }}
                  className="p-2 rounded-xl text-espresso-400 hover:text-blush-600 hover:bg-blush-100 transition-colors min-h-[38px] min-w-[38px] flex items-center justify-center"
                  title="Delete plan"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
                <ArrowRight className="w-4 h-4 text-espresso-800" />
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

interface HistoryDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  items: HistoryItem[];
  onSelectPlan: (plan: LessonPlan) => void;
  onDeleteItem: (id: string) => void;
  onClearAll: () => void;
}

export const HistoryDrawer: React.FC<HistoryDrawerProps> = ({
  isOpen,
  onClose,
  items,
  onSelectPlan,
  onDeleteItem,
  onClearAll,
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-espresso-900/35 backdrop-blur-xs">
      <div className="w-full max-w-md bg-canvas h-full shadow-2xl border-l border-borderMuted pt-safe pb-safe">
        <HistoryListContent
          items={items}
          onSelectPlan={onSelectPlan}
          onDeleteItem={onDeleteItem}
          onClearAll={onClearAll}
          onClose={onClose}
        />
      </div>
    </div>
  );
};

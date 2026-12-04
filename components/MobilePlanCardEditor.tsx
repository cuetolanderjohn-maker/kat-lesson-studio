"use client";

import React, { useState } from "react";
import type { LessonPlan, MatatagLessonPlan, LccpLearningPlan } from "@/lib/types";
import { ChevronDown, ChevronUp, Plus, Trash2 } from "lucide-react";

interface MobilePlanCardEditorProps {
  plan: LessonPlan;
  onUpdatePlan: (updated: LessonPlan) => void;
}

interface SectionCardProps {
  title: string;
  subtitle?: string;
  defaultOpen?: boolean;
  children: React.ReactNode;
}

const SectionCard: React.FC<SectionCardProps> = ({
  title,
  subtitle,
  defaultOpen = false,
  children,
}) => {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="rounded-3xl bg-surface border border-borderMuted shadow-xs overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="w-full px-4 py-3.5 bg-butter-100/60 flex items-center justify-between gap-3 text-left min-h-[52px]"
      >
        <div>
          <h4 className="text-sm font-semibold text-espresso-900">{title}</h4>
          {subtitle && (
            <p className="text-[11px] text-espresso-600 mt-0.5">{subtitle}</p>
          )}
        </div>
        {open ? (
          <ChevronUp className="w-4 h-4 text-espresso-700 shrink-0" />
        ) : (
          <ChevronDown className="w-4 h-4 text-espresso-700 shrink-0" />
        )}
      </button>
      {open && <div className="p-4 space-y-3">{children}</div>}
    </div>
  );
};

export const MobilePlanCardEditor: React.FC<MobilePlanCardEditorProps> = ({
  plan,
  onUpdatePlan,
}) => {
  if (plan.templateType === "matatag") {
    const m: MatatagLessonPlan = plan;
    const updateM = (patch: Partial<MatatagLessonPlan>) =>
      onUpdatePlan({ ...m, ...patch });

    return (
      <div className="space-y-3">
        <SectionCard
          title="Header & Subject Matter"
          subtitle={`${m.subject} • ${m.gradeSection}`}
          defaultOpen
        >
          <div className="grid grid-cols-1 gap-2.5">
            <label className="text-xs font-semibold text-espresso-700">
              Paksa (Topic)
              <input
                type="text"
                value={m.subjectMatter.paksa}
                onChange={(e) =>
                  updateM({
                    subjectMatter: { ...m.subjectMatter, paksa: e.target.value },
                  })
                }
                className="mt-1 w-full text-sm px-3 py-2.5 rounded-xl bg-canvas border border-borderMuted focus:outline-none focus:border-butter-500 min-h-[44px]"
              />
            </label>
            <label className="text-xs font-semibold text-espresso-700">
              Date Coverage &amp; Term/Week
              <div className="grid grid-cols-2 gap-2 mt-1">
                <input
                  type="text"
                  value={m.dateCoverage}
                  onChange={(e) => updateM({ dateCoverage: e.target.value })}
                  className="w-full text-xs px-3 py-2.5 rounded-xl bg-canvas border border-borderMuted focus:outline-none focus:border-butter-500 min-h-[44px]"
                />
                <input
                  type="text"
                  value={m.termWeek}
                  onChange={(e) => updateM({ termWeek: e.target.value })}
                  className="w-full text-xs px-3 py-2.5 rounded-xl bg-canvas border border-borderMuted focus:outline-none focus:border-butter-500 min-h-[44px]"
                />
              </div>
            </label>
            <label className="text-xs font-semibold text-espresso-700">
              Sanggunian (References)
              <input
                type="text"
                value={m.subjectMatter.sanggunian}
                onChange={(e) =>
                  updateM({
                    subjectMatter: { ...m.subjectMatter, sanggunian: e.target.value },
                  })
                }
                className="mt-1 w-full text-xs px-3 py-2.5 rounded-xl bg-canvas border border-borderMuted focus:outline-none focus:border-butter-500 min-h-[44px]"
              />
            </label>
          </div>
        </SectionCard>

        <SectionCard
          title="Objectives (Layunin)"
          subtitle={`${m.objectives.length} items`}
          defaultOpen
        >
          {m.objectives.map((obj, idx) => (
            <div key={idx} className="flex items-start gap-2">
              <textarea
                rows={2}
                value={obj}
                onChange={(e) => {
                  const next = [...m.objectives];
                  next[idx] = e.target.value;
                  updateM({ objectives: next });
                }}
                className="flex-1 text-xs p-2.5 rounded-xl bg-canvas border border-borderMuted focus:outline-none focus:border-butter-500"
              />
              {m.objectives.length > 1 && (
                <button
                  type="button"
                  onClick={() => {
                    const next = m.objectives.filter((_, i) => i !== idx);
                    updateM({ objectives: next });
                  }}
                  className="p-2 rounded-xl text-espresso-400 hover:text-blush-600 hover:bg-blush-100 min-h-[40px]"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </div>
          ))}
          <button
            type="button"
            onClick={() => updateM({ objectives: [...m.objectives, ""] })}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-espresso-900 bg-butter-100 px-3 py-2 rounded-xl border border-borderMuted min-h-[40px]"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Objective</span>
          </button>
        </SectionCard>

        <SectionCard title="Competencies & Values Integration">
          <label className="text-xs font-semibold text-espresso-700 block">
            Learning Competencies
            <textarea
              rows={3}
              value={m.learningCompetencies}
              onChange={(e) => updateM({ learningCompetencies: e.target.value })}
              className="mt-1 w-full text-xs p-2.5 rounded-xl bg-canvas border border-borderMuted focus:outline-none focus:border-butter-500"
            />
          </label>
          <label className="text-xs font-semibold text-espresso-700 block">
            Laudato Si&apos;
            <input
              type="text"
              value={m.integrations.laudatoSi}
              onChange={(e) =>
                updateM({
                  integrations: { ...m.integrations, laudatoSi: e.target.value },
                })
              }
              className="mt-1 w-full text-xs px-3 py-2 rounded-xl bg-canvas border border-borderMuted min-h-[40px]"
            />
          </label>
          <label className="text-xs font-semibold text-espresso-700 block">
            Justice and Peace
            <input
              type="text"
              value={m.integrations.justiceAndPeace}
              onChange={(e) =>
                updateM({
                  integrations: {
                    ...m.integrations,
                    justiceAndPeace: e.target.value,
                  },
                })
              }
              className="mt-1 w-full text-xs px-3 py-2 rounded-xl bg-canvas border border-borderMuted min-h-[40px]"
            />
          </label>
        </SectionCard>

        <SectionCard title="Procedures (Pamamaraan)">
          <label className="text-xs font-semibold text-espresso-700 block">
            Pagganyak (Motivation)
            <textarea
              rows={2}
              value={m.procedures.motivation}
              onChange={(e) =>
                updateM({
                  procedures: { ...m.procedures, motivation: e.target.value },
                })
              }
              className="mt-1 w-full text-xs p-2.5 rounded-xl bg-canvas border border-borderMuted"
            />
          </label>
          <label className="text-xs font-semibold text-espresso-700 block">
            Paglalahat (Summary)
            <textarea
              rows={3}
              value={m.procedures.summary}
              onChange={(e) =>
                updateM({
                  procedures: { ...m.procedures, summary: e.target.value },
                })
              }
              className="mt-1 w-full text-xs p-2.5 rounded-xl bg-canvas border border-borderMuted"
            />
          </label>
        </SectionCard>

        <SectionCard title="Assessment, Quiz & Assignment">
          <label className="text-xs font-semibold text-espresso-700 block">
            Formative Assessment
            <textarea
              rows={2}
              value={m.assessment.formative}
              onChange={(e) =>
                updateM({
                  assessment: { ...m.assessment, formative: e.target.value },
                })
              }
              className="mt-1 w-full text-xs p-2.5 rounded-xl bg-canvas border border-borderMuted"
            />
          </label>
          <label className="text-xs font-semibold text-espresso-700 block">
            Assignment (Takdang-Aralin)
            <textarea
              rows={2}
              value={m.assignment}
              onChange={(e) => updateM({ assignment: e.target.value })}
              className="mt-1 w-full text-xs p-2.5 rounded-xl bg-canvas border border-borderMuted"
            />
          </label>
        </SectionCard>
      </div>
    );
  }

  const l: LccpLearningPlan = plan;
  const updateL = (patch: Partial<LccpLearningPlan>) =>
    onUpdatePlan({ ...l, ...patch });

  return (
    <div className="space-y-3">
      <SectionCard
        title="Lesson Overview"
        subtitle={`${l.subject} • ${l.gradeLevel}`}
        defaultOpen
      >
        <label className="text-xs font-semibold text-espresso-700 block">
          Lesson Title
          <input
            type="text"
            value={l.subjectMatter.lesson}
            onChange={(e) =>
              updateL({
                subjectMatter: { ...l.subjectMatter, lesson: e.target.value },
              })
            }
            className="mt-1 w-full text-sm px-3 py-2.5 rounded-xl bg-canvas border border-borderMuted min-h-[44px]"
          />
        </label>
        <div className="grid grid-cols-2 gap-2">
          <label className="text-xs font-semibold text-espresso-700 block">
            Date Coverage
            <input
              type="text"
              value={l.dateCoverage}
              onChange={(e) => updateL({ dateCoverage: e.target.value })}
              className="mt-1 w-full text-xs px-3 py-2.5 rounded-xl bg-canvas border border-borderMuted min-h-[44px]"
            />
          </label>
          <label className="text-xs font-semibold text-espresso-700 block">
            Term
            <input
              type="text"
              value={l.term}
              onChange={(e) => updateL({ term: e.target.value })}
              className="mt-1 w-full text-xs px-3 py-2.5 rounded-xl bg-canvas border border-borderMuted min-h-[44px]"
            />
          </label>
        </div>
      </SectionCard>

      <SectionCard title="Objectives" subtitle={`${l.objectives.length} items`} defaultOpen>
        {l.objectives.map((obj, idx) => (
          <textarea
            key={idx}
            rows={2}
            value={obj}
            onChange={(e) => {
              const next = [...l.objectives];
              next[idx] = e.target.value;
              updateL({ objectives: next });
            }}
            className="w-full text-xs p-2.5 rounded-xl bg-canvas border border-borderMuted"
          />
        ))}
      </SectionCard>

      <SectionCard title="Values & Motivation">
        <label className="text-xs font-semibold text-espresso-700 block">
          Values Statement
          <textarea
            rows={2}
            value={l.valuesStatement}
            onChange={(e) => updateL({ valuesStatement: e.target.value })}
            className="mt-1 w-full text-xs p-2.5 rounded-xl bg-canvas border border-borderMuted"
          />
        </label>
        <label className="text-xs font-semibold text-espresso-700 block">
          Motivation
          <textarea
            rows={2}
            value={l.procedures.motivation}
            onChange={(e) =>
              updateL({
                procedures: { ...l.procedures, motivation: e.target.value },
              })
            }
            className="mt-1 w-full text-xs p-2.5 rounded-xl bg-canvas border border-borderMuted"
          />
        </label>
      </SectionCard>

      <SectionCard title="Assessment, Closure & Assignment">
        <label className="text-xs font-semibold text-espresso-700 block">
          Closure
          <textarea
            rows={2}
            value={l.closure}
            onChange={(e) => updateL({ closure: e.target.value })}
            className="mt-1 w-full text-xs p-2.5 rounded-xl bg-canvas border border-borderMuted"
          />
        </label>
        <label className="text-xs font-semibold text-espresso-700 block">
          Assignment
          <textarea
            rows={2}
            value={l.assignment}
            onChange={(e) => updateL({ assignment: e.target.value })}
            className="mt-1 w-full text-xs p-2.5 rounded-xl bg-canvas border border-borderMuted"
          />
        </label>
      </SectionCard>
    </div>
  );
};

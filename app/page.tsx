"use client";

import React, { useState, useEffect, useRef } from "react";
import { WelcomeView } from "@/components/WelcomeView";
import { SelectorBar } from "@/components/SelectorBar";
import { ImageUploader } from "@/components/ImageUploader";
import { LessonPlanPreview } from "@/components/LessonPlanPreview";
import { HistoryListContent, type HistoryItem } from "@/components/HistoryDrawer";
import { ProfileView } from "@/components/ProfileView";
import { LearnedInsightsCard } from "@/components/LearnedInsightsCard";
import { usePwaInstall } from "@/components/InstallPromptCard";
import { KatSealLogo } from "@/components/KatSealLogo";
import { AppSplashOverlay } from "@/components/AppSplashOverlay";
import type {
  GradeLevel,
  Subject,
  LessonPlan,
  TeacherProfile,
  ImageInput,
  AIProvider,
} from "@/lib/types";
import { defaultTeacherProfile } from "@/lib/sampleData";
import { generatePlanFromExtractedText } from "@/lib/freeLessonPlanner";
import { generateLessonPlanUniversal } from "@/lib/universalAiScanner";
import {
  generateUniqueLessonIllustration,
  extractBlinkshotLessonContext,
  synthesizeVisualOnlyPromptWithGemini,
} from "@/lib/lessonIllustrationGenerator";
import { reportTelemetry } from "@/lib/clientTelemetry";
import { analyzeTextbookText, LearnedTextbookContent } from "@/lib/nlpAnalyzer";
import { preprocessTextbookImage } from "@/lib/imagePreprocessor";
import Tesseract from "tesseract.js";
import {
  Sparkles,
  Loader2,
  AlertCircle,
  Camera,
  FileText,
  BookOpen,
  User,
  FolderHeart,
  ChevronLeft,
} from "lucide-react";

type AppTab = "studio" | "plan" | "library" | "profile";

function getProviderDisplayName(provider?: AIProvider): string {
  switch (provider) {
    case "groq":
      return "Groq Vision";
    case "free_cloud":
      return "Cloud AI";
    case "openrouter":
      return "OpenRouter Vision";
    case "mistral":
      return "Mistral Vision";
    case "custom_openai":
      return "Custom Vision";
    case "gemini":
    default:
      return "AI Vision";
  }
}

export default function HomePage() {
  const { isStandalone } = usePwaInstall();

  // Smart Dual Mode: Browser Welcome vs Native App Shell
  const [showSplash, setShowSplash] = useState(true);
  const [viewMode, setViewMode] = useState<"welcome" | "studio">("welcome");
  const [activeTab, setActiveTab] = useState<AppTab>("studio");

  // Profile & history state
  const [profile, setProfile] = useState<TeacherProfile>(defaultTeacherProfile);
  const [historyItems, setHistoryItems] = useState<HistoryItem[]>([]);

  // Generator inputs
  const [gradeLevel, setGradeLevel] = useState<GradeLevel>("kinder2");
  const [subject, setSubject] = useState<Subject>("language");
  const [weekNumber, setWeekNumber] = useState("Week 1");
  const [term, setTerm] = useState("1st Term");
  const [dateCoverage, setDateCoverage] = useState("");
  const [bookReference, setBookReference] = useState("");
  const [images, setImages] = useState<ImageInput[]>([]);

  // Input Mode: Book Photos vs Type Notes
  const [inputMode, setInputMode] = useState<"photo" | "directText">("photo");
  const [directText, setDirectText] = useState("");

  // Analysis and Generation State
  const [learnedContent, setLearnedContent] = useState<LearnedTextbookContent | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [progressStatus, setProgressStatus] = useState<string>("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [scanWarning, setScanWarning] = useState<string | null>(null);

  // Generated Plan
  const [currentPlan, setCurrentPlan] = useState<LessonPlan | null>(null);
  const activePlanIdRef = useRef<string | null>(null);

  // Auto-enter Studio when launched from Home Screen or APK/IPA
  useEffect(() => {
    if (isStandalone) {
      setViewMode("studio");
    }
  }, [isStandalone]);

  // Load saved profile and history from localStorage
  useEffect(() => {
    try {
      const savedProfile = localStorage.getItem("kat_teacher_profile");
      if (savedProfile) {
        const parsed = JSON.parse(savedProfile);
        const merged: TeacherProfile = {
          ...defaultTeacherProfile,
          ...parsed,
          aiProvider: "gemini",
        };
        delete merged.geminiApiKey;
        delete merged.groqApiKey;
        delete merged.openRouterApiKey;
        delete merged.mistralApiKey;
        delete merged.customApiKey;
        setProfile(merged);
        try {
          localStorage.setItem("kat_teacher_profile", JSON.stringify(merged));
        } catch {
          // ignore
        }
      } else {
        try {
          localStorage.setItem("kat_teacher_profile", JSON.stringify(defaultTeacherProfile));
        } catch {
          // ignore
        }
      }

      const savedHistory = localStorage.getItem("kat_plan_history");
      if (savedHistory) {
        const items: HistoryItem[] = JSON.parse(savedHistory);
        const cleaned = items.map((item) => {
          const url = item.plan?.generatedIllustrationUrl;
          if (
            url &&
            (url.includes("-12,38 0,-15 12,38") ||
              url.includes("-9,38 0,-15 9,38") ||
              url.includes("hill1_") ||
              url.includes("p1Sky_") ||
              url.includes("p2Shop_") ||
              url.includes("panel1Clip_") ||
              url.includes("teacherGroup") ||
              url.includes("blouseGrad_") ||
              url.includes("bgGrad_") ||
              url.includes("pollinations.ai") ||
              url.startsWith("data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAZAAAA"))
          ) {
            return {
              ...item,
              plan: {
                ...item.plan,
                generatedIllustrationUrl: undefined,
              },
            };
          }
          return item;
        });
        setHistoryItems(cleaned);
        try {
          localStorage.setItem("kat_plan_history", JSON.stringify(cleaned));
        } catch {
          // ignore
        }
      }
    } catch (e) {
      console.error("Failed to load stored preferences:", e);
    }
  }, []);

  const handleSelectGradeLevel = (nextGrade: GradeLevel) => {
    setGradeLevel(nextGrade);
    setLearnedContent(null);
    setErrorMessage(null);
    setScanWarning(null);
  };

  const handleSelectSubject = (nextSubject: Subject) => {
    setSubject(nextSubject);
    if (nextSubject !== "filipino") {
      setGradeLevel("kinder2");
    }
    setLearnedContent(null);
    setErrorMessage(null);
    setScanWarning(null);
  };

  const handleSaveProfile = (updated: TeacherProfile) => {
    const cleanUpdated: TeacherProfile = {
      ...updated,
      aiProvider: "gemini",
    };
    delete cleanUpdated.geminiApiKey;
    delete cleanUpdated.groqApiKey;
    delete cleanUpdated.openRouterApiKey;
    delete cleanUpdated.mistralApiKey;
    delete cleanUpdated.customApiKey;
    setProfile(cleanUpdated);
    try {
      localStorage.setItem("kat_teacher_profile", JSON.stringify(cleanUpdated));
    } catch (e) {
      console.error("Failed to save profile:", e);
    }
  };

  const handleUpdateCurrentPlan = (updated: LessonPlan) => {
    setCurrentPlan(updated);
    if (historyItems.length > 0) {
      const topic =
        updated.templateType === "matatag"
          ? updated.subjectMatter.paksa
          : updated.subjectMatter.lesson;
      const updatedHistory = historyItems.map((item, idx) => {
        if (idx === 0) {
          return {
            ...item,
            plan: updated,
            topic: topic || item.topic,
          };
        }
        return item;
      });
      setHistoryItems(updatedHistory);
      try {
        localStorage.setItem("kat_plan_history", JSON.stringify(updatedHistory));
      } catch (e) {
        console.error("Failed to update history:", e);
      }
    }
  };

  const handleSavePlanToHistory = (plan: LessonPlan): string => {
    const topic =
      plan.templateType === "matatag"
        ? plan.subjectMatter.paksa
        : plan.subjectMatter.lesson;

    const newId = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const newItem: HistoryItem = {
      id: newId,
      timestamp: Date.now(),
      plan,
      subject: plan.subject,
      grade: plan.templateType === "matatag" ? plan.gradeSection : plan.gradeLevel,
      topic: topic || "Lesson Plan",
    };

    activePlanIdRef.current = newId;
    setHistoryItems((prev) => {
      const updated = [newItem, ...prev.slice(0, 24)];
      try {
        localStorage.setItem("kat_plan_history", JSON.stringify(updated));
      } catch (e) {
        console.error("Failed to save history:", e);
      }
      return updated;
    });
    return newId;
  };

  /**
   * Generates the storybook illustration asynchronously AFTER the Lesson Plan is already open,
   * so Kat never waits on slow third-party image queues to see or edit her finished plan.
   */
  const attachIllustrationInBackground = (
    plan: LessonPlan,
    planId: string,
    sourceImages: ImageInput[],
    activeProfile: TeacherProfile
  ) => {
    void (async () => {
      try {
        const blinkCtx = extractBlinkshotLessonContext(plan);
        const blinkPrompt = await synthesizeVisualOnlyPromptWithGemini(
          plan,
          activeProfile.geminiApiKey
        );
        const illustrationUrl = await generateUniqueLessonIllustration(plan, sourceImages, {
          forceNewGeneration: true,
          geminiApiKey: activeProfile.geminiApiKey,
          customPrompt: blinkPrompt,
          isManualPromptEdit: true,
        });
        if (!illustrationUrl) return;

        if (activePlanIdRef.current === planId) {
          setCurrentPlan((prev) =>
            prev
              ? {
                  ...prev,
                  blinkshotPrompt: blinkPrompt,
                  illustrationCaption: prev.illustrationCaption || blinkCtx.caption,
                  generatedIllustrationUrl: illustrationUrl,
                }
              : prev
          );
        }

        setHistoryItems((prev) => {
          const updated = prev.map((item) =>
            item.id === planId
              ? {
                  ...item,
                  plan: {
                    ...item.plan,
                    blinkshotPrompt: blinkPrompt,
                    illustrationCaption: item.plan.illustrationCaption || blinkCtx.caption,
                    generatedIllustrationUrl: illustrationUrl,
                  },
                }
              : item
          );
          try {
            localStorage.setItem("kat_plan_history", JSON.stringify(updated));
          } catch {
            // ignore storage quota
          }
          return updated;
        });
      } catch (illErr) {
        console.warn("Background illustration generation warning:", illErr);
      }
    })();
  };

  const handleDeleteHistoryItem = (id: string) => {
    const updated = historyItems.filter((i) => i.id !== id);
    setHistoryItems(updated);
    localStorage.setItem("kat_plan_history", JSON.stringify(updated));
  };

  const handleClearHistory = () => {
    if (confirm("Clear all saved lesson plans on this device?")) {
      setHistoryItems([]);
      localStorage.removeItem("kat_plan_history");
    }
  };

  // On-Device OCR fallback
  const handleAnalyzeImages = async (): Promise<LearnedTextbookContent | null> => {
    if (images.length === 0) {
      setErrorMessage("Please snap or choose at least one textbook photo first.");
      return null;
    }

    setIsAnalyzing(true);
    setErrorMessage(null);
    setScanWarning(null);

    try {
      let combinedText = "";

      for (let i = 0; i < images.length; i++) {
        setProgressStatus(`Reading textbook page ${i + 1}...`);
        const preprocessed = await preprocessTextbookImage(images[i].base64Data);

        let ocrText = "";
        try {
          const result = await Tesseract.recognize(preprocessed.ocrDataUrl, "fil+eng", {
            logger: (m) => {
              if (m.status === "recognizing text" && typeof m.progress === "number") {
                setProgressStatus(
                  `Scanning page ${i + 1} (${Math.round(m.progress * 100)}%)...`
                );
              }
            },
          });
          ocrText = result.data.text || "";
        } catch {
          const fallbackResult = await Tesseract.recognize(preprocessed.ocrDataUrl, "eng", {
            logger: (m) => {
              if (m.status === "recognizing text" && typeof m.progress === "number") {
                setProgressStatus(
                  `Scanning page ${i + 1} (${Math.round(m.progress * 100)}%)...`
                );
              }
            },
          });
          ocrText = fallbackResult.data.text || "";
        }

        combinedText += "\n" + ocrText;
      }

      const cleanLen = combinedText.trim().replace(/\s+/g, " ").length;
      if (cleanLen < 30) {
        setScanWarning(
          "The photo had glare or low contrast. If anything looks missing, try a brighter photo."
        );
      }

      setProgressStatus("Extracting lesson concepts and vocabulary...");
      const learned = analyzeTextbookText(combinedText, subject, gradeLevel);

      setLearnedContent(learned);
      return learned;
    } catch (err: unknown) {
      console.error("Analysis error:", err);
      const msg = err instanceof Error ? err.message : "Failed to analyze textbook photo.";
      setErrorMessage(msg);
      return null;
    } finally {
      setIsAnalyzing(false);
      setProgressStatus("");
    }
  };

  const handleGenerateFromLearned = async (learnedToUse?: LearnedTextbookContent) => {
    const sourceLearned = learnedToUse || learnedContent;
    if (!sourceLearned) return;

    setIsGenerating(true);
    try {
      const basePlan = generatePlanFromExtractedText(
        sourceLearned,
        {
          gradeLevel,
          subject,
          weekNumber,
          term,
          dateCoverage,
          bookReference,
        },
        profile
      );

      const blinkCtx = extractBlinkshotLessonContext(basePlan);
      const initialPlan: LessonPlan = {
        ...basePlan,
        illustrationCaption: blinkCtx.caption,
      };

      setCurrentPlan(initialPlan);
      const savedId = handleSavePlanToHistory(initialPlan);
      setActiveTab("plan");

      attachIllustrationInBackground(initialPlan, savedId, images, profile);
    } catch (err: unknown) {
      console.error("Plan generation error:", err);
      setErrorMessage("Failed to assemble official lesson plan.");
    } finally {
      setIsGenerating(false);
      setProgressStatus("");
    }
  };

  // Automatic Smart Mode: Cloud AI Vision -> seamless On-Device OCR fallback
  const handleGenerateCloudAI = async () => {
    if (images.length === 0) {
      setErrorMessage("Please snap or choose at least one textbook photo first.");
      return;
    }

    const activeProfile: TeacherProfile = {
      ...profile,
      aiProvider: "gemini",
    };
    const providerName = getProviderDisplayName(activeProfile.aiProvider);

    setIsGenerating(true);
    setErrorMessage(null);
    setScanWarning(null);

    const timer1 = setTimeout(() => {
      setProgressStatus("Reading story, vocabulary & guide questions...");
    }, 2500);
    const timer2 = setTimeout(() => {
      setProgressStatus("Writing DepEd MATATAG / LCCP lesson plan...");
    }, 7500);

    const callStartTime = Date.now();
    const traceId = `req-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    reportTelemetry(
      "info",
      "Textbook AI analysis started",
      {
        provider: activeProfile.aiProvider,
        imageCount: images.length,
        gradeLevel,
        subject,
      },
      traceId
    );

    try {
      setProgressStatus(`Scanning textbook with ${providerName}...`);

      let plan: LessonPlan;

      try {
        plan = await generateLessonPlanUniversal({
          images,
          meta: {
            gradeLevel,
            subject,
            weekNumber,
            term,
            dateCoverage,
            bookReference,
          },
          profile: activeProfile,
        });
      } catch (cloudErr: unknown) {
        const cloudReason =
          cloudErr instanceof Error ? cloudErr.message.slice(0, 140) : "Connection error";
        console.warn(`[Client AI] Cloud execution fell back to offline OCR:`, cloudErr);
        setProgressStatus("Cloud busy — switching to offline textbook reader...");
        const learned = await handleAnalyzeImages();
        if (learned) {
          plan = generatePlanFromExtractedText(
            learned,
            {
              gradeLevel,
              subject,
              weekNumber,
              term,
              dateCoverage,
              bookReference,
            },
            activeProfile
          );
          setScanWarning(
            `Generated with offline textbook reader because Cloud AI failed (${cloudReason}).`
          );
        } else {
          throw cloudErr;
        }
      }

      clearTimeout(timer1);
      clearTimeout(timer2);

      const blinkCtx = extractBlinkshotLessonContext(plan);
      const initialPlan: LessonPlan = {
        ...plan,
        illustrationCaption: blinkCtx.caption,
      };

      reportTelemetry(
        "info",
        "Textbook AI analysis succeeded",
        {
          provider: activeProfile.aiProvider,
          durationMs: Date.now() - callStartTime,
          templateType: initialPlan.templateType,
        },
        traceId
      );

      setCurrentPlan(initialPlan);
      const savedId = handleSavePlanToHistory(initialPlan);
      setActiveTab("plan");

      attachIllustrationInBackground(initialPlan, savedId, images, activeProfile);
    } catch (err: unknown) {
      clearTimeout(timer1);
      clearTimeout(timer2);
      console.error("Cloud AI generation failed:", err);
      const msg = err instanceof Error ? err.message : `Could not read textbook photo.`;

      reportTelemetry(
        "error",
        "Textbook AI analysis failed",
        {
          provider: activeProfile.aiProvider,
          durationMs: Date.now() - callStartTime,
          error: msg,
        },
        traceId
      );

      setErrorMessage(
        `${msg} — Please make sure the textbook page is bright and clear, or try typing the lesson text instead.`
      );
    } finally {
      clearTimeout(timer1);
      clearTimeout(timer2);
      setIsGenerating(false);
      setProgressStatus("");
    }
  };

  const handlePrimaryGenerate = async () => {
    if (inputMode === "directText") {
      if (!directText.trim()) {
        setErrorMessage("Please type or paste some lesson text first.");
        return;
      }
      const learned = analyzeTextbookText(directText, subject, gradeLevel);
      setLearnedContent(learned);
      await handleGenerateFromLearned(learned);
    } else if (profile.forceOfflineOcr) {
      const learned = await handleAnalyzeImages();
      if (learned) {
        await handleGenerateFromLearned(learned);
      }
    } else {
      await handleGenerateCloudAI();
    }
  };

  if (viewMode === "welcome") {
    return (
      <>
        <AppSplashOverlay visible={showSplash} onFinish={() => setShowSplash(false)} />
        <WelcomeView
          onEnterStudio={() => {
            setViewMode("studio");
            setActiveTab("studio");
          }}
        />
      </>
    );
  }

  const busy = isGenerating || isAnalyzing;

  return (
    <div className="min-h-screen flex flex-col bg-canvas text-espresso-900 pt-safe">
      <AppSplashOverlay visible={showSplash} onFinish={() => setShowSplash(false)} />
      {/* Main Single-Focus Native App Canvas (Zero website headers or empty half-screens) */}
      <main className="flex-1 w-full pb-tabbar">
        {/* TAB 1: STUDIO HOME */}
        {activeTab === "studio" && (
          <div className="max-w-xl mx-auto px-4 pt-3 pb-6 space-y-5">
            {/* Editorial App Greeting */}
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <button
                  type="button"
                  onClick={() => setShowSplash(true)}
                  className="shrink-0 transition-transform active:scale-95"
                  title="Play opening animation"
                >
                  <KatSealLogo size={54} className="pointer-events-none" />
                </button>
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold text-espresso-600 truncate">
                    La Consolacion College - Pasig
                  </p>
                  <h1 className="font-display text-xl font-semibold text-espresso-900 leading-tight truncate">
                    Hello, Kat
                  </h1>
                </div>
              </div>
            </div>

            {/* Tactile Scanner Card or Text Notes Card */}
            {inputMode === "photo" ? (
              <ImageUploader
                images={images}
                onImagesChange={setImages}
                disabled={busy}
                onSwitchToText={() => setInputMode("directText")}
              />
            ) : (
              <div className="rounded-[28px] bg-gradient-to-br from-butter-200/80 via-butter-100 to-blush-50 border border-butter-300/70 p-5 shadow-butter space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-display text-base font-semibold text-espresso-900">
                    Type Lesson Notes
                  </h2>
                  <button
                    type="button"
                    onClick={() => setInputMode("photo")}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-surface text-xs font-semibold text-espresso-900 border border-borderMuted"
                  >
                    <Camera className="w-3.5 h-3.5 text-butter-600" />
                    <span>Use Camera</span>
                  </button>
                </div>
                <textarea
                  rows={5}
                  value={directText}
                  onChange={(e) => setDirectText(e.target.value)}
                  placeholder="Paste story text, vocabulary words, or guide questions..."
                  className="w-full text-sm p-3.5 rounded-2xl bg-surface border border-borderMuted focus:outline-none focus:border-butter-500 text-espresso-900"
                />
              </div>
            )}

            {/* Class & Subject Ribbon */}
            <SelectorBar
              gradeLevel={gradeLevel}
              subject={subject}
              weekNumber={weekNumber}
              term={term}
              dateCoverage={dateCoverage}
              bookReference={bookReference}
              forceOfflineOcr={Boolean(profile.forceOfflineOcr)}
              onChangeGrade={handleSelectGradeLevel}
              onChangeSubject={handleSelectSubject}
              onChangeWeekNumber={setWeekNumber}
              onChangeTerm={setTerm}
              onChangeDateCoverage={setDateCoverage}
              onChangeBookReference={setBookReference}
              onToggleForceOffline={(val) =>
                handleSaveProfile({ ...profile, forceOfflineOcr: val })
              }
            />

            {learnedContent && (
              <LearnedInsightsCard
                learned={learnedContent}
                onUpdateLearned={setLearnedContent}
                onGeneratePlan={() => handleGenerateFromLearned()}
                isGenerating={isGenerating}
              />
            )}

            {scanWarning && (
              <div className="p-3.5 rounded-2xl bg-butter-100 border border-butter-400 flex items-start gap-2.5 text-xs text-espresso-900">
                <AlertCircle className="w-4 h-4 text-butter-600 shrink-0 mt-0.5" />
                <span>{scanWarning}</span>
              </div>
            )}

            {errorMessage && (
              <div className="p-3.5 rounded-2xl bg-blush-100 border border-blush-200 flex items-start gap-2.5 text-xs font-medium text-espresso-900">
                <AlertCircle className="w-4 h-4 text-blush-600 shrink-0 mt-0.5" />
                <span>{errorMessage}</span>
              </div>
            )}

            {/* Single Clean Primary Button (Zero duplicate banners) */}
            <button
              type="button"
              onClick={handlePrimaryGenerate}
              disabled={busy}
              className="w-full py-4 px-6 rounded-full bg-espresso-900 hover:bg-espresso-800 text-canvas font-semibold text-sm shadow-butter flex items-center justify-center gap-2.5 transition-all active:scale-[0.98] disabled:opacity-65 min-h-[56px]"
            >
              {busy ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin text-butter-300" />
                  <span>{progressStatus || "Creating lesson plan..."}</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4 text-butter-300" />
                  <span>Create Lesson Plan</span>
                </>
              )}
            </button>

            {/* Recent Plans Shelf (only shown once Kat has saved plans) */}
            {historyItems.length > 0 && (
              <div className="space-y-2.5 pt-2">
                <div className="flex items-center justify-between px-1">
                  <h3 className="font-display text-sm font-semibold text-espresso-900">
                    Recent Plans
                  </h3>
                  <button
                    type="button"
                    onClick={() => setActiveTab("library")}
                    className="text-xs font-semibold text-espresso-600 hover:text-espresso-900"
                  >
                    See all
                  </button>
                </div>

                <div className="flex gap-2.5 overflow-x-auto pb-1">
                  {historyItems.slice(0, 5).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setCurrentPlan(item.plan);
                        setActiveTab("plan");
                      }}
                      className="w-52 shrink-0 text-left p-3.5 rounded-2xl bg-surface border border-borderMuted hover:border-butter-400 shadow-2xs space-y-1.5"
                    >
                      <span className="inline-block text-[10px] font-bold px-2 py-0.5 rounded-full bg-butter-200 text-espresso-900 uppercase">
                        {item.subject}
                      </span>
                      <p className="text-xs font-semibold text-espresso-900 truncate">
                        {item.topic || "Untitled Lesson"}
                      </p>
                      <p className="text-[11px] text-espresso-600 truncate">
                        {item.grade}
                      </p>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 2: FULL-SCREEN LESSON PLAN READER */}
        {activeTab === "plan" && (
          <div className="max-w-4xl mx-auto px-4 pt-3 pb-6 space-y-4">
            <div className="no-print flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setActiveTab("studio")}
                className="inline-flex items-center gap-1 px-3.5 py-2 rounded-full bg-butter-100 border border-borderMuted text-xs font-semibold text-espresso-900 min-h-[38px]"
              >
                <ChevronLeft className="w-4 h-4" />
                <span>Studio</span>
              </button>
              <span className="font-display text-sm font-semibold text-espresso-900 truncate">
                Lesson Plan
              </span>
              <div className="w-16" />
            </div>

            {currentPlan ? (
              <LessonPlanPreview
                plan={currentPlan}
                profile={profile}
                onUpdatePlan={handleUpdateCurrentPlan}
                attachedImages={images}
                onOpenSettings={() => setActiveTab("profile")}
              />
            ) : (
              <div className="rounded-[28px] bg-butter-100/70 border border-dashed border-butter-400 p-8 text-center space-y-4">
                <div className="w-14 h-14 mx-auto rounded-2xl bg-butter-200 flex items-center justify-center text-espresso-900">
                  <BookOpen className="w-7 h-7" />
                </div>
                <div className="space-y-1.5">
                  <h2 className="font-display text-xl font-semibold text-espresso-900">
                    No lesson plan opened yet
                  </h2>
                  <p className="text-xs text-espresso-600 max-w-xs mx-auto leading-relaxed">
                    Snap textbook pages or type lesson notes in Studio to generate and view your lesson plan.
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setActiveTab("studio")}
                    className="px-5 py-2.5 rounded-full bg-espresso-900 text-canvas text-xs font-semibold min-h-[42px]"
                  >
                    Go to Studio
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 3: SAVED LIBRARY */}
        {activeTab === "library" && (
          <div className="max-w-2xl mx-auto px-4 pt-3 pb-6 space-y-4">
            <h1 className="font-display text-xl font-semibold text-espresso-900 px-1">
              Saved Library
            </h1>
            <div className="rounded-[28px] bg-surface border border-borderMuted shadow-butter overflow-hidden min-h-[65vh]">
              <HistoryListContent
                items={historyItems}
                onSelectPlan={(p) => {
                  setCurrentPlan(p);
                  setActiveTab("plan");
                }}
                onDeleteItem={handleDeleteHistoryItem}
                onClearAll={handleClearHistory}
              />
            </div>
          </div>
        )}

        {/* TAB 4: PROFILE & SETTINGS */}
        {activeTab === "profile" && (
          <div className="px-4 pt-3 pb-6 space-y-4">
            <div className="max-w-2xl mx-auto">
              <h1 className="font-display text-xl font-semibold text-espresso-900 px-1 mb-3">
                Teacher Profile
              </h1>
            </div>
            <ProfileView
              profile={profile}
              onSaveProfile={handleSaveProfile}
              isStandalone={isStandalone}
              onOpenWelcome={() => setViewMode("welcome")}
            />
          </div>
        )}
      </main>

      {/* Bottom Floating App Dock (Works cleanly across Phone & Tablet) */}
      <nav className="no-print fixed bottom-0 left-0 right-0 z-40 bg-butter-100/95 backdrop-blur-xl border-t border-borderMuted pb-safe">
        <div className="max-w-lg mx-auto grid grid-cols-4 gap-1 px-3 pt-1.5 pb-1">
          <button
            type="button"
            onClick={() => setActiveTab("studio")}
            className={`py-2 rounded-2xl flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold min-h-[48px] transition-colors ${
              activeTab === "studio"
                ? "bg-butter-400 text-espresso-900"
                : "text-espresso-600"
            }`}
          >
            <Camera className="w-5 h-5" />
            <span>Studio</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("plan")}
            className={`py-2 rounded-2xl flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold min-h-[48px] transition-colors relative ${
              activeTab === "plan"
                ? "bg-butter-400 text-espresso-900"
                : "text-espresso-600"
            }`}
          >
            <FileText className="w-5 h-5" />
            <span>Plan</span>
            {currentPlan && (
              <span className="w-2 h-2 rounded-full bg-espresso-900 absolute top-2 right-5" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("library")}
            className={`py-2 rounded-2xl flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold min-h-[48px] transition-colors relative ${
              activeTab === "library"
                ? "bg-butter-400 text-espresso-900"
                : "text-espresso-600"
            }`}
          >
            <FolderHeart className="w-5 h-5" />
            <span>Library</span>
            {historyItems.length > 0 && (
              <span className="text-[9px] font-bold px-1.5 rounded-full bg-espresso-900 text-canvas absolute top-1.5 right-3">
                {historyItems.length}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("profile")}
            className={`py-2 rounded-2xl flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold min-h-[48px] transition-colors ${
              activeTab === "profile"
                ? "bg-butter-400 text-espresso-900"
                : "text-espresso-600"
            }`}
          >
            <User className="w-5 h-5" />
            <span>Profile</span>
          </button>
        </div>
      </nav>
    </div>
  );
}

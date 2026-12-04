"use client";

import React, { useState, useEffect } from "react";
import { Header } from "@/components/Header";
import { WelcomeView } from "@/components/WelcomeView";
import { SelectorBar } from "@/components/SelectorBar";
import { ImageUploader } from "@/components/ImageUploader";
import { LessonPlanPreview } from "@/components/LessonPlanPreview";
import { SettingsModal } from "@/components/SettingsModal";
import {
  HistoryDrawer,
  HistoryListContent,
  type HistoryItem,
} from "@/components/HistoryDrawer";
import { LearnedInsightsCard } from "@/components/LearnedInsightsCard";
import { InstallPromptCard, usePwaInstall } from "@/components/InstallPromptCard";
import type {
  GradeLevel,
  Subject,
  LessonPlan,
  TeacherProfile,
  ImageInput,
  AIProvider,
} from "@/lib/types";
import {
  defaultTeacherProfile,
  sampleMatatagPlan,
  sampleKinder2FilipinoPlan,
  sampleLccpPlan,
  sampleK2MathPlan,
  sampleK2SciencePlan,
  sampleK2RvePlan,
} from "@/lib/sampleData";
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
  Brain,
  Camera,
  FileText,
  Presentation,
  History,
  PlusCircle,
  BookOpen,
  SlidersHorizontal,
  Download,
  Zap,
  ShieldCheck,
} from "lucide-react";

type MobileTab = "create" | "plan" | "slides" | "history";

function getProviderDisplayName(provider?: AIProvider): string {
  switch (provider) {
    case "groq":
      return "Groq Vision (Lightning Fast)";
    case "free_cloud":
      return "Zero-Key Cloud AI";
    case "openrouter":
      return "OpenRouter Free Vision";
    case "mistral":
      return "Mistral AI Vision";
    case "custom_openai":
      return "Custom AI Vision";
    case "gemini":
    default:
      return "Google Gemini Vision";
  }
}

export default function HomePage() {
  const { isStandalone, canOneTapInstall, triggerInstall } = usePwaInstall();

  // Smart Dual Mode: Safari Welcome vs Studio Workspace
  const [viewMode, setViewMode] = useState<"welcome" | "studio">("welcome");
  const [activeTab, setActiveTab] = useState<MobileTab>("create");
  const [slidesOpenToken, setSlidesOpenToken] = useState(0);
  const [showTabletInstallModal, setShowTabletInstallModal] = useState(false);

  // Modals & drawers
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);

  // Profile & history state
  const [profile, setProfile] = useState<TeacherProfile>(defaultTeacherProfile);
  const [historyItems, setHistoryItems] = useState<HistoryItem[]>([]);

  // Generator inputs
  const [gradeLevel, setGradeLevel] = useState<GradeLevel>("grade1");
  const [subject, setSubject] = useState<Subject>("filipino");
  const [weekNumber, setWeekNumber] = useState("Week 1");
  const [term, setTerm] = useState("1st Term");
  const [dateCoverage, setDateCoverage] = useState("");
  const [bookReference, setBookReference] = useState("");
  const [images, setImages] = useState<ImageInput[]>([]);

  // Engine Mode: Cloud Vision AI vs Free On-Device ML
  const [engineMode, setEngineMode] = useState<"gemini" | "builtIn">("gemini");

  // Input Mode: Camera/File Upload vs Direct Text Paste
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

  // Auto-enter Studio when launched from iPhone/iPad/Android Home Screen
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

  const handleSavePlanToHistory = (plan: LessonPlan) => {
    const topic =
      plan.templateType === "matatag"
        ? plan.subjectMatter.paksa
        : plan.subjectMatter.lesson;

    const newItem: HistoryItem = {
      id: Date.now().toString(),
      timestamp: Date.now(),
      plan,
      subject: plan.subject,
      grade: plan.templateType === "matatag" ? plan.gradeSection : plan.gradeLevel,
      topic: topic || "Lesson Plan",
    };

    const updated = [newItem, ...historyItems.slice(0, 24)];
    setHistoryItems(updated);
    try {
      localStorage.setItem("kat_plan_history", JSON.stringify(updated));
    } catch (e) {
      console.error("Failed to save history:", e);
    }
  };

  const handleDeleteHistoryItem = (id: string) => {
    const updated = historyItems.filter((i) => i.id !== id);
    setHistoryItems(updated);
    localStorage.setItem("kat_plan_history", JSON.stringify(updated));
  };

  const handleClearHistory = () => {
    if (confirm("Clear all saved lesson plan history on this device?")) {
      setHistoryItems([]);
      localStorage.removeItem("kat_plan_history");
    }
  };

  // Local OCR Analysis for On-Device Machine Learning Mode
  const handleAnalyzeImages = async (): Promise<LearnedTextbookContent | null> => {
    if (images.length === 0) {
      setErrorMessage("Please attach at least one photo of the lesson from the book.");
      return null;
    }

    setIsAnalyzing(true);
    setErrorMessage(null);
    setScanWarning(null);

    try {
      let combinedText = "";

      for (let i = 0; i < images.length; i++) {
        setProgressStatus(`Optimizing page ${i + 1} for high-fidelity reading...`);
        const preprocessed = await preprocessTextbookImage(images[i].base64Data);

        setProgressStatus(`Scanning textbook page ${i + 1} with Machine Learning OCR...`);
        let ocrText = "";
        try {
          const result = await Tesseract.recognize(preprocessed.ocrDataUrl, "fil+eng", {
            logger: (m) => {
              if (m.status === "recognizing text" && typeof m.progress === "number") {
                setProgressStatus(
                  `Reading page ${i + 1} (${Math.round(m.progress * 100)}%)...`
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
                  `Reading page ${i + 1} (${Math.round(m.progress * 100)}%)...`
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
          "The photo had glare or low contrast. For full fidelity, ensure the photo is well lit or switch to Cloud AI Vision."
        );
      }

      setProgressStatus("Extracting lesson concepts, vocabulary, and questions...");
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
      let plan = generatePlanFromExtractedText(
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

      const blinkCtx = extractBlinkshotLessonContext(plan);
      setProgressStatus("Generating wordless lesson illustration...");
      try {
        const blinkPrompt = await synthesizeVisualOnlyPromptWithGemini(
          plan,
          profile.geminiApiKey
        );
        const illustrationUrl = await generateUniqueLessonIllustration(plan, images, {
          forceNewGeneration: true,
          geminiApiKey: profile.geminiApiKey,
          customPrompt: blinkPrompt,
          isManualPromptEdit: true,
        });
        plan = {
          ...plan,
          blinkshotPrompt: blinkPrompt,
          illustrationCaption: blinkCtx.caption,
          generatedIllustrationUrl: illustrationUrl || undefined,
        };
      } catch (illErr) {
        console.warn("Illustration generation warning:", illErr);
      }

      setCurrentPlan(plan);
      handleSavePlanToHistory(plan);
      setActiveTab("plan");
    } catch (err: unknown) {
      console.error("Plan generation error:", err);
      setErrorMessage("Failed to assemble official lesson plan.");
    } finally {
      setIsGenerating(false);
      setProgressStatus("");
    }
  };

  // Cloud AI Vision Generation (Multimodal Reading of the JPEG)
  const handleGenerateCloudAI = async () => {
    if (images.length === 0) {
      setErrorMessage("Please attach at least one photo of the lesson from the book.");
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
      setProgressStatus(`Reading story, characters, and vocabulary with ${providerName}...`);
    }, 2500);
    const timer2 = setTimeout(() => {
      setProgressStatus("Extracting comprehension questions, grammar concepts & exercises...");
    }, 7000);
    const timer3 = setTimeout(() => {
      setProgressStatus("Assembling official DepEd MATATAG / LCCP lesson plan table...");
    }, 14000);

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
      setProgressStatus(`Analyzing textbook photo with ${providerName}...`);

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
        console.warn(`[Client AI] Direct cloud execution failed with ${providerName}:`, cloudErr);
        setProgressStatus("Cloud model busy — switching to built-in Machine Learning engine...");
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
            `Notice: ${providerName} was rate-limited or busy, so your official lesson plan was seamlessly generated using the built-in Machine Learning engine.`
          );
        } else {
          throw cloudErr;
        }
      }

      clearTimeout(timer1);
      clearTimeout(timer2);
      clearTimeout(timer3);

      const blinkCtx = extractBlinkshotLessonContext(plan);
      setProgressStatus("Generating wordless lesson illustration...");
      try {
        const blinkPrompt = await synthesizeVisualOnlyPromptWithGemini(
          plan,
          activeProfile.geminiApiKey
        );
        const illustrationUrl = await generateUniqueLessonIllustration(plan, images, {
          forceNewGeneration: true,
          geminiApiKey: activeProfile.geminiApiKey,
          customPrompt: blinkPrompt,
          isManualPromptEdit: true,
        });
        plan = {
          ...plan,
          blinkshotPrompt: blinkPrompt,
          illustrationCaption: blinkCtx.caption,
          generatedIllustrationUrl: illustrationUrl || undefined,
        };
      } catch (illErr) {
        console.warn("Illustration generation warning:", illErr);
      }

      reportTelemetry(
        "info",
        "Textbook AI analysis succeeded",
        {
          provider: activeProfile.aiProvider,
          durationMs: Date.now() - callStartTime,
          templateType: plan.templateType,
        },
        traceId
      );

      setCurrentPlan(plan);
      handleSavePlanToHistory(plan);
      setActiveTab("plan");
    } catch (err: unknown) {
      clearTimeout(timer1);
      clearTimeout(timer2);
      clearTimeout(timer3);
      console.error("Cloud AI generation failed:", err);
      const msg =
        err instanceof Error ? err.message : `Failed to generate plan with ${providerName}.`;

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
        `${msg} — Please verify your internet connection, ensure the textbook photo is clear and well-lit, or switch to On-Device ML OCR.`
      );
    } finally {
      clearTimeout(timer1);
      clearTimeout(timer2);
      clearTimeout(timer3);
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
    } else {
      if (engineMode === "gemini") {
        await handleGenerateCloudAI();
      } else {
        const learned = await handleAnalyzeImages();
        if (learned) {
          await handleGenerateFromLearned(learned);
        }
      }
    }
  };

  const handleLoadSample = async (
    type:
      | "g1_filipino"
      | "k2_filipino"
      | "k2_language"
      | "k2_math"
      | "k2_science"
      | "k2_rve"
  ) => {
    let selectedSample: LessonPlan;
    switch (type) {
      case "g1_filipino":
        setGradeLevel("grade1");
        setSubject("filipino");
        selectedSample = sampleMatatagPlan;
        break;
      case "k2_filipino":
        setGradeLevel("kinder2");
        setSubject("filipino");
        selectedSample = sampleKinder2FilipinoPlan;
        break;
      case "k2_math":
        setGradeLevel("kinder2");
        setSubject("math");
        selectedSample = sampleK2MathPlan;
        break;
      case "k2_science":
        setGradeLevel("kinder2");
        setSubject("science");
        selectedSample = sampleK2SciencePlan;
        break;
      case "k2_rve":
        setGradeLevel("kinder2");
        setSubject("rve");
        selectedSample = sampleK2RvePlan;
        break;
      case "k2_language":
      default:
        setGradeLevel("kinder2");
        setSubject("language");
        selectedSample = sampleLccpPlan;
        break;
    }

    setErrorMessage(null);
    setScanWarning(null);
    setIsGenerating(true);
    setProgressStatus("Preparing sample lesson plan...");
    const blinkCtx = extractBlinkshotLessonContext(selectedSample);
    try {
      const blinkPrompt = await synthesizeVisualOnlyPromptWithGemini(
        selectedSample,
        profile.geminiApiKey
      );
      const illustrationUrl = await generateUniqueLessonIllustration(
        selectedSample,
        undefined,
        {
          forceNewGeneration: false,
          geminiApiKey: profile.geminiApiKey,
          customPrompt: blinkPrompt,
          isManualPromptEdit: true,
        }
      );
      setCurrentPlan({
        ...selectedSample,
        blinkshotPrompt: blinkPrompt,
        illustrationCaption: blinkCtx.caption,
        generatedIllustrationUrl: illustrationUrl || undefined,
      });
    } catch {
      setCurrentPlan(selectedSample);
    } finally {
      setIsGenerating(false);
      setProgressStatus("");
      setActiveTab("plan");
    }
  };

  if (viewMode === "welcome") {
    return (
      <WelcomeView
        onEnterStudio={() => {
          setViewMode("studio");
          setActiveTab("create");
        }}
      />
    );
  }

  const handleOpenSlidesTab = () => {
    if (!currentPlan) {
      setCurrentPlan(sampleMatatagPlan);
    }
    setActiveTab("plan");
    setTimeout(() => {
      setSlidesOpenToken((n) => n + 1);
    }, 60);
  };

  return (
    <div className="min-h-screen flex flex-col bg-canvas text-espresso-900">
      <Header
        onOpenSettings={() => setIsSettingsOpen(true)}
        onOpenHistory={() => {
          if (typeof window !== "undefined" && window.innerWidth < 768) {
            setActiveTab("history");
          } else {
            setIsHistoryOpen(true);
          }
        }}
        onOpenWelcome={() => setViewMode("welcome")}
        historyCount={historyItems.length}
        isStandalone={isStandalone}
        canOneTapInstall={canOneTapInstall}
        onTriggerInstall={triggerInstall}
      />

      {/* Main Responsive Workspace (iPhone Tabs + iPad 2-Pane Split Rail) */}
      <div className="flex-1 flex max-w-[1440px] w-full mx-auto">
        {/* iPad / Tablet / Desktop Left Icon Rail */}
        <aside className="no-print hidden md:flex flex-col items-center gap-2.5 w-20 shrink-0 py-6 px-2 border-r border-borderMuted bg-butter-100/45">
          <button
            type="button"
            onClick={() => setActiveTab("create")}
            className={`w-14 py-2.5 rounded-2xl flex flex-col items-center gap-1 text-[11px] font-semibold transition-all ${
              activeTab === "create"
                ? "bg-butter-400 text-espresso-900 shadow-xs"
                : "text-espresso-700 hover:bg-butter-100"
            }`}
          >
            <PlusCircle className="w-5 h-5" />
            <span>Studio</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("plan")}
            className={`w-14 py-2.5 rounded-2xl flex flex-col items-center gap-1 text-[11px] font-semibold transition-all ${
              activeTab === "plan"
                ? "bg-butter-400 text-espresso-900 shadow-xs"
                : "text-espresso-700 hover:bg-butter-100"
            }`}
          >
            <FileText className="w-5 h-5" />
            <span>Plan</span>
          </button>

          <button
            type="button"
            onClick={handleOpenSlidesTab}
            className="w-14 py-2.5 rounded-2xl flex flex-col items-center gap-1 text-[11px] font-semibold text-espresso-700 hover:bg-butter-100 transition-all"
          >
            <Presentation className="w-5 h-5" />
            <span>Slides</span>
          </button>

          <button
            type="button"
            onClick={() => setIsHistoryOpen(true)}
            className="w-14 py-2.5 rounded-2xl flex flex-col items-center gap-1 text-[11px] font-semibold text-espresso-700 hover:bg-butter-100 transition-all"
          >
            <History className="w-5 h-5" />
            <span>Saved</span>
          </button>

          {!isStandalone && (
            <button
              type="button"
              onClick={() => setShowTabletInstallModal(true)}
              className="mt-auto w-14 py-2.5 rounded-2xl flex flex-col items-center gap-1 text-[11px] font-semibold bg-blush-100 text-espresso-900 border border-blush-200 hover:bg-blush-200/70 transition-all"
            >
              <Download className="w-5 h-5" />
              <span>Install</span>
            </button>
          )}
        </aside>

        {/* Main Content Area */}
        <main className="flex-1 min-w-0 p-4 sm:p-6 pb-tabbar md:pb-8">
          {/* Mobile History Tab */}
          {activeTab === "history" && (
            <div className="md:hidden rounded-3xl bg-surface border border-borderMuted shadow-butter overflow-hidden min-h-[65vh]">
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
          )}

          {/* Create + Plan Split Layout (iPad/Desktop side-by-side; iPhone switches via tabs) */}
          {activeTab !== "history" && (
            <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-start">
              {/* Left Pane: Capture & Configuration */}
              <section
                className={`no-print space-y-4 ${
                  activeTab === "plan"
                    ? "hidden md:block md:col-span-5 lg:col-span-4"
                    : "block md:col-span-5 lg:col-span-4"
                }`}
              >
                {/* Quick Engine & Input Mode Card */}
                <div className="bg-surface rounded-3xl border border-borderMuted p-4 shadow-butter space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider text-espresso-800 flex items-center gap-1.5">
                      <SlidersHorizontal className="w-3.5 h-3.5 text-butter-600" />
                      <span>Scanner Engine</span>
                    </span>
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-espresso-700 bg-butter-100 px-2.5 py-0.5 rounded-full">
                      <ShieldCheck className="w-3 h-3 text-butter-600" />
                      <span>Built-In AI</span>
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-1.5 p-1 bg-butter-100/70 rounded-2xl border border-borderMuted">
                    <button
                      type="button"
                      onClick={() => setEngineMode("gemini")}
                      className={`py-2.5 px-2.5 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-all min-h-[42px] ${
                        engineMode === "gemini"
                          ? "bg-espresso-900 text-canvas shadow-xs"
                          : "text-espresso-700"
                      }`}
                    >
                      <Zap className="w-3.5 h-3.5 text-butter-300" />
                      <span>Cloud Vision</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setEngineMode("builtIn")}
                      className={`py-2.5 px-2.5 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-all min-h-[42px] ${
                        engineMode === "builtIn"
                          ? "bg-espresso-900 text-canvas shadow-xs"
                          : "text-espresso-700"
                      }`}
                    >
                      <Brain className="w-3.5 h-3.5 text-butter-300" />
                      <span>Offline OCR</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-1.5 p-1 bg-canvas rounded-2xl border border-borderMuted">
                    <button
                      type="button"
                      onClick={() => setInputMode("photo")}
                      className={`py-2 px-2.5 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-all min-h-[40px] ${
                        inputMode === "photo"
                          ? "bg-butter-400 text-espresso-900 shadow-2xs"
                          : "text-espresso-600"
                      }`}
                    >
                      <Camera className="w-3.5 h-3.5" />
                      <span>Book Photos</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setInputMode("directText")}
                      className={`py-2 px-2.5 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-all min-h-[40px] ${
                        inputMode === "directText"
                          ? "bg-butter-400 text-espresso-900 shadow-2xs"
                          : "text-espresso-600"
                      }`}
                    >
                      <FileText className="w-3.5 h-3.5" />
                      <span>Paste Text</span>
                    </button>
                  </div>
                </div>

                <SelectorBar
                  gradeLevel={gradeLevel}
                  subject={subject}
                  weekNumber={weekNumber}
                  term={term}
                  dateCoverage={dateCoverage}
                  bookReference={bookReference}
                  onChangeGrade={handleSelectGradeLevel}
                  onChangeSubject={handleSelectSubject}
                  onChangeWeekNumber={setWeekNumber}
                  onChangeTerm={setTerm}
                  onChangeDateCoverage={setDateCoverage}
                  onChangeBookReference={setBookReference}
                />

                {inputMode === "photo" ? (
                  <ImageUploader
                    images={images}
                    onImagesChange={setImages}
                    disabled={isGenerating || isAnalyzing}
                  />
                ) : (
                  <div className="bg-surface rounded-3xl border border-borderMuted p-4 sm:p-5 shadow-butter space-y-2.5">
                    <label className="text-xs font-bold uppercase tracking-wider text-espresso-800 block">
                      Paste Textbook Story or Notes
                    </label>
                    <textarea
                      rows={6}
                      value={directText}
                      onChange={(e) => setDirectText(e.target.value)}
                      placeholder="Paste story text, vocabulary words, or guide questions from the lesson..."
                      className="w-full text-sm sm:text-xs p-3.5 rounded-2xl bg-canvas border border-borderMuted focus:outline-none focus:border-butter-500 text-espresso-900"
                    />
                  </div>
                )}

                {learnedContent && (
                  <LearnedInsightsCard
                    learned={learnedContent}
                    onUpdateLearned={setLearnedContent}
                    onGeneratePlan={() => handleGenerateFromLearned()}
                    isGenerating={isGenerating}
                  />
                )}

                {/* Status, Warnings, Errors */}
                {progressStatus && (
                  <div className="p-3.5 rounded-2xl bg-butter-100 border border-butter-300 flex items-center gap-2.5 text-xs font-semibold text-espresso-900">
                    <Loader2 className="w-4 h-4 animate-spin text-butter-600 shrink-0" />
                    <span>{progressStatus}</span>
                  </div>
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

                {/* Desktop / Tablet Primary Generate CTA */}
                <div className="hidden md:block">
                  <button
                    type="button"
                    onClick={handlePrimaryGenerate}
                    disabled={isGenerating || isAnalyzing}
                    className="w-full py-4 px-5 rounded-2xl bg-butter-400 hover:bg-butter-300 text-espresso-900 font-semibold text-sm shadow-honey flex items-center justify-center gap-2 transition-all active:scale-[0.98] disabled:opacity-60 min-h-[52px]"
                  >
                    {isGenerating || isAnalyzing ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Creating Lesson Plan...</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-4 h-4" />
                        <span>Generate Lesson Plan</span>
                      </>
                    )}
                  </button>
                </div>

                {/* Quick Sample Templates */}
                <div className="bg-surface rounded-3xl border border-borderMuted p-4 shadow-butter space-y-2.5">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-espresso-700">
                    Quick Sample Templates
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {(
                      [
                        { id: "g1_filipino", label: "G1 Filipino" },
                        { id: "k2_filipino", label: "K2 Filipino" },
                        { id: "k2_language", label: "K2 Language" },
                        { id: "k2_science", label: "K2 Science" },
                        { id: "k2_math", label: "K2 Math" },
                        { id: "k2_rve", label: "K2 RVE" },
                      ] as const
                    ).map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => handleLoadSample(s.id)}
                        disabled={isGenerating}
                        className="px-3 py-1.5 rounded-full text-xs font-semibold bg-butter-100 hover:bg-butter-200 text-espresso-900 border border-borderMuted transition-colors min-h-[34px]"
                      >
                        {s.label}
                      </button>
                    ))}
                  </div>
                </div>
              </section>

              {/* Right Pane: Live Lesson Plan Preview & Editor */}
              <section
                className={`${
                  activeTab === "plan"
                    ? "block md:col-span-7 lg:col-span-8"
                    : "hidden md:block md:col-span-7 lg:col-span-8"
                }`}
              >
                {currentPlan ? (
                  <LessonPlanPreview
                    plan={currentPlan}
                    profile={profile}
                    onUpdatePlan={handleUpdateCurrentPlan}
                    attachedImages={images}
                    onOpenSettings={() => setIsSettingsOpen(true)}
                    externalOpenSlidesToken={slidesOpenToken}
                  />
                ) : (
                  <div className="rounded-3xl bg-butter-100/60 border border-dashed border-butter-400 p-8 sm:p-14 text-center space-y-5">
                    <div className="w-14 h-14 mx-auto rounded-2xl bg-butter-200 border border-butter-300 flex items-center justify-center text-espresso-900">
                      <BookOpen className="w-7 h-7" />
                    </div>
                    <div className="max-w-md mx-auto space-y-2">
                      <h2 className="font-display text-2xl font-semibold text-espresso-900">
                        Your lesson plan canvas appears here
                      </h2>
                      <p className="text-sm text-espresso-600 leading-relaxed">
                        Snap textbook pages on the left or tap a sample template below to preview, edit, generate SlideBot decks, and export ready Word (.docx) files.
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
                      <button
                        type="button"
                        onClick={() => handleLoadSample("g1_filipino")}
                        className="px-4 py-2.5 rounded-2xl bg-espresso-900 text-canvas text-xs font-semibold min-h-[42px]"
                      >
                        Load Grade 1 Filipino Sample
                      </button>
                      <button
                        type="button"
                        onClick={() => handleLoadSample("k2_language")}
                        className="px-4 py-2.5 rounded-2xl bg-butter-400 text-espresso-900 text-xs font-semibold min-h-[42px]"
                      >
                        Load Kinder 2 Language Sample
                      </button>
                    </div>
                  </div>
                )}
              </section>
            </div>
          )}
        </main>
      </div>

      {/* Mobile Sticky Generate Bar (only on Create tab) */}
      {activeTab === "create" && (
        <div className="no-print md:hidden fixed bottom-[calc(4.4rem+env(safe-area-inset-bottom))] left-0 right-0 z-30 px-4 pointer-events-none">
          <div className="max-w-lg mx-auto pointer-events-auto">
            <button
              type="button"
              onClick={handlePrimaryGenerate}
              disabled={isGenerating || isAnalyzing}
              className="w-full py-3.5 px-5 rounded-2xl bg-butter-400 hover:bg-butter-300 text-espresso-900 font-semibold text-sm shadow-honey border border-butter-500/40 flex items-center justify-center gap-2 transition-all active:scale-[0.98] disabled:opacity-60 min-h-[50px]"
            >
              {isGenerating || isAnalyzing ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>{progressStatus || "Creating Lesson Plan..."}</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  <span>Generate Lesson Plan</span>
                </>
              )}
            </button>
          </div>
        </div>
      )}

      {/* Mobile Bottom Tab Bar (iPhone & Android Phones) */}
      <nav className="no-print md:hidden fixed bottom-0 left-0 right-0 z-40 bg-butter-100/95 backdrop-blur-xl border-t border-borderMuted pb-safe">
        <div className="grid grid-cols-4 gap-1 px-2 pt-1.5 pb-1">
          <button
            type="button"
            onClick={() => setActiveTab("create")}
            className={`py-2 rounded-2xl flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold min-h-[48px] transition-colors ${
              activeTab === "create"
                ? "bg-butter-400 text-espresso-900"
                : "text-espresso-600"
            }`}
          >
            <PlusCircle className="w-5 h-5" />
            <span>Create</span>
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
            onClick={handleOpenSlidesTab}
            className="py-2 rounded-2xl flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold min-h-[48px] text-espresso-600 hover:bg-butter-200/60 transition-colors"
          >
            <Presentation className="w-5 h-5" />
            <span>Slides</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("history")}
            className={`py-2 rounded-2xl flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold min-h-[48px] transition-colors ${
              activeTab === "history"
                ? "bg-butter-400 text-espresso-900"
                : "text-espresso-600"
            }`}
          >
            <History className="w-5 h-5" />
            <span>History</span>
          </button>
        </div>
      </nav>

      {/* Modals & Drawers */}
      <SettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        profile={profile}
        onSaveProfile={handleSaveProfile}
      />

      <HistoryDrawer
        isOpen={isHistoryOpen}
        onClose={() => setIsHistoryOpen(false)}
        items={historyItems}
        onSelectPlan={(plan) => {
          setCurrentPlan(plan);
          setActiveTab("plan");
        }}
        onDeleteItem={handleDeleteHistoryItem}
        onClearAll={handleClearHistory}
      />

      {showTabletInstallModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-espresso-900/40 backdrop-blur-xs"
          onClick={() => setShowTabletInstallModal(false)}
        >
          <div
            className="max-w-2xl w-full"
            onClick={(e) => e.stopPropagation()}
          >
            <InstallPromptCard />
          </div>
        </div>
      )}
    </div>
  );
}

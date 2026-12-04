"use client";

import React, { useState, useEffect, useRef } from "react";
import {
  X,
  Send,
  Sparkles,
  Download,
  FileArchive,
  FileText,
  Presentation,
  Settings2,
  Sun,
  Moon,
  Upload,
  Plus,
  Trash2,
  RefreshCw,
  CheckCircle2,
  Loader2,
  Image as ImageIcon,
  Table as TableIcon,
  Wand2,
  ChevronRight,
} from "lucide-react";
import type { LessonPlan, TeacherProfile } from "@/lib/types";
import {
  type SlideBotStage,
  type SlideBotSettings,
  type SlideBotOutlinePage,
  type SlideBotDesignPage,
  type SlideBotGeneratedSlide,
  type PageMaterial,
  type LogoPosition,
  type PageNumberPosition,
  SLIDEBOT_COLOR_SCHEMES,
  SLIDEBOT_FONT_SCHEMES,
  SLIDEBOT_STYLE_PRESETS,
  getDefaultPresetForPlan,
  buildInitialLessonOutline,
  refineOutlineWithAI,
  polishOutlineForStudentsWithAI,
  generateStyleDesignPlan,
  generateSlideBotSlideImage,
  refineSingleSlideWithAI,
  analyzeTemplateDesign,
  downloadSlideBotZip,
  downloadSlideBotPdf,
} from "@/lib/slideBotEngine";
import { exportSlideBotPptx } from "@/lib/shareExport";
import {
  generateBlinkshotImage,
  extractBlinkshotLessonContext,
  sanitizeToWordlessVisualPrompt,
  type BlinkshotStyleSlug,
} from "@/lib/blinkshotGenerator";

interface SlideBotWorkbenchModalProps {
  isOpen: boolean;
  onClose: () => void;
  plan: LessonPlan;
  profile: TeacherProfile;
}

interface ChatMessage {
  role: "assistant" | "user";
  text: string;
}

function readFileAsDataUri(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("Failed to read file"));
    reader.readAsDataURL(file);
  });
}

export const SlideBotWorkbenchModal: React.FC<SlideBotWorkbenchModalProps> = ({
  isOpen,
  onClose,
  plan,
  profile,
}) => {
  const [isDark, setIsDark] = useState(false);
  const [stage, setStage] = useState<SlideBotStage>("outline");
  const [outline, setOutline] = useState<SlideBotOutlinePage[]>([]);
  const [designPlan, setDesignPlan] = useState<SlideBotDesignPage[]>([]);
  const [generatedSlides, setGeneratedSlides] = useState<
    SlideBotGeneratedSlide[]
  >([]);
  const [selectedSlideIdx, setSelectedSlideIdx] = useState(0);

  const defaultPresetKey = getDefaultPresetForPlan(plan);
  const defaultPreset =
    SLIDEBOT_STYLE_PRESETS[defaultPresetKey] ||
    SLIDEBOT_STYLE_PRESETS.storybook;

  const [settings, setSettings] = useState<SlideBotSettings>({
    stylePreset: defaultPreset.id,
    designPrinciples: defaultPreset.principles,
    contentRichness: "default",
    quality: "high",
    colorSchemeId: defaultPreset.colorScheme,
    useCustomColors: false,
    customColors: {
      background: "#FFFDF7",
      primary: "#1C2662",
      secondary: "#DAA050",
      accent: "#BC2424",
      textPrimary: "#0F172A",
    },
    fontSchemeId: defaultPreset.fontScheme,
    logoDataUri: null,
    logoPosition: "none",
    pageNumberPosition: "bottom-center",
    templateDataUri: null,
    templateAnalysis: null,
  });

  const [pageMaterials, setPageMaterials] = useState<
    Record<number, PageMaterial[]>
  >({});
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [chatInput, setChatInput] = useState("");
  const [fineTuneInput, setFineTuneInput] = useState("");

  const [isBusy, setIsBusy] = useState(false);
  const [busyLabel, setBusyLabel] = useState("");
  const [generatingProgress, setGeneratingProgress] = useState<{
    done: number;
    total: number;
  } | null>(null);
  const [regeneratingSlideIdx, setRegeneratingSlideIdx] = useState<
    number | null
  >(null);
  const [generatingBlinkshotIdx, setGeneratingBlinkshotIdx] = useState<
    number | null
  >(null);

  const [showAdvancedModal, setShowAdvancedModal] = useState(false);
  const [materialModalPage, setMaterialModalPage] = useState<number | null>(
    null
  );
  const [tableDraftText, setTableDraftText] = useState("");
  const [tableDraftDesc, setTableDraftDesc] = useState("");

  const templateInputRef = useRef<HTMLInputElement | null>(null);
  const logoInputRef = useRef<HTMLInputElement | null>(null);
  const slideImageMatRef = useRef<HTMLInputElement | null>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const hasEditedOutlineRef = useRef(false);

  useEffect(() => {
    let cancelled = false;
    if (isOpen) {
      hasEditedOutlineRef.current = false;
      const presetKey = getDefaultPresetForPlan(plan);
      const preset =
        SLIDEBOT_STYLE_PRESETS[presetKey] || SLIDEBOT_STYLE_PRESETS.storybook;
      const initialOutline = buildInitialLessonOutline(plan, profile);

      setStage("outline");
      setOutline(initialOutline);
      setDesignPlan([]);
      setGeneratedSlides([]);
      setSelectedSlideIdx(0);
      setPageMaterials({});
      setSettings((prev) => ({
        ...prev,
        stylePreset: preset.id,
        designPrinciples: preset.principles,
        colorSchemeId: preset.colorScheme,
        fontSchemeId: preset.fontScheme,
      }));

      const lessonTitle =
        plan.templateType === "matatag"
          ? plan.subjectMatter.paksa
          : plan.subjectMatter.lesson;
      const lessonCtx = extractBlinkshotLessonContext(plan);
      setMessages([
        {
          role: "assistant",
          text: `SlideBot AI Workbench ready! I prepared a student-facing ${initialOutline.length}-slide classroom presentation for "${lessonTitle}"${
            lessonCtx.hasStory
              ? " (with Story slides & storybook visuals)"
              : " (focused on student-friendly lesson concepts & activities)"
          }. Polishing slides for class presentation...`,
        },
      ]);

      polishOutlineForStudentsWithAI(
        initialOutline,
        plan,
        profile.geminiApiKey
      )
        .then((polished) => {
          if (cancelled || hasEditedOutlineRef.current) return;
          setOutline(polished);
          setMessages((prev) =>
            prev.map((m, idx) =>
              idx === 0 && m.role === "assistant"
                ? {
                    ...m,
                    text: `SlideBot AI Workbench ready! All ${polished.length} slides for "${lessonTitle}" are written directly for your students — no teacher-script notes. Edit any slide or click "Generate Slides Now".`,
                  }
                : m
            )
          );
        })
        .catch(() => {
          // Deterministic student-facing outline is already loaded
        });
    }
    return () => {
      cancelled = true;
    };
  }, [isOpen, plan, profile]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  if (!isOpen) return null;

  const pushMsg = (role: "assistant" | "user", text: string) => {
    setMessages((prev) => [...prev, { role, text }]);
  };

  const handleSelectPreset = (presetId: string) => {
    const p = SLIDEBOT_STYLE_PRESETS[presetId];
    if (!p) return;
    setSettings((prev) => ({
      ...prev,
      stylePreset: p.id,
      designPrinciples: p.principles,
      colorSchemeId: p.colorScheme,
      fontSchemeId: p.fontScheme,
    }));
  };

  const handleUploadTemplateImage = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!/^image\/(png|jpeg|jpg|webp|gif)$/i.test(file.type)) {
      alert("Please upload a PNG, JPG, WebP, or GIF template image.");
      return;
    }
    setIsBusy(true);
    setBusyLabel("Analyzing master template style with Gemini Vision...");
    try {
      const uri = await readFileAsDataUri(file);
      const analysis = await analyzeTemplateDesign(uri, profile.geminiApiKey);
      setSettings((prev) => ({
        ...prev,
        stylePreset: "custom",
        templateDataUri: uri,
        templateAnalysis: analysis,
      }));
      pushMsg(
        "assistant",
        analysis?.style_summary
          ? `Master Template analyzed and applied: ${analysis.style_summary}`
          : "Master Template image uploaded and applied to slide backgrounds."
      );
    } finally {
      setIsBusy(false);
      setBusyLabel("");
      e.target.value = "";
    }
  };

  const handleUploadLogo = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const uri = await readFileAsDataUri(file);
    setSettings((prev) => ({ ...prev, logoDataUri: uri }));
    e.target.value = "";
  };

  const handleUploadSlideMaterialImage = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file || materialModalPage === null) return;
    const uri = await readFileAsDataUri(file);
    const mat: PageMaterial = {
      id: `mat_${Date.now()}`,
      type: "image",
      filename: file.name,
      description: "Embedded visual material",
      dataUri: uri,
    };
    setPageMaterials((prev) => ({
      ...prev,
      [materialModalPage]: [...(prev[materialModalPage] || []), mat],
    }));
    setMaterialModalPage(null);
    e.target.value = "";
  };

  const handleAddTableMaterial = () => {
    if (materialModalPage === null || !tableDraftText.trim()) return;
    const mat: PageMaterial = {
      id: `tbl_${Date.now()}`,
      type: "table",
      filename: tableDraftDesc.trim() || "Data Table",
      description: tableDraftDesc.trim(),
      tableText: tableDraftText.trim(),
    };
    setPageMaterials((prev) => ({
      ...prev,
      [materialModalPage]: [...(prev[materialModalPage] || []), mat],
    }));
    setTableDraftText("");
    setTableDraftDesc("");
    setMaterialModalPage(null);
  };

  const handleBuildDesignPlan = async () => {
    setIsBusy(true);
    setBusyLabel("Generating SlideBot visual design plan...");
    try {
      const dp = await generateStyleDesignPlan(
        outline,
        settings,
        plan,
        undefined,
        profile.geminiApiKey
      );
      setDesignPlan(dp);
      setStage("style");
      pushMsg(
        "assistant",
        `Visual Design Plan ready for all ${dp.length} slides. Review the layout concepts on the right or click "Render All Slides" to generate the presentation.`
      );
    } finally {
      setIsBusy(false);
      setBusyLabel("");
    }
  };

  const handleGenerateAllSlides = async (
    customDesignPages?: SlideBotDesignPage[]
  ) => {
    setIsBusy(true);
    setBusyLabel("Preparing visual design & rendering 16:9 slides...");
    try {
      let pagesToRender = customDesignPages || designPlan;
      if (pagesToRender.length === 0) {
        pagesToRender = await generateStyleDesignPlan(
          outline,
          settings,
          plan,
          undefined,
          profile.geminiApiKey
        );
        setDesignPlan(pagesToRender);
      }

      setStage("generate");
      setGeneratedSlides([]);
      setGeneratingProgress({ done: 0, total: pagesToRender.length });

      const built: SlideBotGeneratedSlide[] = [];
      for (let i = 0; i < pagesToRender.length; i++) {
        setBusyLabel(
          `Rendering Slide ${i + 1} of ${pagesToRender.length}: ${pagesToRender[i].title}...`
        );
        const slideImg = await generateSlideBotSlideImage(
          pagesToRender[i],
          pagesToRender.length,
          settings,
          plan.generatedIllustrationUrl,
          pageMaterials[i] || [],
          profile.geminiApiKey
        );
        built.push(slideImg);
        setGeneratedSlides([...built]);
        setSelectedSlideIdx(i);
        setGeneratingProgress({ done: i + 1, total: pagesToRender.length });
      }

      setStage("complete");
      setSelectedSlideIdx(0);
      pushMsg(
        "assistant",
        `All ${built.length} slides generated! Click any slide thumbnail to inspect or fine-tune it, or export as Editable .pptx, .pdf, or .zip below.`
      );
    } finally {
      setIsBusy(false);
      setBusyLabel("");
      setGeneratingProgress(null);
    }
  };

  const handleChatSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = chatInput.trim();
    if (!text || isBusy) return;
    setChatInput("");
    pushMsg("user", text);

    setIsBusy(true);
    try {
      if (stage === "outline") {
        setBusyLabel("SlideBot AI is refining your slide outline...");
        const updated = await refineOutlineWithAI(
          outline,
          text,
          plan,
          undefined,
          profile.geminiApiKey
        );
        setOutline(updated);
        hasEditedOutlineRef.current = true;
        pushMsg(
          "assistant",
          `Updated the ${updated.length}-slide outline based on your feedback.`
        );
      } else if (stage === "style") {
        setBusyLabel("SlideBot AI is updating the visual design plan...");
        const updatedDp = await generateStyleDesignPlan(
          outline,
          settings,
          plan,
          text,
          profile.geminiApiKey
        );
        setDesignPlan(updatedDp);
        pushMsg("assistant", "Updated the per-slide visual design concepts.");
      } else {
        setBusyLabel(
          `Fine-tuning Slide ${selectedSlideIdx + 1} based on your request...`
        );
        const targetDesign = designPlan[selectedSlideIdx];
        if (targetDesign) {
          const { updatedDesign, updatedSlide } = await refineSingleSlideWithAI(
            targetDesign,
            text,
            designPlan.length,
            settings,
            plan.generatedIllustrationUrl,
            pageMaterials[selectedSlideIdx] || [],
            profile.geminiApiKey
          );
          setDesignPlan((prev) =>
            prev.map((d, idx) =>
              idx === selectedSlideIdx ? updatedDesign : d
            )
          );
          setGeneratedSlides((prev) =>
            prev.map((s, idx) => (idx === selectedSlideIdx ? updatedSlide : s))
          );
          pushMsg(
            "assistant",
            `Slide ${selectedSlideIdx + 1} ("${updatedDesign.title}") has been fine-tuned and re-rendered.`
          );
        }
      }
    } finally {
      setIsBusy(false);
      setBusyLabel("");
    }
  };

  const handleFineTuneCurrentSlide = async () => {
    const feedback = fineTuneInput.trim();
    if (!feedback || isBusy || !designPlan[selectedSlideIdx]) return;
    setFineTuneInput("");
    setRegeneratingSlideIdx(selectedSlideIdx);
    try {
      const { updatedDesign, updatedSlide } = await refineSingleSlideWithAI(
        designPlan[selectedSlideIdx],
        feedback,
        designPlan.length,
        settings,
        plan.generatedIllustrationUrl,
        pageMaterials[selectedSlideIdx] || [],
        profile.geminiApiKey
      );
      setDesignPlan((prev) =>
        prev.map((d, idx) => (idx === selectedSlideIdx ? updatedDesign : d))
      );
      setGeneratedSlides((prev) =>
        prev.map((s, idx) => (idx === selectedSlideIdx ? updatedSlide : s))
      );
      pushMsg(
        "assistant",
        `Fine-tuned Slide ${selectedSlideIdx + 1}: "${updatedDesign.title}".`
      );
    } finally {
      setRegeneratingSlideIdx(null);
    }
  };

  const handleRegenerateSingleSlide = async (idx: number) => {
    if (!designPlan[idx] || regeneratingSlideIdx !== null) return;
    setRegeneratingSlideIdx(idx);
    try {
      const fresh = await generateSlideBotSlideImage(
        designPlan[idx],
        designPlan.length,
        settings,
        plan.generatedIllustrationUrl,
        pageMaterials[idx] || [],
        profile.geminiApiKey
      );
      setGeneratedSlides((prev) => prev.map((s, i) => (i === idx ? fresh : s)));
    } finally {
      setRegeneratingSlideIdx(null);
    }
  };

  const handleGenerateSlideBlinkshotVisual = async (idx: number) => {
    if (generatingBlinkshotIdx !== null || regeneratingSlideIdx !== null) return;

    const outlineSlide = outline[idx];
    const designSlide = designPlan[idx];
    const slideTitle =
      designSlide?.title || outlineSlide?.title || "Classroom Scene";
    const slideContext = (
      designSlide?.bullets?.join("; ") ||
      outlineSlide?.content?.replace(/\n+/g, "; ") ||
      ""
    )
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 180);
    const styleSlug = (plan.blinkshotStyle as BlinkshotStyleSlug) || "storybook";
    const cleanVisualScene = sanitizeToWordlessVisualPrompt(
      `${slideTitle}, ${slideContext}`
    );
    const prompt = `Happy young Filipino elementary children in a warm sunlit scene showing ${cleanVisualScene}`;

    setGeneratingBlinkshotIdx(idx);
    try {
      const dataUri = await generateBlinkshotImage({
        prompt,
        style: styleSlug,
        iterativeMode: false,
        seed: Math.floor(Math.random() * 980000) + 1,
        apiKey: profile.geminiApiKey,
      });
      if (!dataUri) {
        pushMsg(
          "assistant",
          `FLUX.1-schnell is temporarily busy for Slide ${idx + 1}. Click "BlinkShot Visual" again in a moment to retry.`
        );
        return;
      }

      const mat: PageMaterial = {
        id: `blinkshot_${Date.now()}`,
        type: "image",
        filename: `BlinkShot_Slide_${idx + 1}.jpg`,
        description: `BlinkShot visual for ${slideTitle}`,
        dataUri,
      };
      const nextMats = [
        ...(pageMaterials[idx] || []).filter(
          (m) => !m.id.startsWith("blinkshot_")
        ),
        mat,
      ];
      setPageMaterials((prev) => ({
        ...prev,
        [idx]: nextMats,
      }));

      if (designPlan[idx] && generatedSlides[idx]) {
        setRegeneratingSlideIdx(idx);
        const fresh = await generateSlideBotSlideImage(
          designPlan[idx],
          designPlan.length,
          settings,
          plan.generatedIllustrationUrl,
          nextMats,
          profile.geminiApiKey
        );
        setGeneratedSlides((prev) =>
          prev.map((s, i) => (i === idx ? fresh : s))
        );
      }

      pushMsg(
        "assistant",
        `Generated and embedded a fresh BlinkShot visual on Slide ${idx + 1} ("${slideTitle}").`
      );
    } finally {
      setGeneratingBlinkshotIdx(null);
      setRegeneratingSlideIdx(null);
    }
  };

  const bgMain = isDark
    ? "bg-slate-950 text-slate-100 border-slate-800"
    : "bg-white text-stone-900 border-stone-200";
  const bgSub = isDark
    ? "bg-slate-900 border-slate-800"
    : "bg-stone-50 border-stone-200";
  const bgCard = isDark
    ? "bg-slate-900/90 border-slate-800 text-slate-100"
    : "bg-white border-stone-200 text-stone-900";

  const activeGenerated = generatedSlides[selectedSlideIdx];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-xs p-2 sm:p-5">
      <div
        className={`w-full max-w-7xl h-[93vh] rounded-3xl shadow-2xl border flex flex-col overflow-hidden ${bgMain}`}
      >
        {/* Top Gradient Bar */}
        <div className="h-1 w-full bg-gradient-to-r from-blue-600 via-violet-600 to-cyan-500 shrink-0" />

        {/* Workbench Header */}
        <div
          className={`px-5 py-3.5 border-b flex flex-wrap items-center justify-between gap-3 shrink-0 ${bgSub}`}
        >
          <div className="flex items-center space-x-3">
            {/* SlideBot AI Neural SVG Emblem */}
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-600 to-violet-600 text-white flex items-center justify-center shadow-sm">
              <Presentation className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <h2 className="text-base sm:text-lg font-bold tracking-tight">
                  SlideBot AI 2.0 Workbench
                </h2>
                <span className="px-2 py-0.5 text-[10px] font-semibold rounded-full bg-blue-600/15 text-blue-600 dark:text-blue-400">
                  Integrated Studio
                </span>
              </div>
              <p className="text-xs opacity-65">
                AI Outline &bull; Master Template Cloning &bull; Per-Slide Fine-Tuning &bull; PPTX / PDF / ZIP
              </p>
            </div>
          </div>

          {/* Stage Stepper */}
          <div className="hidden md:flex items-center space-x-1.5 text-xs font-medium">
            {(
              [
                { id: "outline", label: "1. Outline & Materials" },
                { id: "style", label: "2. Design Plan" },
                { id: "complete", label: "3. Slides & Fine-Tune" },
              ] as const
            ).map((st, i) => {
              const isCurrent =
                stage === st.id ||
                (st.id === "complete" && stage === "generate");
              return (
                <React.Fragment key={st.id}>
                  {i > 0 && <ChevronRight className="w-3.5 h-3.5 opacity-40" />}
                  <button
                    type="button"
                    onClick={() => {
                      if (st.id === "outline") setStage("outline");
                      else if (st.id === "style" && designPlan.length > 0)
                        setStage("style");
                      else if (
                        st.id === "complete" &&
                        generatedSlides.length > 0
                      )
                        setStage("complete");
                    }}
                    className={`px-3 py-1.5 rounded-xl transition-all cursor-pointer ${
                      isCurrent
                        ? "bg-blue-600 text-white font-semibold shadow-xs"
                        : "opacity-65 hover:opacity-100"
                    }`}
                  >
                    {st.label}
                  </button>
                </React.Fragment>
              );
            })}
          </div>

          {/* Header Controls */}
          <div className="flex items-center space-x-2">
            <button
              type="button"
              onClick={() => setShowAdvancedModal(true)}
              className={`inline-flex items-center space-x-1.5 px-3 py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${bgCard}`}
            >
              <Settings2 className="w-3.5 h-3.5 text-blue-600" />
              <span>Colors, Logo &amp; Layout</span>
            </button>

            <button
              type="button"
              onClick={() => setIsDark(!isDark)}
              className={`p-2 rounded-xl border transition-colors cursor-pointer ${bgCard}`}
              title="Toggle Dark / Light Workbench"
            >
              {isDark ? (
                <Sun className="w-4 h-4 text-amber-400" />
              ) : (
                <Moon className="w-4 h-4 text-slate-600" />
              )}
            </button>

            <button
              type="button"
              onClick={onClose}
              disabled={isBusy}
              className="p-2 rounded-xl opacity-70 hover:opacity-100 hover:bg-red-500/10 hover:text-red-500 transition-colors cursor-pointer"
              aria-label="Close SlideBot Workbench"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Main Split Workbench */}
        <div className="flex-1 flex flex-col lg:flex-row overflow-hidden">
          {/* LEFT SIDEBAR: Style Presets, Template Upload & AI Conversational Assistant */}
          <div
            className={`w-full lg:w-88 xl:w-96 border-b lg:border-b-0 lg:border-r flex flex-col shrink-0 overflow-hidden ${bgSub}`}
          >
            {/* Style Presets & Master Template Bar */}
            <div className="p-3.5 border-b border-inherit space-y-2.5 overflow-y-auto max-h-64">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider opacity-60">
                  SlideBot Style Presets
                </span>
                <button
                  type="button"
                  onClick={() => templateInputRef.current?.click()}
                  className="inline-flex items-center space-x-1 text-[11px] font-semibold text-blue-600 hover:underline cursor-pointer"
                >
                  <Upload className="w-3 h-3" />
                  <span>
                    {settings.templateDataUri
                      ? "Change Template Image"
                      : "Upload Template Image"}
                  </span>
                </button>
                <input
                  ref={templateInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  onChange={handleUploadTemplateImage}
                  className="hidden"
                />
              </div>

              {settings.templateDataUri && (
                <div className="flex items-center justify-between gap-2 p-2 rounded-xl bg-blue-600/10 border border-blue-500/30 text-xs">
                  <div className="flex items-center space-x-2 min-w-0">
                    <img
                      src={settings.templateDataUri}
                      alt="Master Template"
                      className="w-10 h-6 object-cover rounded border border-blue-400"
                    />
                    <span className="truncate text-[11px] font-medium">
                      Master Template Active
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setSettings((prev) => ({
                        ...prev,
                        templateDataUri: null,
                        templateAnalysis: null,
                      }))
                    }
                    className="text-[11px] text-red-500 hover:underline shrink-0 cursor-pointer"
                  >
                    Clear
                  </button>
                </div>
              )}

              <div className="grid grid-cols-2 gap-2">
                {Object.values(SLIDEBOT_STYLE_PRESETS).map((preset) => {
                  const active = settings.stylePreset === preset.id;
                  const scheme = SLIDEBOT_COLOR_SCHEMES[preset.colorScheme];
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => handleSelectPreset(preset.id)}
                      className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                        active
                          ? "border-blue-600 bg-blue-600/10 ring-1 ring-blue-600"
                          : `${bgCard} opacity-80 hover:opacity-100`
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-xs font-bold truncate">
                          {preset.name}
                        </span>
                      </div>
                      {scheme && (
                        <div className="flex items-center space-x-1">
                          {scheme.colors.slice(0, 3).map((c, idx) => (
                            <span
                              key={idx}
                              className="w-3 h-3 rounded-full border border-black/15"
                              style={{ backgroundColor: c }}
                            />
                          ))}
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* AI Assistant Chat Log */}
            <div className="flex-1 p-3.5 overflow-y-auto space-y-2.5 text-xs">
              {messages.map((m, idx) => (
                <div
                  key={idx}
                  className={`p-3 rounded-2xl leading-relaxed ${
                    m.role === "user"
                      ? "bg-blue-600 text-white ml-6"
                      : `${bgCard} border mr-4`
                  }`}
                >
                  {m.text}
                </div>
              ))}
              {isBusy && (
                <div
                  className={`p-3 rounded-2xl border flex items-center space-x-2 ${bgCard}`}
                >
                  <Loader2 className="w-4 h-4 animate-spin text-blue-600 shrink-0" />
                  <span className="text-xs">{busyLabel || "Working..."}</span>
                </div>
              )}
              <div ref={chatEndRef} />
            </div>

            {/* Chat Input Box */}
            <form
              onSubmit={handleChatSubmit}
              className="p-3 border-t border-inherit flex items-center space-x-2"
            >
              <input
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                disabled={isBusy}
                placeholder={
                  stage === "outline"
                    ? "Ask AI to adjust slides (e.g. 'Make it 6 slides')..."
                    : stage === "style"
                    ? "Ask AI to refine visual layout..."
                    : `Tell AI how to tweak Slide ${selectedSlideIdx + 1}...`
                }
                className={`flex-1 px-3 py-2 rounded-xl text-xs border ${bgCard}`}
              />
              <button
                type="submit"
                disabled={isBusy || !chatInput.trim()}
                className="p-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white disabled:opacity-50 transition-colors cursor-pointer"
                aria-label="Send instruction to SlideBot AI"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </div>

          {/* RIGHT WORKSPACE: Stage-Specific Interactive Canvas */}
          <div className="flex-1 flex flex-col overflow-hidden">
            {/* STAGE 1: EDITABLE OUTLINE & PER-SLIDE MATERIALS */}
            {stage === "outline" && (
              <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm sm:text-base font-bold">
                      Editable Slide Outline ({outline.length} Slides)
                    </h3>
                    <p className="text-xs opacity-65">
                      Edit any slide title or points directly, attach charts/images per slide, then generate your deck.
                    </p>
                  </div>
                  <div className="flex items-center space-x-2">
                    <button
                      type="button"
                      onClick={() => {
                        hasEditedOutlineRef.current = true;
                        setOutline((prev) => [
                          ...prev,
                          {
                            page: prev.length + 1,
                            theme: "Additional Slide",
                            title: "New Classroom Slide",
                            content: "Key point 1\nKey point 2",
                          },
                        ]);
                      }}
                      className={`inline-flex items-center space-x-1 px-3 py-1.5 rounded-xl text-xs font-semibold border cursor-pointer ${bgCard}`}
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add Slide</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleBuildDesignPlan}
                      disabled={isBusy || outline.length === 0}
                      className={`inline-flex items-center space-x-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold border cursor-pointer ${bgCard}`}
                    >
                      <Wand2 className="w-3.5 h-3.5 text-violet-600" />
                      <span>Preview Design Plan</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleGenerateAllSlides()}
                      disabled={isBusy || outline.length === 0}
                      className="inline-flex items-center space-x-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-gradient-to-r from-blue-600 to-violet-600 hover:from-blue-700 hover:to-violet-700 text-white shadow-sm cursor-pointer disabled:opacity-50"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>Generate Slides Now</span>
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 xl:grid-cols-2 gap-3.5">
                  {outline.map((item, idx) => {
                    const mats = pageMaterials[idx] || [];
                    return (
                      <div
                        key={idx}
                        className={`rounded-2xl border p-4 space-y-2.5 shadow-2xs overflow-hidden ${bgCard}`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center space-x-2 min-w-0 flex-1">
                            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-blue-600 text-white shrink-0">
                              Slide {idx + 1}
                            </span>
                            <input
                              type="text"
                              value={item.theme}
                              onChange={(e) => {
                                hasEditedOutlineRef.current = true;
                                setOutline((prev) =>
                                  prev.map((p, i) =>
                                    i === idx
                                      ? { ...p, theme: e.target.value }
                                      : p
                                  )
                                );
                              }}
                              className="text-xs font-semibold bg-transparent border-b border-transparent focus:border-blue-500 px-1 py-0.5 min-w-0 flex-1 truncate"
                            />
                          </div>

                          <div className="flex items-center space-x-1 shrink-0">
                            {idx > 0 && (
                              <button
                                type="button"
                                onClick={() =>
                                  handleGenerateSlideBlinkshotVisual(idx)
                                }
                                disabled={generatingBlinkshotIdx !== null}
                                className="inline-flex items-center space-x-1 px-2 py-1 rounded-lg text-[11px] font-medium bg-amber-500/15 text-amber-700 dark:text-amber-300 hover:bg-amber-500/25 disabled:opacity-50 cursor-pointer"
                                title="Generate a real-time FLUX.1-schnell AI illustration for this slide"
                              >
                                {generatingBlinkshotIdx === idx ? (
                                  <Loader2 className="w-3 h-3 animate-spin" />
                                ) : (
                                  <Sparkles className="w-3 h-3" />
                                )}
                                <span>
                                  {generatingBlinkshotIdx === idx
                                    ? "Generating..."
                                    : "AI Visual"}
                                </span>
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => setMaterialModalPage(idx)}
                              className="inline-flex items-center space-x-1 px-2 py-1 rounded-lg text-[11px] font-medium bg-blue-500/10 text-blue-600 hover:bg-blue-500/20 cursor-pointer"
                              title="Attach an image or data table to this slide"
                            >
                              <ImageIcon className="w-3 h-3" />
                              <span>
                                {mats.length > 0
                                  ? `Materials (${mats.length})`
                                  : "Add Material"}
                              </span>
                            </button>
                            {outline.length > 1 && (
                              <button
                                type="button"
                                onClick={() =>
                                  setOutline((prev) =>
                                    prev
                                      .filter((_, i) => i !== idx)
                                      .map((p, n) => ({ ...p, page: n + 1 }))
                                  )
                                }
                                className="p-1 rounded-lg opacity-50 hover:opacity-100 hover:text-red-500 cursor-pointer"
                                title="Remove slide"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>

                        <input
                          type="text"
                          value={item.title}
                          onChange={(e) => {
                            hasEditedOutlineRef.current = true;
                            setOutline((prev) =>
                              prev.map((p, i) =>
                                i === idx ? { ...p, title: e.target.value } : p
                              )
                            );
                          }}
                          className={`w-full text-sm font-bold px-2.5 py-1.5 rounded-xl border ${bgSub}`}
                        />

                        <textarea
                          rows={3}
                          value={item.content}
                          onChange={(e) => {
                            hasEditedOutlineRef.current = true;
                            setOutline((prev) =>
                              prev.map((p, i) =>
                                i === idx
                                  ? { ...p, content: e.target.value }
                                  : p
                              )
                            );
                          }}
                          className={`w-full text-xs leading-relaxed px-2.5 py-1.5 rounded-xl border ${bgSub}`}
                        />

                        {mats.length > 0 && (
                          <div className="flex flex-wrap gap-1.5 pt-1">
                            {mats.map((m) => (
                              <span
                                key={m.id}
                                className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-md bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-[10px] font-medium"
                              >
                                <span>
                                  {m.type === "image" ? "IMG:" : "TBL:"}{" "}
                                  {m.filename}
                                </span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setPageMaterials((prev) => ({
                                      ...prev,
                                      [idx]: (prev[idx] || []).filter(
                                        (x) => x.id !== m.id
                                      ),
                                    }))
                                  }
                                  className="ml-1 hover:text-red-500 cursor-pointer"
                                >
                                  ×
                                </button>
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* STAGE 2: VISUAL DESIGN PLAN */}
            {stage === "style" && (
              <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm sm:text-base font-bold">
                      SlideBot Visual Design Plan
                    </h3>
                    <p className="text-xs opacity-65">
                      Review the layout architecture for each slide before rendering high-resolution slides.
                    </p>
                  </div>
                  <div className="flex items-center space-x-2">
                    <button
                      type="button"
                      onClick={() => setStage("outline")}
                      className={`px-3 py-2 rounded-xl text-xs font-semibold border cursor-pointer ${bgCard}`}
                    >
                      Back to Outline
                    </button>
                    <button
                      type="button"
                      onClick={() => handleGenerateAllSlides(designPlan)}
                      disabled={isBusy}
                      className="inline-flex items-center space-x-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-gradient-to-r from-blue-600 to-violet-600 text-white shadow-sm cursor-pointer"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>Render All {designPlan.length} Slides</span>
                    </button>
                  </div>
                </div>

                <div className="space-y-3">
                  {designPlan.map((dp) => (
                    <div
                      key={dp.page}
                      className={`rounded-2xl border p-4 space-y-1.5 ${bgCard}`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-blue-600">
                          Slide {dp.page}: {dp.title}
                        </span>
                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-violet-500/15 text-violet-600">
                          Layout: {dp.layoutKind}
                        </span>
                      </div>
                      <p className="text-xs opacity-80">{dp.designConcept}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* STAGE 3: GENERATED SLIDES VIEWER & SINGLE-SLIDE FINE-TUNING */}
            {(stage === "generate" || stage === "complete") && (
              <div className="flex-1 flex flex-col overflow-hidden">
                {generatingProgress && (
                  <div className="px-6 py-2.5 bg-blue-600/10 border-b border-blue-500/20 flex items-center justify-between text-xs">
                    <span className="font-semibold text-blue-600">
                      Generating slide {generatingProgress.done} of{" "}
                      {generatingProgress.total}...
                    </span>
                    <div className="w-48 h-2 rounded-full bg-stone-200 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full bg-blue-600 transition-all"
                        style={{
                          width: `${Math.round(
                            (generatingProgress.done /
                              Math.max(1, generatingProgress.total)) *
                              100
                          )}%`,
                        }}
                      />
                    </div>
                  </div>
                )}

                {/* Main 16:9 Slide Canvas */}
                <div className="flex-1 p-4 sm:p-6 flex flex-col items-center justify-center overflow-y-auto">
                  {activeGenerated ? (
                    <div className="w-full max-w-4xl space-y-3">
                      <div className="relative aspect-[16/9] w-full rounded-2xl overflow-hidden shadow-xl border border-stone-300 dark:border-slate-700 bg-black/5">
                        <img
                          src={activeGenerated.imageDataUri}
                          alt={`Slide ${activeGenerated.page}: ${activeGenerated.title}`}
                          className="w-full h-full object-contain"
                        />
                        {regeneratingSlideIdx === selectedSlideIdx && (
                          <div className="absolute inset-0 bg-black/55 backdrop-blur-xs flex flex-col items-center justify-center text-white space-y-2">
                            <Loader2 className="w-8 h-8 animate-spin" />
                            <span className="text-xs font-semibold">
                              Fine-tuning Slide {selectedSlideIdx + 1}...
                            </span>
                          </div>
                        )}
                      </div>

                      {/* Single-Slide Fine-Tuning Bar */}
                      <div
                        className={`p-2.5 rounded-2xl border flex flex-wrap items-center gap-2 ${bgCard}`}
                      >
                        <span className="text-xs font-bold px-2">
                          Slide {selectedSlideIdx + 1} Fine-Tune:
                        </span>
                        <input
                          type="text"
                          value={fineTuneInput}
                          onChange={(e) => setFineTuneInput(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              handleFineTuneCurrentSlide();
                            }
                          }}
                          placeholder="e.g. 'Shorten the bullets' or 'Change title to Quick Review'..."
                          className={`flex-1 min-w-[200px] px-3 py-1.5 rounded-xl text-xs border ${bgSub}`}
                        />
                        <button
                          type="button"
                          onClick={handleFineTuneCurrentSlide}
                          disabled={
                            !fineTuneInput.trim() ||
                            regeneratingSlideIdx !== null
                          }
                          className="inline-flex items-center space-x-1 px-3 py-1.5 rounded-xl text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white disabled:opacity-50 cursor-pointer"
                        >
                          <Wand2 className="w-3.5 h-3.5" />
                          <span>Apply to Slide</span>
                        </button>
                        {selectedSlideIdx > 0 && (
                          <button
                            type="button"
                            onClick={() =>
                              handleGenerateSlideBlinkshotVisual(
                                selectedSlideIdx
                              )
                            }
                            disabled={
                              generatingBlinkshotIdx !== null ||
                              regeneratingSlideIdx !== null
                            }
                            className="inline-flex items-center space-x-1 px-2.5 py-1.5 rounded-xl text-xs font-semibold bg-amber-500/15 text-amber-700 dark:text-amber-300 hover:bg-amber-500/25 disabled:opacity-50 cursor-pointer"
                            title="Generate a fresh BlinkShot AI visual for this slide"
                          >
                            {generatingBlinkshotIdx === selectedSlideIdx ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Sparkles className="w-3.5 h-3.5" />
                            )}
                            <span>BlinkShot Visual</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            handleRegenerateSingleSlide(selectedSlideIdx)
                          }
                          disabled={regeneratingSlideIdx !== null}
                          className={`inline-flex items-center space-x-1 px-2.5 py-1.5 rounded-xl text-xs font-medium border cursor-pointer ${bgSub}`}
                          title="Re-render this slide"
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                          <span>Re-render</span>
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-col items-center space-y-2 opacity-60">
                      <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
                      <span className="text-xs">Rendering first slide...</span>
                    </div>
                  )}
                </div>

                {/* Bottom Thumbnail Filmstrip */}
                <div
                  className={`px-4 py-2.5 border-t flex items-center space-x-2.5 overflow-x-auto shrink-0 ${bgSub}`}
                >
                  {generatedSlides.map((s, idx) => {
                    const selected = idx === selectedSlideIdx;
                    return (
                      <button
                        key={s.page}
                        type="button"
                        onClick={() => setSelectedSlideIdx(idx)}
                        className={`relative w-32 aspect-[16/9] rounded-xl overflow-hidden border-2 shrink-0 transition-all cursor-pointer ${
                          selected
                            ? "border-blue-600 ring-2 ring-blue-500/40 scale-[1.03]"
                            : "border-transparent opacity-75 hover:opacity-100"
                        }`}
                      >
                        <img
                          src={s.imageDataUri}
                          alt={`Thumbnail ${s.page}`}
                          className="w-full h-full object-cover"
                        />
                        <span className="absolute bottom-1 left-1 px-1.5 py-0.2 rounded bg-black/70 text-white text-[10px] font-bold">
                          {s.page}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Footer Export Toolbar */}
            <div
              className={`px-5 py-3 border-t flex flex-wrap items-center justify-between gap-3 shrink-0 ${bgSub}`}
            >
              <div className="flex items-center space-x-2 text-xs opacity-75">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>
                  16:9 Widescreen &bull; Classroom-Safe (Quiz Answers Hidden) &bull;{" "}
                  {plan.templateType === "matatag" ? "Filipino" : plan.subject}{" "}
                  Aligned
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {generatedSlides.length > 0 && (
                  <>
                    <button
                      type="button"
                      onClick={() => downloadSlideBotZip(generatedSlides, plan)}
                      className={`inline-flex items-center space-x-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold border cursor-pointer ${bgCard}`}
                    >
                      <FileArchive className="w-3.5 h-3.5 text-amber-600" />
                      <span>Download ZIP</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => downloadSlideBotPdf(generatedSlides, plan)}
                      className={`inline-flex items-center space-x-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold border cursor-pointer ${bgCard}`}
                    >
                      <FileText className="w-3.5 h-3.5 text-rose-600" />
                      <span>Download PDF</span>
                    </button>
                  </>
                )}

                <button
                  type="button"
                  onClick={async () => {
                    setIsBusy(true);
                    setBusyLabel("Packaging editable .pptx presentation...");
                    try {
                      const dp =
                        designPlan.length > 0
                          ? designPlan
                          : await generateStyleDesignPlan(
                              outline,
                              settings,
                              plan,
                              undefined,
                              profile.geminiApiKey
                            );
                      await exportSlideBotPptx(
                        dp,
                        settings,
                        plan,
                        profile,
                        pageMaterials,
                        true
                      );
                    } finally {
                      setIsBusy(false);
                      setBusyLabel("");
                    }
                  }}
                  disabled={isBusy || outline.length === 0}
                  className="inline-flex items-center space-x-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs transition-all cursor-pointer disabled:opacity-50"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download Editable .pptx</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Per-Slide Material Upload Modal (Image or Table) */}
      {materialModalPage !== null && (
        <div
          className="fixed inset-0 z-60 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setMaterialModalPage(null)}
        >
          <div
            className={`w-full max-w-md rounded-2xl border p-5 space-y-4 shadow-xl ${bgMain}`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-bold">
                Attach Material to Slide {materialModalPage + 1}
              </h4>
              <button
                type="button"
                onClick={() => setMaterialModalPage(null)}
                className="opacity-60 hover:opacity-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2">
              <button
                type="button"
                onClick={() => slideImageMatRef.current?.click()}
                className="w-full py-3 px-4 rounded-xl border-2 border-dashed border-blue-500/50 hover:bg-blue-500/10 flex items-center justify-center space-x-2 text-xs font-semibold text-blue-600 cursor-pointer"
              >
                <ImageIcon className="w-4 h-4" />
                <span>Upload Picture / Diagram (PNG, JPG, WebP)</span>
              </button>
              <input
                ref={slideImageMatRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={handleUploadSlideMaterialImage}
                className="hidden"
              />
            </div>

            <div className="border-t border-inherit pt-3 space-y-2">
              <div className="flex items-center space-x-1.5 text-xs font-semibold">
                <TableIcon className="w-3.5 h-3.5 text-emerald-600" />
                <span>Or Paste Table Data (CSV / Tab-Separated)</span>
              </div>
              <input
                type="text"
                value={tableDraftDesc}
                onChange={(e) => setTableDraftDesc(e.target.value)}
                placeholder="Table title (optional)"
                className={`w-full px-3 py-1.5 rounded-xl text-xs border ${bgSub}`}
              />
              <textarea
                rows={4}
                value={tableDraftText}
                onChange={(e) => setTableDraftText(e.target.value)}
                placeholder={"Sense Organ, Function\nEyes, Seeing\nEars, Hearing"}
                className={`w-full px-3 py-1.5 rounded-xl text-xs border ${bgSub}`}
              />
              <button
                type="button"
                onClick={handleAddTableMaterial}
                disabled={!tableDraftText.trim()}
                className="w-full py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
              >
                Embed Table on Slide {materialModalPage + 1}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Advanced Color, Font, Logo & Page Number Settings Modal */}
      {showAdvancedModal && (
        <div
          className="fixed inset-0 z-60 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setShowAdvancedModal(false)}
        >
          <div
            className={`w-full max-w-lg rounded-2xl border p-5 space-y-4 shadow-xl max-h-[85vh] overflow-y-auto ${bgMain}`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-bold">
                SlideBot Advanced VI &amp; Layout Settings
              </h4>
              <button
                type="button"
                onClick={() => setShowAdvancedModal(false)}
                className="opacity-60 hover:opacity-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Color Schemes */}
            <div className="space-y-2">
              <label className="text-xs font-bold block">Color Palette</label>
              <div className="grid grid-cols-2 gap-2">
                {Object.values(SLIDEBOT_COLOR_SCHEMES).map((cs) => (
                  <button
                    key={cs.id}
                    type="button"
                    onClick={() =>
                      setSettings((prev) => ({
                        ...prev,
                        useCustomColors: false,
                        colorSchemeId: cs.id,
                      }))
                    }
                    className={`p-2.5 rounded-xl border text-left flex items-center justify-between cursor-pointer ${
                      !settings.useCustomColors &&
                      settings.colorSchemeId === cs.id
                        ? "border-blue-600 bg-blue-600/10"
                        : bgSub
                    }`}
                  >
                    <span className="text-xs font-medium">{cs.name}</span>
                    <div className="flex space-x-1">
                      {cs.colors.slice(0, 3).map((c, i) => (
                        <span
                          key={i}
                          className="w-3 h-3 rounded-full"
                          style={{ backgroundColor: c }}
                        />
                      ))}
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* Font Scheme */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold block">Typography</label>
              <select
                value={settings.fontSchemeId}
                onChange={(e) =>
                  setSettings((prev) => ({
                    ...prev,
                    fontSchemeId: e.target.value,
                  }))
                }
                className={`w-full px-3 py-2 rounded-xl text-xs border ${bgSub}`}
              >
                {Object.values(SLIDEBOT_FONT_SCHEMES).map((fs) => (
                  <option key={fs.id} value={fs.id}>
                    {fs.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Logo Position & Custom Logo Upload */}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-xs font-bold block">
                  School Crest / Logo Position
                </label>
                <select
                  value={settings.logoPosition}
                  onChange={(e) =>
                    setSettings((prev) => ({
                      ...prev,
                      logoPosition: e.target.value as LogoPosition,
                    }))
                  }
                  className={`w-full px-3 py-2 rounded-xl text-xs border ${bgSub}`}
                >
                  <option value="top-right">Top Right (LCCP Crest Default)</option>
                  <option value="top-left">Top Left</option>
                  <option value="bottom-right">Bottom Right</option>
                  <option value="bottom-left">Bottom Left</option>
                  <option value="none">Hidden</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold block">
                  Page Number Position
                </label>
                <select
                  value={settings.pageNumberPosition}
                  onChange={(e) =>
                    setSettings((prev) => ({
                      ...prev,
                      pageNumberPosition: e.target.value as PageNumberPosition,
                    }))
                  }
                  className={`w-full px-3 py-2 rounded-xl text-xs border ${bgSub}`}
                >
                  <option value="bottom-center">Bottom Center</option>
                  <option value="bottom-right">Bottom Right</option>
                  <option value="bottom-left">Bottom Left</option>
                  <option value="none">Hidden</option>
                </select>
              </div>
            </div>

            <div className="flex items-center justify-between pt-1">
              <button
                type="button"
                onClick={() => logoInputRef.current?.click()}
                className="text-xs font-semibold text-blue-600 hover:underline cursor-pointer"
              >
                {settings.logoDataUri
                  ? "Replace Custom Logo"
                  : "Upload Custom Logo (Optional)"}
              </button>
              <input
                ref={logoInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={handleUploadLogo}
                className="hidden"
              />

              <button
                type="button"
                onClick={() => setShowAdvancedModal(false)}
                className="px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-semibold cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

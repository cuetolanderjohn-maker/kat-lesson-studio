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
  ChevronLeft,
  Palette,
  MessageSquare,
  ListOrdered,
  MoreHorizontal,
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
  const [activePanel, setActivePanel] = useState<
    "slides" | "outline" | "style" | "ai"
  >("slides");
  const [showMoreExports, setShowMoreExports] = useState(false);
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
      setActivePanel("slides");
      setShowMoreExports(false);
      setOutline(initialOutline);
      setDesignPlan([]);
      setGeneratedSlides([]);
      setSelectedSlideIdx(0);
      setPageMaterials({});
      const nextSettings: SlideBotSettings = {
        ...settings,
        stylePreset: preset.id,
        designPrinciples: preset.principles,
        colorSchemeId: preset.colorScheme,
        fontSchemeId: preset.fontScheme,
      };
      setSettings(nextSettings);

      const lessonTitle =
        plan.templateType === "matatag"
          ? plan.subjectMatter.paksa
          : plan.subjectMatter.lesson;
      const lessonCtx = extractBlinkshotLessonContext(plan);
      setMessages([
        {
          role: "assistant",
          text: `Prepared ${initialOutline.length} student-friendly slides for "${lessonTitle}"${
            lessonCtx.hasStory ? " with story visuals" : ""
          }.`,
        },
      ]);

      // Build slides right away so Kat lands directly on the visual 16:9 preview
      (async () => {
        setIsBusy(true);
        setBusyLabel("Creating your 16:9 classroom slides...");
        try {
          let activeOutline = initialOutline;
          try {
            const polished = await polishOutlineForStudentsWithAI(
              initialOutline,
              plan,
              profile.geminiApiKey
            );
            if (!cancelled && !hasEditedOutlineRef.current && polished.length > 0) {
              activeOutline = polished;
              setOutline(polished);
            }
          } catch {
            // keep deterministic outline
          }
          if (cancelled) return;
          const pages = await generateStyleDesignPlan(
            activeOutline,
            nextSettings,
            plan,
            undefined,
            profile.geminiApiKey
          );
          if (cancelled) return;
          setDesignPlan(pages);
          setStage("generate");
          setGeneratingProgress({ done: 0, total: pages.length });
          const built: SlideBotGeneratedSlide[] = [];
          for (let i = 0; i < pages.length; i++) {
            if (cancelled) return;
            const slideImg = await generateSlideBotSlideImage(
              pages[i],
              pages.length,
              nextSettings,
              plan.generatedIllustrationUrl,
              [],
              profile.geminiApiKey
            );
            built.push(slideImg);
            setGeneratedSlides([...built]);
            setGeneratingProgress({ done: i + 1, total: pages.length });
          }
          if (!cancelled) {
            setStage("complete");
            setSelectedSlideIdx(0);
          }
        } finally {
          if (!cancelled) {
            setIsBusy(false);
            setBusyLabel("");
            setGeneratingProgress(null);
          }
        }
      })();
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
      setActivePanel("slides");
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

  const activeGenerated = generatedSlides[selectedSlideIdx];

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-espresso-900/45 backdrop-blur-xs sm:p-4">
      <div className="w-full max-w-5xl h-[94vh] sm:h-[90vh] rounded-t-3xl sm:rounded-3xl shadow-2xl border border-borderMuted bg-canvas text-espresso-900 flex flex-col overflow-hidden pb-safe">
        {/* Clean Buttercream Header */}
        <div className="px-4 sm:px-6 py-3.5 border-b border-borderMuted bg-butter-100/90 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-butter-400 text-espresso-900 flex items-center justify-center shrink-0">
              <Presentation className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-sm sm:text-base font-semibold text-espresso-900 truncate">
                SlideBot Presentation
              </h2>
              <p className="text-[11px] text-espresso-600 truncate">
                {generatedSlides.length > 0
                  ? `${generatedSlides.length} widescreen slides ready`
                  : busyLabel || "Preparing classroom slides..."}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-espresso-700 hover:bg-butter-200 transition-colors min-h-[40px] min-w-[40px] flex items-center justify-center shrink-0"
            aria-label="Close SlideBot"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Clean 4-Tab Bar */}
        <div className="px-4 sm:px-6 py-2.5 border-b border-borderMuted bg-surface shrink-0">
          <div className="grid grid-cols-4 gap-1.5 p-1 rounded-2xl bg-butter-100/75 border border-borderMuted">
            {(
              [
                { id: "slides", label: "Slides", icon: Presentation },
                { id: "style", label: "Style", icon: Palette },
                { id: "ai", label: "AI Tweak", icon: MessageSquare },
                { id: "outline", label: "Outline", icon: ListOrdered },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const active = activePanel === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setActivePanel(tab.id);
                    if (tab.id === "outline") setStage("outline");
                    else if (generatedSlides.length > 0) setStage("complete");
                  }}
                  className={`py-2 px-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-all min-h-[38px] ${
                    active
                      ? "bg-espresso-900 text-canvas shadow-xs"
                      : "text-espresso-700 hover:text-espresso-900"
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Main Scrollable Content Area */}
        <div className="flex-1 min-h-0 overflow-y-auto">
          {/* PANEL 1: SLIDES VIEWER (Default, uncropped 16:9 canvas) */}
          {activePanel === "slides" && (
            <div className="p-4 sm:p-6 space-y-4">
              {generatingProgress && (
                <div className="p-3 rounded-2xl bg-butter-100 border border-butter-300 flex items-center justify-between gap-3 text-xs">
                  <span className="font-semibold text-espresso-900">
                    Rendering slide {generatingProgress.done} of {generatingProgress.total}...
                  </span>
                  <div className="w-28 sm:w-44 h-2 rounded-full bg-surface overflow-hidden border border-borderMuted">
                    <div
                      className="h-full bg-butter-500 transition-all"
                      style={{
                        width: `${Math.round(
                          (generatingProgress.done / Math.max(1, generatingProgress.total)) * 100
                        )}%`,
                      }}
                    />
                  </div>
                </div>
              )}

              {activeGenerated ? (
                <div className="space-y-4 max-w-4xl mx-auto">
                  {/* Full Uncropped 16:9 Slide Canvas */}
                  <div className="relative aspect-[16/9] w-full rounded-2xl overflow-hidden border border-borderMuted shadow-butter bg-surface">
                    <img
                      src={activeGenerated.imageDataUri}
                      alt={`Slide ${activeGenerated.page}: ${activeGenerated.title}`}
                      className="w-full h-full object-contain"
                    />

                    {regeneratingSlideIdx === selectedSlideIdx && (
                      <div className="absolute inset-0 bg-espresso-900/60 backdrop-blur-xs flex flex-col items-center justify-center text-canvas gap-2">
                        <Loader2 className="w-7 h-7 animate-spin text-butter-300" />
                        <span className="text-xs font-semibold">
                          Updating Slide {selectedSlideIdx + 1}...
                        </span>
                      </div>
                    )}

                    {/* Prev / Next Overlay Arrows */}
                    {generatedSlides.length > 1 && (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            setSelectedSlideIdx((i) => Math.max(0, i - 1))
                          }
                          disabled={selectedSlideIdx === 0}
                          className="absolute left-2 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-espresso-900/75 text-canvas flex items-center justify-center disabled:opacity-25 shadow"
                          aria-label="Previous slide"
                        >
                          <ChevronLeft className="w-5 h-5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setSelectedSlideIdx((i) =>
                              Math.min(generatedSlides.length - 1, i + 1)
                            )
                          }
                          disabled={selectedSlideIdx >= generatedSlides.length - 1}
                          className="absolute right-2 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-espresso-900/75 text-canvas flex items-center justify-center disabled:opacity-25 shadow"
                          aria-label="Next slide"
                        >
                          <ChevronRight className="w-5 h-5" />
                        </button>
                      </>
                    )}

                    <div className="absolute bottom-2.5 right-2.5 px-2.5 py-1 rounded-full bg-espresso-900/80 text-canvas text-[11px] font-semibold">
                      {selectedSlideIdx + 1} / {generatedSlides.length}
                    </div>
                  </div>

                  {/* Swipeable Thumbnail Filmstrip */}
                  <div className="flex items-center gap-2.5 overflow-x-auto pb-1">
                    {generatedSlides.map((s, idx) => {
                      const selected = idx === selectedSlideIdx;
                      return (
                        <button
                          key={s.page}
                          type="button"
                          onClick={() => setSelectedSlideIdx(idx)}
                          className={`relative w-28 sm:w-32 aspect-[16/9] rounded-xl overflow-hidden border-2 shrink-0 transition-all cursor-pointer ${
                            selected
                              ? "border-espresso-900 ring-2 ring-butter-400 scale-[1.02]"
                              : "border-borderMuted opacity-75 hover:opacity-100"
                          }`}
                        >
                          <img
                            src={s.imageDataUri}
                            alt={`Slide ${s.page}`}
                            className="w-full h-full object-cover"
                          />
                          <span className="absolute bottom-1 left-1 px-1.5 py-0.5 rounded bg-espresso-900/80 text-canvas text-[10px] font-bold">
                            {s.page}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Quick Actions for Current Slide */}
                  <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-2xl bg-butter-100/70 border border-borderMuted">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-espresso-900 truncate">
                        Slide {selectedSlideIdx + 1}: {activeGenerated.title}
                      </p>
                      <p className="text-[11px] text-espresso-600">
                        16:9 Classroom-Safe (Quiz Answers Hidden)
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setActivePanel("ai")}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-surface border border-borderMuted text-xs font-semibold text-espresso-900 min-h-[38px]"
                      >
                        <Wand2 className="w-3.5 h-3.5 text-butter-600" />
                        <span>Tweak Slide</span>
                      </button>
                      {selectedSlideIdx > 0 && (
                        <button
                          type="button"
                          onClick={() =>
                            handleGenerateSlideBlinkshotVisual(selectedSlideIdx)
                          }
                          disabled={
                            generatingBlinkshotIdx !== null ||
                            regeneratingSlideIdx !== null
                          }
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-butter-200 border border-butter-300 text-xs font-semibold text-espresso-900 min-h-[38px] disabled:opacity-50"
                        >
                          <Sparkles className="w-3.5 h-3.5 text-espresso-900" />
                          <span>New Art</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleRegenerateSingleSlide(selectedSlideIdx)}
                        disabled={regeneratingSlideIdx !== null}
                        className="p-2 rounded-xl bg-surface border border-borderMuted text-espresso-800 min-h-[38px] min-w-[38px] flex items-center justify-center"
                        title="Re-render slide"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="py-20 flex flex-col items-center justify-center text-center gap-3">
                  <Loader2 className="w-8 h-8 animate-spin text-butter-600" />
                  <p className="text-sm font-semibold text-espresso-900">
                    {busyLabel || "Generating your 10 illustrated slides..."}
                  </p>
                </div>
              )}
            </div>
          )}

          {/* PANEL 2: STYLE PRESETS & CUSTOM BRANDING */}
          {activePanel === "style" && (
            <div className="p-4 sm:p-6 space-y-5 max-w-3xl mx-auto">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-display text-base font-semibold text-espresso-900">
                    Choose Slide Theme
                  </h3>
                  <p className="text-xs text-espresso-600">
                    Pick a theme or upload a master template, then apply to your slides.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowAdvancedModal(true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-surface border border-borderMuted text-espresso-900 min-h-[40px]"
                >
                  <Settings2 className="w-3.5 h-3.5 text-butter-600" />
                  <span>Colors, Logo &amp; Font</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {Object.values(SLIDEBOT_STYLE_PRESETS).map((preset) => {
                  const active = settings.stylePreset === preset.id;
                  const scheme = SLIDEBOT_COLOR_SCHEMES[preset.colorScheme];
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => handleSelectPreset(preset.id)}
                      className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer flex items-center justify-between gap-3 min-h-[56px] ${
                        active
                          ? "border-espresso-900 bg-butter-200 shadow-xs"
                          : "border-borderMuted bg-surface hover:bg-butter-50"
                      }`}
                    >
                      <span className="text-xs font-semibold text-espresso-900">
                        {preset.name}
                      </span>
                      {scheme && (
                        <div className="flex items-center gap-1 shrink-0">
                          {scheme.colors.slice(0, 3).map((c, idx) => (
                            <span
                              key={idx}
                              className="w-3.5 h-3.5 rounded-full border border-black/15"
                              style={{ backgroundColor: c }}
                            />
                          ))}
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Optional Template Image Upload */}
              <div className="p-4 rounded-2xl bg-butter-100/70 border border-borderMuted flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold text-espresso-900">
                    Master Template Image (Optional)
                  </p>
                  <p className="text-[11px] text-espresso-600">
                    Match colors &amp; mood from a Canva or PowerPoint slide image.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {settings.templateDataUri && (
                    <button
                      type="button"
                      onClick={() =>
                        setSettings((prev) => ({
                          ...prev,
                          templateDataUri: null,
                          templateAnalysis: null,
                        }))
                      }
                      className="text-xs font-semibold text-blush-600 px-2.5 py-1.5"
                    >
                      Clear
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => templateInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-surface border border-borderMuted text-xs font-semibold text-espresso-900 min-h-[40px]"
                  >
                    <Upload className="w-3.5 h-3.5 text-butter-600" />
                    <span>{settings.templateDataUri ? "Change" : "Upload"}</span>
                  </button>
                  <input
                    ref={templateInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/gif"
                    onChange={handleUploadTemplateImage}
                    className="hidden"
                  />
                </div>
              </div>

              <button
                type="button"
                onClick={() => handleGenerateAllSlides()}
                disabled={isBusy || outline.length === 0}
                className="w-full py-3.5 px-5 rounded-2xl bg-butter-400 hover:bg-butter-300 text-espresso-900 font-semibold text-sm shadow-honey flex items-center justify-center gap-2 min-h-[48px] disabled:opacity-50"
              >
                <Sparkles className="w-4 h-4" />
                <span>Apply Theme &amp; Update Slides</span>
              </button>
            </div>
          )}

          {/* PANEL 3: AI TWEAK CHAT */}
          {activePanel === "ai" && (
            <div className="p-4 sm:p-6 space-y-4 max-w-3xl mx-auto">
              <div className="p-4 rounded-2xl bg-butter-100/80 border border-borderMuted space-y-2.5">
                <p className="text-xs font-bold text-espresso-900">
                  Quick Tweak for Slide {selectedSlideIdx + 1}
                </p>
                <div className="flex gap-2">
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
                    placeholder="e.g. Shorten bullets, make it more playful..."
                    className="flex-1 px-3.5 py-2.5 rounded-xl text-xs bg-surface border border-borderMuted min-h-[44px]"
                  />
                  <button
                    type="button"
                    onClick={async () => {
                      await handleFineTuneCurrentSlide();
                      setActivePanel("slides");
                    }}
                    disabled={!fineTuneInput.trim() || regeneratingSlideIdx !== null}
                    className="px-4 py-2.5 rounded-xl text-xs font-semibold bg-espresso-900 text-canvas disabled:opacity-50 min-h-[44px]"
                  >
                    Apply
                  </button>
                </div>
              </div>

              <div className="space-y-2.5">
                {messages.map((m, idx) => (
                  <div
                    key={idx}
                    className={`p-3.5 rounded-2xl text-xs leading-relaxed ${
                      m.role === "user"
                        ? "bg-espresso-900 text-canvas ml-8"
                        : "bg-surface border border-borderMuted text-espresso-800 mr-8"
                    }`}
                  >
                    {m.text}
                  </div>
                ))}
                <div ref={chatEndRef} />
              </div>

              <form onSubmit={handleChatSubmit} className="flex gap-2 pt-2">
                <input
                  type="text"
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  disabled={isBusy}
                  placeholder={`Ask AI to adjust Slide ${selectedSlideIdx + 1}...`}
                  className="flex-1 px-3.5 py-2.5 rounded-xl text-xs bg-surface border border-borderMuted min-h-[44px]"
                />
                <button
                  type="submit"
                  disabled={isBusy || !chatInput.trim()}
                  className="px-4 py-2.5 rounded-xl bg-butter-400 text-espresso-900 font-semibold disabled:opacity-50 min-h-[44px]"
                  aria-label="Send instruction"
                >
                  <Send className="w-4 h-4" />
                </button>
              </form>
            </div>
          )}

          {/* PANEL 4: OUTLINE EDITOR */}
          {activePanel === "outline" && (
            <div className="p-4 sm:p-6 space-y-4 max-w-4xl mx-auto">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-display text-base font-semibold text-espresso-900">
                    Slide Outline ({outline.length} Slides)
                  </h3>
                  <p className="text-xs text-espresso-600">
                    Edit any slide title or text, then update your slides.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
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
                    className="inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-semibold bg-surface border border-borderMuted min-h-[40px]"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Slide</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleBuildDesignPlan()}
                    disabled={isBusy || outline.length === 0}
                    className="inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-semibold bg-butter-100 border border-borderMuted min-h-[40px]"
                  >
                    <Wand2 className="w-3.5 h-3.5 text-butter-600" />
                    <span>Design Plan</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleGenerateAllSlides()}
                    disabled={isBusy || outline.length === 0}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-butter-400 text-espresso-900 shadow-xs min-h-[40px]"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Update Slides</span>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {outline.map((item, idx) => {
                  const mats = pageMaterials[idx] || [];
                  return (
                    <div
                      key={idx}
                      className="rounded-2xl border border-borderMuted bg-surface p-4 space-y-2.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-butter-200 text-espresso-900">
                          Slide {idx + 1}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setMaterialModalPage(idx)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-butter-100 text-espresso-900"
                          >
                            <ImageIcon className="w-3 h-3 text-butter-600" />
                            <span>{mats.length > 0 ? `Files (${mats.length})` : "Attach"}</span>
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
                              className="p-1.5 rounded-lg text-espresso-400 hover:text-blush-600"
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
                        className="w-full text-xs font-semibold px-3 py-2 rounded-xl bg-canvas border border-borderMuted"
                      />

                      <textarea
                        rows={3}
                        value={item.content}
                        onChange={(e) => {
                          hasEditedOutlineRef.current = true;
                          setOutline((prev) =>
                            prev.map((p, i) =>
                              i === idx ? { ...p, content: e.target.value } : p
                            )
                          );
                        }}
                        className="w-full text-xs leading-relaxed px-3 py-2 rounded-xl bg-canvas border border-borderMuted"
                      />
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Clean Single-Focus Export Footer */}
        <div className="px-4 sm:px-6 py-3 border-t border-borderMuted bg-butter-100/90 flex items-center justify-between gap-2.5 shrink-0 relative">
          <div className="hidden sm:flex items-center gap-1.5 text-xs text-espresso-700">
            <CheckCircle2 className="w-4 h-4 text-butter-600 shrink-0" />
            <span>Ready to share or save as editable PowerPoint</span>
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
            {generatedSlides.length > 0 && (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setShowMoreExports(!showMoreExports)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-2xl text-xs font-semibold bg-surface border border-borderMuted text-espresso-900 min-h-[44px]"
                >
                  <MoreHorizontal className="w-4 h-4" />
                  <span>PDF / ZIP</span>
                </button>
                {showMoreExports && (
                  <div className="absolute bottom-12 left-0 z-30 w-44 rounded-2xl bg-surface border border-borderMuted shadow-xl p-1.5 space-y-1">
                    <button
                      type="button"
                      onClick={() => {
                        setShowMoreExports(false);
                        downloadSlideBotPdf(generatedSlides, plan);
                      }}
                      className="w-full flex items-center gap-2 px-3 py-2.5 rounded-xl text-xs font-semibold text-espresso-900 hover:bg-butter-100 text-left"
                    >
                      <FileText className="w-3.5 h-3.5 text-blush-600" />
                      <span>Download PDF</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setShowMoreExports(false);
                        downloadSlideBotZip(generatedSlides, plan);
                      }}
                      className="w-full flex items-center gap-2 px-3 py-2.5 rounded-xl text-xs font-semibold text-espresso-900 hover:bg-butter-100 text-left"
                    >
                      <FileArchive className="w-3.5 h-3.5 text-butter-600" />
                      <span>Download ZIP</span>
                    </button>
                  </div>
                )}
              </div>
            )}

            <button
              type="button"
              onClick={async () => {
                setIsBusy(true);
                setBusyLabel("Packaging PowerPoint (.pptx)...");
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
              className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl text-xs sm:text-sm font-semibold bg-espresso-900 hover:bg-espresso-800 text-canvas shadow-xs transition-all cursor-pointer disabled:opacity-50 min-h-[46px]"
            >
              <Download className="w-4 h-4 text-butter-300" />
              <span>Share / Save PowerPoint (.pptx)</span>
            </button>
          </div>
        </div>
      </div>

      {/* Per-Slide Material Upload Modal */}
      {materialModalPage !== null && (
        <div
          className="fixed inset-0 z-60 flex items-center justify-center bg-espresso-900/50 p-4"
          onClick={() => setMaterialModalPage(null)}
        >
          <div
            className="w-full max-w-md rounded-3xl border border-borderMuted bg-canvas p-5 space-y-4 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-bold text-espresso-900">
                Attach Material to Slide {materialModalPage + 1}
              </h4>
              <button
                type="button"
                onClick={() => setMaterialModalPage(null)}
                className="p-1.5 rounded-xl text-espresso-600 hover:bg-butter-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => slideImageMatRef.current?.click()}
              className="w-full py-3 px-4 rounded-2xl border-2 border-dashed border-butter-400 bg-butter-50 hover:bg-butter-100 flex items-center justify-center gap-2 text-xs font-semibold text-espresso-900 cursor-pointer"
            >
              <ImageIcon className="w-4 h-4 text-butter-600" />
              <span>Upload Picture / Diagram</span>
            </button>
            <input
              ref={slideImageMatRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={handleUploadSlideMaterialImage}
              className="hidden"
            />

            <div className="border-t border-borderMuted pt-3 space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-espresso-800">
                <TableIcon className="w-3.5 h-3.5 text-butter-600" />
                <span>Or Paste Table Data (CSV)</span>
              </div>
              <input
                type="text"
                value={tableDraftDesc}
                onChange={(e) => setTableDraftDesc(e.target.value)}
                placeholder="Table title (optional)"
                className="w-full px-3 py-2 rounded-xl text-xs bg-surface border border-borderMuted"
              />
              <textarea
                rows={4}
                value={tableDraftText}
                onChange={(e) => setTableDraftText(e.target.value)}
                placeholder={"Sense Organ, Function\nEyes, Seeing\nEars, Hearing"}
                className="w-full px-3 py-2 rounded-xl text-xs bg-surface border border-borderMuted"
              />
              <button
                type="button"
                onClick={handleAddTableMaterial}
                disabled={!tableDraftText.trim()}
                className="w-full py-2.5 rounded-xl bg-espresso-900 text-canvas text-xs font-semibold disabled:opacity-50"
              >
                Embed Table on Slide {materialModalPage + 1}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Colors, Logo & Font Modal */}
      {showAdvancedModal && (
        <div
          className="fixed inset-0 z-60 flex items-center justify-center bg-espresso-900/50 p-4"
          onClick={() => setShowAdvancedModal(false)}
        >
          <div
            className="w-full max-w-lg rounded-3xl border border-borderMuted bg-canvas p-5 space-y-4 shadow-xl max-h-[85vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-bold text-espresso-900">
                Slide Colors, Logo &amp; Font
              </h4>
              <button
                type="button"
                onClick={() => setShowAdvancedModal(false)}
                className="p-1.5 rounded-xl text-espresso-600 hover:bg-butter-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-bold block text-espresso-800">
                Color Palette
              </label>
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
                      !settings.useCustomColors && settings.colorSchemeId === cs.id
                        ? "border-espresso-900 bg-butter-200"
                        : "border-borderMuted bg-surface"
                    }`}
                  >
                    <span className="text-xs font-medium text-espresso-900">
                      {cs.name}
                    </span>
                    <div className="flex gap-1">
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

            <div className="space-y-1.5">
              <label className="text-xs font-bold block text-espresso-800">
                Typography
              </label>
              <select
                value={settings.fontSchemeId}
                onChange={(e) =>
                  setSettings((prev) => ({
                    ...prev,
                    fontSchemeId: e.target.value,
                  }))
                }
                className="w-full px-3 py-2.5 rounded-xl text-xs bg-surface border border-borderMuted"
              >
                {Object.values(SLIDEBOT_FONT_SCHEMES).map((fs) => (
                  <option key={fs.id} value={fs.id}>
                    {fs.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-xs font-bold block text-espresso-800">
                  School Crest Position
                </label>
                <select
                  value={settings.logoPosition}
                  onChange={(e) =>
                    setSettings((prev) => ({
                      ...prev,
                      logoPosition: e.target.value as LogoPosition,
                    }))
                  }
                  className="w-full px-3 py-2.5 rounded-xl text-xs bg-surface border border-borderMuted"
                >
                  <option value="top-right">Top Right</option>
                  <option value="top-left">Top Left</option>
                  <option value="bottom-right">Bottom Right</option>
                  <option value="bottom-left">Bottom Left</option>
                  <option value="none">Hidden</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold block text-espresso-800">
                  Page Numbers
                </label>
                <select
                  value={settings.pageNumberPosition}
                  onChange={(e) =>
                    setSettings((prev) => ({
                      ...prev,
                      pageNumberPosition: e.target.value as PageNumberPosition,
                    }))
                  }
                  className="w-full px-3 py-2.5 rounded-xl text-xs bg-surface border border-borderMuted"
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
                className="text-xs font-semibold text-espresso-900 underline"
              >
                {settings.logoDataUri ? "Replace Custom Logo" : "Upload Custom Logo"}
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
                className="px-4 py-2 rounded-xl bg-espresso-900 text-canvas text-xs font-semibold"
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

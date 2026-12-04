import PptxGenJS from "pptxgenjs";
import JSZip from "jszip";
import { jsPDF } from "jspdf";
import { saveAs } from "file-saver";
import type { LessonPlan, TeacherProfile } from "./types";
import { LCCP_CREST_BASE64 } from "./schoolLogos";
import { getInternalGeminiKey } from "./sampleData";
import { extractBlinkshotLessonContext } from "./blinkshotGenerator";

export type SlideBotStage =
  | "input"
  | "outline"
  | "style"
  | "generate"
  | "complete";

export type LogoPosition =
  | "top-right"
  | "top-left"
  | "bottom-right"
  | "bottom-left"
  | "none";

export type PageNumberPosition =
  | "bottom-center"
  | "bottom-right"
  | "bottom-left"
  | "none";

export interface SlideBotColorScheme {
  id: string;
  name: string;
  colors: string[];
  background: string;
  primary: string;
  secondary: string;
  accent: string;
  textPrimary: string;
  textSecondary: string;
  cardBg: string;
}

export interface SlideBotFontScheme {
  id: string;
  name: string;
  titleFont: string;
  bodyFont: string;
  sizes: {
    mainTitle: number;
    pageTitle: number;
    body: number;
    caption: number;
  };
}

export interface SlideBotStylePreset {
  id: string;
  name: string;
  colorScheme: string;
  fontScheme: string;
  description: string;
  tags: string[];
  principles: string;
}

export interface TemplateAnalysis {
  colors: {
    background: string;
    primary: string;
    secondary: string;
    accent: string;
    text_primary: string;
    text_secondary: string;
  };
  fonts: {
    title_style: string;
    title_size: string;
    body_style: string;
    body_size: string;
  };
  layout: {
    title_position: string;
    content_area: string;
    has_header: boolean;
    has_footer: boolean;
    has_sidebar: boolean;
  };
  background: {
    type: string;
    description: string;
    has_decorations: boolean;
    decoration_description: string;
  };
  style_summary: string;
}

export interface PageMaterial {
  id: string;
  type: "image" | "table";
  filename: string;
  description: string;
  dataUri?: string;
  tableText?: string;
}

export interface SlideBotOutlinePage {
  page: number;
  theme: string;
  title: string;
  content: string;
  integrations?: Array<{ label: string; text: string; bgColor: string }>;
}

export type SlideLayoutKind =
  | "cover"
  | "split-visual"
  | "numbered-grid"
  | "three-columns"
  | "centered-story"
  | "activity-grid"
  | "starburst-banner"
  | "integration-matrix";

export interface SlideBotDesignPage {
  page: number;
  theme: string;
  title: string;
  bullets: string[];
  layoutKind: SlideLayoutKind;
  designConcept: string;
  prompt: string;
  integrations?: Array<{ label: string; text: string; bgColor: string }>;
}

export interface SlideBotGeneratedSlide {
  page: number;
  theme: string;
  title: string;
  imageDataUri: string;
  source: "gemini-image" | "slidebot-canvas";
  timestamp: number;
}

export interface SlideBotSettings {
  stylePreset: string;
  designPrinciples: string;
  contentRichness: "rich" | "simple" | "default";
  quality: "fast" | "high";
  colorSchemeId: string;
  useCustomColors: boolean;
  customColors: {
    background: string;
    primary: string;
    secondary: string;
    accent: string;
    textPrimary: string;
  };
  fontSchemeId: string;
  logoDataUri: string | null;
  logoPosition: LogoPosition;
  pageNumberPosition: PageNumberPosition;
  templateDataUri: string | null;
  templateAnalysis: TemplateAnalysis | null;
}

export const SLIDEBOT_COLOR_SCHEMES: Record<string, SlideBotColorScheme> = {
  playful: {
    id: "playful",
    name: "Playful Kids Doodle",
    colors: ["#FFCA00", "#9B7EDE", "#EB4E3D", "#F4F7FE"],
    background: "#F4F7FE",
    primary: "#FFCA00",
    secondary: "#9B7EDE",
    accent: "#EB4E3D",
    textPrimary: "#0F0F0F",
    textSecondary: "#2D3748",
    cardBg: "#EBF1FC",
  },
  storybook: {
    id: "storybook",
    name: "Storybook Warmth",
    colors: ["#D97706", "#2E7D32", "#0284C7", "#FFFDF7"],
    background: "#FFFDF7",
    primary: "#D97706",
    secondary: "#2E7D32",
    accent: "#0284C7",
    textPrimary: "#1E293B",
    textSecondary: "#475569",
    cardBg: "#FFFFFF",
  },
  science: {
    id: "science",
    name: "Science Explorer",
    colors: ["#059669", "#0284C7", "#F59E0B", "#F0FDF4"],
    background: "#F0FDF4",
    primary: "#059669",
    secondary: "#0284C7",
    accent: "#F59E0B",
    textPrimary: "#0F172A",
    textSecondary: "#334155",
    cardBg: "#FFFFFF",
  },
  ceibs: {
    id: "ceibs",
    name: "Royal Navy & Gold",
    colors: ["#1C2662", "#DAA050", "#BC2424", "#F8FAFC"],
    background: "#F8FAFC",
    primary: "#1C2662",
    secondary: "#DAA050",
    accent: "#BC2424",
    textPrimary: "#0F172A",
    textSecondary: "#475569",
    cardBg: "#FFFFFF",
  },
  lccp: {
    id: "lccp",
    name: "LCCP Institutional",
    colors: ["#7F1D1D", "#B45309", "#15803D", "#FAF9F6"],
    background: "#FAF9F6",
    primary: "#7F1D1D",
    secondary: "#B45309",
    accent: "#15803D",
    textPrimary: "#1C1917",
    textSecondary: "#57534E",
    cardBg: "#FFFFFF",
  },
  tech: {
    id: "tech",
    name: "Modern Ocean Blue",
    colors: ["#0066CC", "#003366", "#06B6D4", "#F8FAFC"],
    background: "#F8FAFC",
    primary: "#0066CC",
    secondary: "#003366",
    accent: "#06B6D4",
    textPrimary: "#0F172A",
    textSecondary: "#475569",
    cardBg: "#FFFFFF",
  },
  purple: {
    id: "purple",
    name: "Creative Lavender",
    colors: ["#5B21B6", "#7C3AED", "#EC4899", "#FAF5FF"],
    background: "#FAF5FF",
    primary: "#5B21B6",
    secondary: "#7C3AED",
    accent: "#EC4899",
    textPrimary: "#1E1B4B",
    textSecondary: "#4C1D95",
    cardBg: "#FFFFFF",
  },
};

export const SLIDEBOT_FONT_SCHEMES: Record<string, SlideBotFontScheme> = {
  playful: {
    id: "playful",
    name: "Playful Kids Comic (Comic Sans MS + Arial)",
    titleFont: "Comic Sans MS",
    bodyFont: "Arial",
    sizes: { mainTitle: 48, pageTitle: 34, body: 20, caption: 15 },
  },
  classroom: {
    id: "classroom",
    name: "Classroom Clear (Arial)",
    titleFont: "Arial",
    bodyFont: "Arial",
    sizes: { mainTitle: 44, pageTitle: 30, body: 22, caption: 16 },
  },
  modern: {
    id: "modern",
    name: "Modern Clean (Calibri)",
    titleFont: "Calibri",
    bodyFont: "Calibri",
    sizes: { mainTitle: 44, pageTitle: 30, body: 22, caption: 16 },
  },
  classic: {
    id: "classic",
    name: "Editorial Classic (Georgia + Arial)",
    titleFont: "Georgia",
    bodyFont: "Arial",
    sizes: { mainTitle: 42, pageTitle: 28, body: 22, caption: 16 },
  },
};

export const SLIDEBOT_STYLE_PRESETS: Record<string, SlideBotStylePreset> = {
  playful: {
    id: "playful",
    name: "Playful Kids Doodle",
    colorScheme: "playful",
    fontScheme: "playful",
    description:
      "Illustrated kids presentation with bold ink-black doodle cards, yellow/lavender/coral tabs, rainbow cover & starbursts",
    tags: ["Playful Doodle", "Tabbed & Numbered Cards", "Zero Plain Bullets"],
    principles: `- Overall style: Colorful playful illustrated children's presentation on pastel sky-white (#F4F7FE) canvas
- Bold ink-black comic outlines (#0F0F0F) on soft ice-blue (#EBF1FC) rounded cards
- Sunny yellow (#FFCA00), lavender (#9B7EDE), and coral red (#EB4E3D) badges, tabs, rainbows, and starburst doodles
- Every slide uses a distinct visual structure (numbered circle grid, 3-column pill tabs, centered story, 2x2 activity blocks, starburst banner) — never plain bullet lists
- Strictly hide quiz/activity answers on student slides`,
  },
  storybook: {
    id: "storybook",
    name: "Storybook Classroom",
    colorScheme: "storybook",
    fontScheme: "classroom",
    description: "Warm cream background, rounded visual cards, large Kinder 2 & Grade 1 typography",
    tags: ["Warm Cream", "Kid-Friendly", "22pt+ Readability"],
    principles: `- Overall style: Warm elementary storybook presentation with soft cream canvas
- Clear visual hierarchy with rounded cards, numbered badges, and generous whitespace
- Large readable sans-serif text (minimum 22pt body, 30-44pt titles)
- Strictly hide quiz/activity answers on student slides
- Zero clutter or filler labels`,
  },
  science: {
    id: "science",
    name: "Science Discovery",
    colorScheme: "science",
    fontScheme: "classroom",
    description: "Fresh emerald & sky blue discovery layout with structured observation cards",
    tags: ["Discovery", "Visual Diagrams", "Color-Coded Values"],
    principles: `- Overall style: Bright elementary Science discovery deck on soft mint-white canvas
- Structured observation steps, inquiry questions, and clear visual diagrams
- Preserve color-coded integration cards (Laudato Si, Justice & Peace, GAD, LCCP-Care)
- Strictly hide quiz/activity answers on student slides`,
  },
  business: {
    id: "business",
    name: "Academic Minimal",
    colorScheme: "ceibs",
    fontScheme: "modern",
    description: "SlideBot's signature clean white canvas with structured SmartArt-style card frames",
    tags: ["Clean White", "Structured Cards", "High Contrast"],
    principles: `- Overall style: Clean academic minimal style on crisp white background
- Content-first hierarchy using structured SmartArt-style boxes and numbered lists
- Balanced navy and warm gold accents without heavy color blocks
- Strictly hide quiz/activity answers on student slides`,
  },
  custom: {
    id: "custom",
    name: "Custom / Master Template",
    colorScheme: "lccp",
    fontScheme: "classroom",
    description: "Customize design rules or upload your own slide template image for AI style cloning",
    tags: ["Custom Rules", "Template Cloning"],
    principles: `- Follow the selected color palette, LCCP institutional identity, or uploaded Master Template image strictly
- Keep slide text concise (max 5 short points per slide) with 22pt+ classroom readability
- Strictly hide quiz/activity answers on student slides`,
  },
};

const GEMINI_TEXT_MODELS = [
  "gemini-3.5-flash-lite",
  "gemini-flash-lite-latest",
  "gemini-3.1-flash-lite",
  "gemini-3-flash-preview",
  "gemini-flash-latest",
];

const GEMINI_IMAGE_MODELS = [
  "gemini-3-pro-image-preview",
  "gemini-2.5-flash-image",
  "gemini-3.1-flash-image-preview",
];

function resolveApiKey(customKey?: string): string {
  const envKey =
    typeof process !== "undefined"
      ? process.env.NEXT_PUBLIC_GEMINI_API_KEY || process.env.GEMINI_API_KEY
      : undefined;
  return (customKey || envKey || getInternalGeminiKey()).trim();
}

export function stripAnswerHints(text: string): string {
  return text
    .replace(/\(\s*(?:answer|ans|sagot|tamang sagot)\s*[:\-][^)]*\)/gi, "")
    .replace(/\s*[-–—]\s*(?:answer|ans|sagot|tamang sagot)\s*[:\-].*$/i, "")
    .replace(/\s+/g, " ")
    .trim();
}

function cleanLine(text: string, maxLen = 150): string {
  const cleaned = text
    .replace(/^[\-\*•\d]+[\.\)]\s*/, "")
    .replace(/\s+/g, " ")
    .trim();
  if (cleaned.length <= maxLen) return cleaned;
  return cleaned.slice(0, maxLen - 1).trim() + "…";
}

function normalizePageRefsForStudents(text: string, isFilipino: boolean): string {
  const wordPlural = isFilipino ? "Pahina" : "Pages";
  const wordSingle = isFilipino ? "Pahina" : "Page";
  return text
    .replace(/\bpp\.\s*(\d+(?:\s*[-–&]\s*\d+)?)/gi, `${wordPlural} $1`)
    .replace(/\bp\.\s*(\d+(?:\s*[-–&]\s*\d+)?)/gi, `${wordSingle} $1`)
    .replace(/\(\s*(Pages?\s+\d+(?:\s*[-–&]\s*\d+)?)\s*\)/gi, "on $1")
    .replace(/\s+/g, " ")
    .trim();
}

export function splitSentencesSafely(text: string): string[] {
  const protectedDot = "\uE000";
  const masked = text
    .replace(
      /\b(pp|p|e\.g|i\.e|mr|mrs|ms|dr|sr|jr|st|no|vs|fig|vol|ex)\./gi,
      (_m, abbr) => `${abbr}${protectedDot}`
    )
    .replace(/\b([A-Za-z0-9])\.(?=\s)/g, `$1${protectedDot}`);

  return masked
    .split(/(?<=[.?!;])\s+/)
    .map((s) => s.replace(/\uE000/g, ".").trim())
    .filter((s) => s.length > 4);
}

/**
 * Rewrites teacher-plan instructions ("The teacher will show...", "Show and Tell:", "(pp. 133-134)")
 * into warm, clear, student-facing classroom presentation prompts without inventing new facts.
 */
export function toStudentFacingClassroomText(
  raw: string,
  isFilipino: boolean,
  role: "objective" | "warmup" | "concept" | "activity" | "wrapup" = "concept"
): string {
  let text = stripAnswerHints(raw || "")
    .replace(/^[\-\*•\d]+[\.\)]\s*/, "")
    .replace(/\s+/g, " ")
    .trim();

  if (!text) return "";

  text = normalizePageRefsForStudents(text, isFilipino);

  if (isFilipino) {
    text = text
      .replace(
        /^(?:panimula|pagganyak|pagtalakay|pagpapalalim|unang gawain|gawain(?:\s*\d+)?|kuwento|kwento)\s*[:–—-]\s*/i,
        ""
      )
      .replace(
        /^(?:ipapakita|ipapakilala)\s+ng\s+guro\s+(?:sa\s+mga\s+(?:bata|mag-aaral)\s+)?(?:ang\s+)?/i,
        "Tingnan natin ang "
      )
      .replace(
        /^(?:ibabahagi|babasahin|ikukuwento)\s+ng\s+guro\s+(?:ang\s+)?/i,
        "Pakinggan at alamin natin ang "
      )
      .replace(
        /^(?:ipapaliwanag|tatalakayin|itatalakay)\s+ng\s+guro\s+(?:ang\s+|kung\s+)?/i,
        "Pag-aralan natin ang "
      )
      .replace(
        /^(?:tatanungin|gagabayan|ipagagawa|hihikayatin)\s+ng\s+guro\s+(?:ang\s+mga\s+(?:bata|mag-aaral)\s+(?:na\s+|kung\s+)?)?/i,
        "Sagutin at gawin natin: "
      )
      .replace(/\b(?:ang mga mag-aaral|ng mga mag-aaral|ang mga bata|ng mga bata)\b/gi, "tayo")
      .trim();

    if (
      role === "objective" &&
      /^(?:natutukoy|naipakikita|nakikilala|nagagamit|nabibigkas|naisusulat|nasasabi|naiisa-isa)/i.test(
        text
      )
    ) {
      text = `Matututuhan natin: ${text.charAt(0).toLowerCase()}${text.slice(1)}`;
    }
  } else {
    text = text
      .replace(
        /^(?:show\s+and\s+tell|demonstration|practice\s+and\s+drill|play\s*based?(?:\s*\([^)]*\))?|art\s+of\s+questioning|sharing\s+the\s+message|lectio|oratio|contemplatio|communicatio|input\/?\s*deepening|further\s+discussion|worktext\s+activity(?:\s*[a-z](?:\s*(?:&|and)\s*[a-z])?)?|seatwork|review)\s*[:–—-]\s*/i,
        ""
      )
      .replace(/^[A-Z]\.\s+(?=[A-Z])/, "")
      .replace(
        /^the\s+teachers?\s+will\s+(?:show|present)\s+(?:the\s+(?:students|learners|pupils|children)\s+)?(?:pictures?\s+of\s+)?/i,
        "Let's look at "
      )
      .replace(
        /^the\s+teachers?\s+will\s+(?:model|demonstrate)\s+(?:using\s+|how\s+to\s+)?/i,
        "Let's practice "
      )
      .replace(
        /^the\s+teachers?\s+will\s+(?:ask|guide|invite|encourage|lead)\s+(?:the\s+)?(?:students|learners|pupils|children)\s+(?:to\s+|in\s+)?/i,
        "Together, let's "
      )
      .replace(
        /^the\s+teachers?\s+will\s+(?:read|share|tell)\s+/i,
        "Let's listen to "
      )
      .replace(
        /^the\s+teachers?\s+will\s+(?:explain|discuss|talk\s+about)\s+(?:how\s+|that\s+)?/i,
        "Let's discover "
      )
      .replace(
        /^the\s+teachers?\s+will\s+(?:recap|review|remind)\s+(?:the\s+(?:students|learners|pupils|children)\s+)?(?:about\s+|the\s+importance\s+of\s+|that\s+)?/i,
        "Remember: "
      )
      .replace(
        /^the\s+teachers?\s+will\s+pass\s+/i,
        "Let's pass "
      )
      .replace(/^the\s+teachers?\s+will\s+/i, "Together, we will ")
      .replace(
        /^(?:remind|tell|encourage|guide|allow|let|have|ask)\s+(?:the\s+)?(?:students|learners|pupils|children)\s+(?:to\s+|that\s+|how\s+to\s+|in\s+)?/i,
        role === "wrapup" ? "Remember: " : "Let's "
      )
      .replace(/\b(?:the students|the learners|the pupils|the children|learners|students|pupils)\b/gi, "we")
      .replace(/\band invite each child to\b/gi, "and each of us will")
      .replace(/\bfor participating actively\b/gi, "for your great teamwork today")
      .trim();

    if (
      role === "objective" &&
      /^(?:identify|count|match|demonstrate|recognize|describe|show|write|color|trace|explain|name|share|use|observe|appreciate|follow|compare|sort|classify)\b/i.test(
        text
      )
    ) {
      text = `Today we will ${text.charAt(0).toLowerCase()}${text.slice(1)}`;
    } else if (role === "activity" && /^worktext\s+/i.test(text)) {
      text = `Open your ${text.charAt(0).toLowerCase()}${text.slice(1)}`;
    }
  }

  if (!text) return "";
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function parseJsonBlock<T>(raw: string): T | null {
  if (!raw) return null;
  try {
    const fenced = raw.match(/```(?:json)?\s*([\s\S]*?)```/i);
    if (fenced && fenced[1]) {
      return JSON.parse(fenced[1].trim()) as T;
    }
    const firstBrace = raw.indexOf("{");
    const lastBrace = raw.lastIndexOf("}");
    const firstBracket = raw.indexOf("[");
    const lastBracket = raw.lastIndexOf("]");
    if (
      firstBrace !== -1 &&
      lastBrace > firstBrace &&
      (firstBracket === -1 || firstBrace < firstBracket)
    ) {
      return JSON.parse(raw.slice(firstBrace, lastBrace + 1)) as T;
    }
    if (firstBracket !== -1 && lastBracket > firstBracket) {
      return JSON.parse(raw.slice(firstBracket, lastBracket + 1)) as T;
    }
  } catch {
    return null;
  }
  return null;
}

async function callGeminiText(
  prompt: string,
  apiKey: string,
  inlineImage?: { mimeType: string; base64: string }
): Promise<string | null> {
  if (!apiKey) return null;
  const parts: Array<Record<string, unknown>> = [{ text: prompt }];
  if (inlineImage) {
    parts.push({
      inline_data: {
        mime_type: inlineImage.mimeType,
        data: inlineImage.base64,
      },
    });
  }

  for (const model of GEMINI_TEXT_MODELS) {
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: AbortSignal.timeout(15000),
          body: JSON.stringify({
            contents: [{ parts }],
            generationConfig: {
              responseMimeType: "application/json",
              temperature: 0.4,
            },
          }),
        }
      );
      if (!res.ok) continue;
      const data = await res.json();
      const textParts = (data?.candidates?.[0]?.content?.parts || [])
        .map((p: { text?: string }) => p.text || "")
        .join("");
      if (textParts.trim()) return textParts.trim();
    } catch {
      // try next model
    }
  }
  return null;
}

export function getDefaultPresetForPlan(_plan: LessonPlan): string {
  return "playful";
}

export function getEffectiveColorScheme(
  settings: SlideBotSettings
): SlideBotColorScheme {
  if (settings.templateAnalysis?.colors) {
    const c = settings.templateAnalysis.colors;
    return {
      id: "template-analyzed",
      name: "Master Template Palette",
      colors: [c.primary, c.secondary, c.accent, c.background],
      background: c.background || "#FFFFFF",
      primary: c.primary || "#1E3A8A",
      secondary: c.secondary || "#D97706",
      accent: c.accent || "#059669",
      textPrimary: c.text_primary || "#0F172A",
      textSecondary: c.text_secondary || "#475569",
      cardBg: "#FFFFFF",
    };
  }
  if (settings.useCustomColors) {
    const c = settings.customColors;
    return {
      id: "custom",
      name: "Custom Palette",
      colors: [c.primary, c.secondary, c.accent, c.background],
      background: c.background,
      primary: c.primary,
      secondary: c.secondary,
      accent: c.accent,
      textPrimary: c.textPrimary,
      textSecondary: "#475569",
      cardBg: "#FFFFFF",
    };
  }
  return (
    SLIDEBOT_COLOR_SCHEMES[settings.colorSchemeId] ||
    SLIDEBOT_COLOR_SCHEMES.storybook
  );
}

/**
 * Port of SlideBot-AI's `analyze_template_design`:
 * Extracts exact hex palette, typography, layout, and background rules from an uploaded template slide image.
 */
export async function analyzeTemplateDesign(
  imageDataUri: string,
  customApiKey?: string
): Promise<TemplateAnalysis | null> {
  const match = imageDataUri.match(/^data:(image\/[a-zA-Z0-9+.-]+);base64,(.+)$/);
  if (!match) return null;
  const [, mimeType, base64] = match;
  const apiKey = resolveApiKey(customApiKey);

  const prompt = `You are an expert presentation template analyst.
Analyze the attached slide template image and return ONLY valid JSON with this exact schema:
{
  "colors": {
    "background": "#FFFFFF",
    "primary": "#1E3A8A",
    "secondary": "#D97706",
    "accent": "#059669",
    "text_primary": "#0F172A",
    "text_secondary": "#475569"
  },
  "fonts": {
    "title_style": "Bold rounded sans-serif",
    "title_size": "42pt",
    "body_style": "Clean regular sans-serif",
    "body_size": "22pt"
  },
  "layout": {
    "title_position": "Top-left with accent pill",
    "content_area": "Centered rounded cards",
    "has_header": true,
    "has_footer": false,
    "has_sidebar": false
  },
  "background": {
    "type": "illustrated/pastel/solid",
    "description": "Concise description of background",
    "has_decorations": true,
    "decoration_description": "Corner illustrations or borders"
  },
  "style_summary": "One-sentence summary of the overall slide template style"
}`;

  const raw = await callGeminiText(prompt, apiKey, { mimeType, base64 });
  if (!raw) return null;
  return parseJsonBlock<TemplateAnalysis>(raw);
}

/**
 * Instant Lesson Plan -> SlideBot 10-Slide Classroom Standard Outline Mapper
 * Focused strictly on lesson context, story (when present), guide questions, and classroom activities.
 */
export function buildInitialLessonOutline(
  plan: LessonPlan,
  _profile?: TeacherProfile,
  targetPageCount?: number
): SlideBotOutlinePage[] {
  const isFilipino = plan.templateType === "matatag";
  const ctx = extractBlinkshotLessonContext(plan);
  let pages: SlideBotOutlinePage[] = [];

  if (isFilipino) {
    const title = plan.subjectMatter.paksa || "Aralin sa Filipino";
    const wika = plan.subjectMatter.wika?.trim() || "";
    const grade = plan.gradeSection || "Grade 1";
    const allSteps = (plan.procedures?.discussion?.steps || [])
      .map((s) => cleanLine(toStudentFacingClassroomText(s, true, "concept"), 145))
      .filter(Boolean);
    const guideQs = (plan.procedures?.discussion?.guideQuestions || [])
      .map((q) => cleanLine(toStudentFacingClassroomText(q, true, "concept"), 135))
      .filter(Boolean);
    const deepeningQs = (plan.procedures?.discussion?.deepening || [])
      .map((q) => cleanLine(toStudentFacingClassroomText(q, true, "concept"), 135))
      .filter(Boolean);
    const summaryLines = (plan.procedures?.summary || "")
      .split("\n")
      .map((l) => cleanLine(toStudentFacingClassroomText(l, true, "wrapup"), 145))
      .filter(Boolean);
    const formativeLines = (plan.assessment?.formative || "")
      .split("\n")
      .map((l) => cleanLine(toStudentFacingClassroomText(l, true, "activity"), 140))
      .filter(Boolean);
    const summativeLines = (plan.assessment?.summativeItems || [])
      .map((item) => cleanLine(toStudentFacingClassroomText(item, true, "activity"), 140))
      .filter(Boolean);
    const motivationLines = (plan.procedures?.motivation || "")
      .split("\n")
      .map((l) => cleanLine(toStudentFacingClassroomText(l, true, "warmup"), 135))
      .filter(Boolean)
      .slice(0, 4);

    const coverContent = [
      `Asignatura: Filipino • ${grade}`,
      wika ? `Ating Tatalakayin: ${cleanLine(wika, 110)}` : "Maligayang Pagdating sa Klase!",
    ]
      .filter(Boolean)
      .join("\n");

    const objectivesContent =
      (plan.objectives || [])
        .filter(Boolean)
        .slice(0, 4)
        .map((o) => cleanLine(toStudentFacingClassroomText(o, true, "objective"), 140))
        .join("\n") || `Mauunawaan natin ngayon ang aralin tungkol sa ${title}.`;

    const warmUpContent =
      motivationLines.join("\n") || `Pagmasdan natin ang larawan at pag-isipan ang tungkol sa ${title}.`;

    const activity1Content =
      formativeLines.slice(0, 4).join("\n") ||
      allSteps.slice(-2).join("\n") ||
      `Sabay nating gawin ang gawain tungkol sa ${wika || title}.`;

    const summativeTitleLine = plan.assessment?.summativeInstruction
      ? cleanLine(
          toStudentFacingClassroomText(plan.assessment.summativeInstruction.split("\n")[0], true, "activity"),
          85
        )
      : "Oras na para Magsanay!";

    const activity2Content =
      summativeLines.slice(0, 4).join("\n") ||
      `Sagutan natin nang buong husay ang pagsasanay tungkol sa ${wika || title}.`;

    const wrapUpContent =
      [
        ...summaryLines.slice(0, 3),
        plan.assignment
          ? `Gawin sa Bahay: ${cleanLine(toStudentFacingClassroomText(plan.assignment, true, "wrapup"), 130)}`
          : "",
      ]
        .filter(Boolean)
        .join("\n") || `Ibahagi sa pamilya ang natutuhan tungkol sa ${title}!`;

    if (ctx.hasStory) {
      const storySteps = allSteps.filter((s) =>
        /\b(kuwento|kwento|tauhan|pahina|babasahin|binasa|lider|siso)\b/i.test(s)
      );
      const conceptSteps = allSteps.filter(
        (s) => !storySteps.includes(s)
      );

      const storyPart1Lines = [
        ...(storySteps.length > 0 ? storySteps.slice(0, 2) : allSteps.slice(0, 2)),
        ...(plan.illustrationPanels || [])
          .slice(0, 2)
          .map((p) => cleanLine(p, 125)),
      ]
        .filter(Boolean)
        .slice(0, 4);

      const storyPart2Lines = [
        ...storySteps.slice(2, 4),
        ...(guideQs.slice(0, 2)),
        plan.learningCompetencies
          ? cleanLine(plan.learningCompetencies, 135)
          : "",
      ]
        .filter(Boolean)
        .slice(0, 4);

      const contextLines = [
        ...(conceptSteps.length > 0 ? conceptSteps : allSteps.slice(1)),
        ...summaryLines.slice(0, 2),
      ]
        .filter(Boolean)
        .slice(0, 4);

      pages = [
        {
          page: 1,
          theme: "Pabalat ng Aralin",
          title,
          content: coverContent,
        },
        {
          page: 2,
          theme: "Mga Layunin",
          title: "Mga Layunin sa Pagkatuto",
          content: objectivesContent,
        },
        {
          page: 3,
          theme: "Pagganyak",
          title: "Simulan at Pag-isipan Natin!",
          content: warmUpContent,
        },
        {
          page: 4,
          theme: "Unang Bahagi ng Kuwento",
          title: `Kuwento: ${title}`,
          content:
            storyPart1Lines.join("\n") ||
            `Basahin at unawain ang simula at mga tauhan sa kuwentong "${title}".`,
        },
        {
          page: 5,
          theme: "Ikalawang Bahagi ng Kuwento",
          title: "Mahahalagang Pangyayari sa Kuwento",
          content:
            storyPart2Lines.join("\n") ||
            `Talakayin ang mahahalagang pangyayari at aral mula sa kuwentong "${title}".`,
        },
        {
          page: 6,
          theme: "Pagtalakay ng Aralin",
          title: wika ? cleanLine(wika, 85) : "Mahahalagang Konsepto ng Aralin",
          content:
            contextLines.join("\n") ||
            `Pag-aralan ang wastong paggamit ng mga konsepto sa ${title}.`,
        },
        {
          page: 7,
          theme: "Gabay na Tanong",
          title: "Pag-usapan at Sagutin Natin!",
          content:
            [...guideQs, ...deepeningQs].slice(0, 5).join("\n") ||
            `Ano ang mahalagang natutuhan natin mula sa "${title}"?`,
        },
        {
          page: 8,
          theme: "Gawain 1: Pinatnubayang Pagsasanay",
          title: "Unang Gawain sa Klase",
          content: activity1Content,
        },
        {
          page: 9,
          theme: "Gawain 2: Pagsasanay",
          title: summativeTitleLine,
          content: activity2Content,
        },
        {
          page: 10,
          theme: "Paglalahat at Takdang-Aralin",
          title: "Tandaan at Gawin sa Bahay",
          content: wrapUpContent,
        },
      ];
    } else {
      const half = Math.max(1, Math.ceil(allSteps.length / 2));
      const concept1 = allSteps.slice(0, half);
      const concept2 = [
        ...allSteps.slice(half),
        ...summaryLines.slice(0, 2),
      ].slice(0, 4);
      const deepeningContent = [
        ...deepeningQs,
        ...summaryLines.slice(0, 3),
      ]
        .filter(Boolean)
        .slice(0, 4);

      pages = [
        {
          page: 1,
          theme: "Pabalat ng Aralin",
          title,
          content: coverContent,
        },
        {
          page: 2,
          theme: "Mga Layunin",
          title: "Mga Layunin sa Pagkatuto",
          content: objectivesContent,
        },
        {
          page: 3,
          theme: "Pagganyak",
          title: "Simulan at Pag-isipan Natin!",
          content: warmUpContent,
        },
        {
          page: 4,
          theme: "Konsepto ng Aralin 1",
          title: `Pagkilala sa Paksa: ${title}`,
          content:
            concept1.join("\n") ||
            `Talakayin ang unang bahagi ng aralin tungkol sa ${title}.`,
        },
        {
          page: 5,
          theme: "Konsepto ng Aralin 2",
          title: wika ? cleanLine(wika, 85) : "Paliwanag at Mga Halimbawa",
          content:
            concept2.join("\n") ||
            `Pag-aralan ang mga halimbawa para sa ${title}.`,
        },
        {
          page: 6,
          theme: "Pagpapalalim at Halimbawa",
          title: "Paggamit sa Pang-araw-araw na Buhay",
          content:
            deepeningContent.join("\n") ||
            `Magbigay ng sariling pangungusap o halimbawa tungkol sa ${title}.`,
        },
        {
          page: 7,
          theme: "Gabay na Tanong",
          title: "Pag-usapan at Sagutin Natin!",
          content:
            guideQs.slice(0, 5).join("\n") ||
            `Paano natin magagamit nang wasto ang natutuhan sa ${title}?`,
        },
        {
          page: 8,
          theme: "Gawain 1: Pinatnubayang Pagsasanay",
          title: "Unang Gawain sa Klase",
          content: activity1Content,
        },
        {
          page: 9,
          theme: "Gawain 2: Pagsasanay",
          title: summativeTitleLine,
          content: activity2Content,
        },
        {
          page: 10,
          theme: "Paglalahat at Takdang-Aralin",
          title: "Tandaan at Gawin sa Bahay",
          content: wrapUpContent,
        },
      ];
    }
  } else {
    const title =
      plan.subjectMatter?.lesson ||
      plan.adidse?.lessonTitle ||
      `${plan.subject} Lesson`;
    const grade = plan.gradeLevel || "Kinder 2";
    const strategies = plan.procedures?.learningStrategies || [];

    const rawMotivationLines = (plan.procedures?.motivation || "")
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean);

    const warmUpLines: string[] = [];
    const motivationQuestions: string[] = [];
    let inGuideSection = false;
    for (const line of rawMotivationLines) {
      if (/guide questions?\s*:?/i.test(line)) {
        inGuideSection = true;
        continue;
      }
      const studentLine = cleanLine(
        toStudentFacingClassroomText(line, false, "warmup"),
        140
      );
      if (!studentLine) continue;
      if (inGuideSection || /\?$/.test(studentLine)) {
        motivationQuestions.push(studentLine);
      } else {
        warmUpLines.push(studentLine);
      }
    }

    const questionLines: string[] = [];
    for (const s of strategies) {
      for (const q of s.questions || []) {
        const cq = cleanLine(toStudentFacingClassroomText(q, false, "concept"), 140);
        if (cq) questionLines.push(cq);
      }
    }
    for (const mq of motivationQuestions) {
      if (!questionLines.includes(mq)) questionLines.push(mq);
    }
    for (const med of plan.adidse?.meditatio || []) {
      const cm = cleanLine(toStudentFacingClassroomText(med, false, "concept"), 140);
      if (cm && !questionLines.includes(cm)) questionLines.push(cm);
    }

    const cleanStrategyHeading = (rawTitle?: string): string => {
      if (!rawTitle) return "";
      const cleaned = rawTitle
        .replace(
          /^(?:show\s+and\s+tell|demonstration|practice\s+and\s+drill|play\s*based?|art\s+of\s+questioning)/i,
          ""
        )
        .replace(/^\(([^)]+)\)$/, "$1")
        .trim();
      if (!cleaned) return "";
      return cleanLine(cleaned.charAt(0).toUpperCase() + cleaned.slice(1), 75);
    };

    const strategyBlocks = strategies.map((s) => {
      const studentInstr = cleanLine(
        toStudentFacingClassroomText(s.instructions || "", false, "concept"),
        145
      );
      const niceHeading = cleanStrategyHeading(s.title);
      return {
        title: niceHeading,
        line: studentInstr || niceHeading,
        instructions: studentInstr,
      };
    });

    const assessmentItems = (
      plan.assessment?.length ? plan.assessment : plan.adidse?.evaluation || []
    )
      .map((item) => cleanLine(toStudentFacingClassroomText(item, false, "activity"), 145))
      .filter(Boolean);

    const coverContent = `Welcome to Class! • ${plan.subject} (${grade})`;

    const objectivesContent =
      (plan.objectives || [])
        .filter(Boolean)
        .slice(0, 4)
        .map((o) => cleanLine(toStudentFacingClassroomText(o, false, "objective"), 145))
        .join("\n") || `Today we will explore and understand ${title}.`;

    const warmUpContent =
      (warmUpLines.length > 0
        ? warmUpLines
        : rawMotivationLines
            .map((l) => cleanLine(toStudentFacingClassroomText(l, false, "warmup"), 140))
            .filter(Boolean)
      )
        .slice(0, 4)
        .join("\n") || `Let's look around and explore ${title} together!`;

    const guidedActivityLines = [
      ...strategyBlocks
        .map((b) =>
          cleanLine(toStudentFacingClassroomText(b.instructions || b.line, false, "activity"), 145)
        )
        .filter(Boolean)
        .slice(0, 2),
      ...(assessmentItems.length > 2 ? [assessmentItems[0]] : []),
    ]
      .filter(Boolean)
      .slice(0, 4);

    const wrapUpContent =
      [
        plan.closure
          ? cleanLine(toStudentFacingClassroomText(plan.closure, false, "wrapup"), 145)
          : "",
        ...(plan.adidse?.synthesis || [])
          .slice(0, 2)
          .map((s) => cleanLine(toStudentFacingClassroomText(s, false, "wrapup"), 140)),
        plan.assignment
          ? `Take-Home Task: ${cleanLine(toStudentFacingClassroomText(plan.assignment, false, "wrapup"), 135)}`
          : "",
      ]
        .filter(Boolean)
        .slice(0, 4)
        .join("\n") || `Remember what we learned about ${title} today!`;

    if (ctx.hasStory) {
      const storyPart1 = [
        plan.adidse?.lectio
          ? cleanLine(toStudentFacingClassroomText(plan.adidse.lectio, false, "concept"), 145)
          : "",
        strategyBlocks[0]?.instructions || "",
        ...(plan.illustrationPanels || [])
          .slice(0, 2)
          .map((p) => cleanLine(toStudentFacingClassroomText(p, false, "concept"), 135)),
      ]
        .filter(Boolean)
        .slice(0, 4);

      const storyPart2 = [
        plan.adidse?.oratio
          ? cleanLine(toStudentFacingClassroomText(plan.adidse.oratio, false, "concept"), 145)
          : "",
        strategyBlocks[1]?.instructions || "",
        plan.adidse?.inputDeepening
          ? cleanLine(toStudentFacingClassroomText(plan.adidse.inputDeepening, false, "concept"), 145)
          : "",
      ]
        .filter(Boolean)
        .slice(0, 4);

      const lessonContextLines = [
        plan.adidse?.furtherDiscussion
          ? cleanLine(toStudentFacingClassroomText(plan.adidse.furtherDiscussion, false, "concept"), 145)
          : "",
        plan.learningCompetencies
          ? cleanLine(toStudentFacingClassroomText(plan.learningCompetencies, false, "concept"), 145)
          : "",
        ...strategyBlocks.map((b) => b.line),
      ]
        .filter(Boolean)
        .slice(0, 4);

      pages = [
        {
          page: 1,
          theme: "Lesson Cover",
          title,
          content: coverContent,
        },
        {
          page: 2,
          theme: "Learning Objectives",
          title: "What We Will Learn Today",
          content: objectivesContent,
        },
        {
          page: 3,
          theme: "Warm-Up",
          title: "Look, Sing & Wonder!",
          content: warmUpContent,
        },
        {
          page: 4,
          theme: "Story Part 1",
          title: `Story Time: ${title}`,
          content:
            storyPart1.join("\n") ||
            `Let's meet the characters and hear how the story in ${title} begins!`,
        },
        {
          page: 5,
          theme: "Story Part 2",
          title: "What Happened in the Story?",
          content:
            storyPart2.join("\n") ||
            `Let's talk about what happened and the good lesson from ${title}.`,
        },
        {
          page: 6,
          theme: "Lesson Context",
          title: "Key Ideas to Remember",
          content:
            lessonContextLines.join("\n") ||
            `Let's connect the story to how we act kindly every day.`,
        },
        {
          page: 7,
          theme: "Guide Questions",
          title: "Let's Talk & Share Together!",
          content:
            questionLines.slice(0, 5).join("\n") ||
            `Who are the characters in ${title}, and what can we learn from them?`,
        },
        {
          page: 8,
          theme: "Classroom Activity 1",
          title: "Let's Try It Together!",
          content:
            guidedActivityLines.join("\n") ||
            `Let's do our fun class activity together for ${title}.`,
        },
        {
          page: 9,
          theme: "Classroom Activity 2",
          title: "Your Turn to Shine!",
          content:
            assessmentItems.slice(0, 4).join("\n") ||
            `Now let's complete our practice page on ${title}.`,
        },
        {
          page: 10,
          theme: "Wrap-Up & Assignment",
          title: "Remember & Practice at Home",
          content: wrapUpContent,
        },
      ];
    } else {
      const concept1Lines = [
        strategyBlocks[0]?.instructions || strategyBlocks[0]?.line || "",
        plan.learningCompetencies
          ? cleanLine(toStudentFacingClassroomText(plan.learningCompetencies, false, "concept"), 145)
          : "",
      ]
        .filter(Boolean)
        .slice(0, 4);

      const concept2Lines = [
        strategyBlocks[1]?.instructions || strategyBlocks[1]?.line || "",
        ...(plan.objectives || [])
          .slice(0, 2)
          .map((o) => cleanLine(toStudentFacingClassroomText(o, false, "objective"), 140)),
      ]
        .filter(Boolean)
        .slice(0, 4);

      const deepeningLines = [
        strategyBlocks[2]?.instructions || strategyBlocks[2]?.line || "",
        plan.closure
          ? cleanLine(toStudentFacingClassroomText(plan.closure, false, "wrapup"), 145)
          : "",
      ]
        .filter(Boolean)
        .slice(0, 4);

      pages = [
        {
          page: 1,
          theme: "Lesson Cover",
          title,
          content: coverContent,
        },
        {
          page: 2,
          theme: "Learning Objectives",
          title: "What We Will Learn Today",
          content: objectivesContent,
        },
        {
          page: 3,
          theme: "Warm-Up",
          title: "Look, Sing & Wonder!",
          content: warmUpContent,
        },
        {
          page: 4,
          theme: "Lesson Context: Concept 1",
          title: strategyBlocks[0]?.title || `Let's Explore ${title}`,
          content:
            concept1Lines.join("\n") ||
            `Let's explore the main ideas and examples of ${title}.`,
        },
        {
          page: 5,
          theme: "Lesson Context: Concept 2",
          title: strategyBlocks[1]?.title || "Let's Practice Together!",
          content:
            concept2Lines.join("\n") ||
            `Let's look at examples and practice together for ${title}.`,
        },
        {
          page: 6,
          theme: "Deepening & Examples",
          title: strategyBlocks[2]?.title || "Using This Every Day",
          content:
            deepeningLines.join("\n") ||
            `How can we use what we learned about ${title} every day?`,
        },
        {
          page: 7,
          theme: "Guide Questions",
          title: "Let's Think & Share!",
          content:
            questionLines.slice(0, 5).join("\n") ||
            `What did we observe about ${title}?\nHow do we practice this every day?`,
        },
        {
          page: 8,
          theme: "Classroom Activity 1",
          title: "Let's Do It Together!",
          content:
            guidedActivityLines.join("\n") ||
            `Let's join our hands-on class activity for ${title}.`,
        },
        {
          page: 9,
          theme: "Classroom Activity 2",
          title: "Your Turn to Shine!",
          content:
            assessmentItems.slice(0, 4).join("\n") ||
            `Now let's complete our practice sheet on ${title}.`,
        },
        {
          page: 10,
          theme: "Wrap-Up & Assignment",
          title: "Remember & Practice at Home",
          content: wrapUpContent,
        },
      ];
    }
  }

  if (targetPageCount && targetPageCount > 0 && targetPageCount < pages.length) {
    return pages
      .slice(0, targetPageCount)
      .map((p, idx) => ({ ...p, page: idx + 1 }));
  }
  return pages;
}

/**
 * Port of SlideBot-AI's `OUTLINE_PROMPT_TEMPLATE` & `REFINE_OUTLINE_PROMPT`
 */
export async function refineOutlineWithAI(
  currentOutline: SlideBotOutlinePage[],
  feedback: string,
  plan: LessonPlan,
  pageCount?: number,
  customApiKey?: string
): Promise<SlideBotOutlinePage[]> {
  const apiKey = resolveApiKey(customApiKey);
  const isFilipino = plan.templateType === "matatag";
  const ctx = extractBlinkshotLessonContext(plan);
  const langRule = isFilipino
    ? "Write all slide themes, titles, and content in clear, age-appropriate Filipino for Kinder 2 / Grade 1."
    : "Write all slide themes, titles, and content in clear, age-appropriate English for Kinder 2 / Grade 1.";

  const countInstruction = pageCount
    ? `Target slide count: strictly ${pageCount} pages.`
    : `Maintain the 10-slide classroom standard (${currentOutline.length} pages) unless the teacher explicitly asks for a different slide count.`;

  const storyRule = ctx.hasStory
    ? "Because a story exists in this lesson plan, ensure the story scenes and events remain included in the slides."
    : "Focus strictly on the lesson context, concepts, guide questions, and classroom activities.";

  const prompt = `You are SlideBot AI, an expert Kinder 2 & Grade 1 classroom presentation architect.
Update the presentation outline below based on the teacher's feedback.
STRICT RULES:
- ${langRule}
- ${countInstruction}
- ${storyRule}
- Focus strictly on the context and activities within the lesson; do NOT add unnecessary school boilerplate or off-topic filler.
- ZERO emojis anywhere.
- NEVER reveal answers on quiz/activity slides.
- Keep bullet lines concise (max 4-5 lines per slide, separated by \\n).
- Return ONLY valid JSON matching: {"pages":[{"page":1,"theme":"...","title":"...","content":"line 1\\nline 2"}]}

Current Outline:
${JSON.stringify(
  currentOutline.map(({ page, theme, title, content }) => ({
    page,
    theme,
    title,
    content,
  }))
)}

Teacher Feedback / Instructions:
${feedback}`;

  const raw = await callGeminiText(prompt, apiKey);
  const parsed = raw
    ? parseJsonBlock<{ pages: SlideBotOutlinePage[] }>(raw)
    : null;
  if (!parsed?.pages || !Array.isArray(parsed.pages) || parsed.pages.length === 0) {
    return currentOutline;
  }

  return parsed.pages.map((p, idx) => {
    const prev = currentOutline[idx];
    const isQuiz = /quiz|activity|practice|gawain|pagsasanay|pagtataya/i.test(
      `${p.theme} ${p.title}`
    );
    const cleanedContent = String(p.content || "")
      .split("\n")
      .map((line) => (isQuiz ? stripAnswerHints(line) : line.trim()))
      .filter(Boolean)
      .join("\n");
    return {
      page: idx + 1,
      theme: cleanLine(String(p.theme || prev?.theme || `Slide ${idx + 1}`), 60),
      title: cleanLine(String(p.title || prev?.title || `Slide ${idx + 1}`), 90),
      content: cleanedContent || prev?.content || "",
      integrations: prev?.integrations,
    };
  });
}

/**
 * Uses Gemini Text AI to polish the classroom slide outline so every slide reads naturally
 * TO the Kinder 2 / Grade 1 students sitting in class — zero teacher script ("The teacher will..."),
 * zero broken abbreviations, and strictly zero hallucinated facts outside the source lesson plan.
 */
export async function polishOutlineForStudentsWithAI(
  currentOutline: SlideBotOutlinePage[],
  plan: LessonPlan,
  customApiKey?: string
): Promise<SlideBotOutlinePage[]> {
  const apiKey = resolveApiKey(customApiKey);
  if (!apiKey || currentOutline.length === 0) return currentOutline;

  const isFilipino = plan.templateType === "matatag";
  const ctx = extractBlinkshotLessonContext(plan);
  const langRule = isFilipino
    ? "Write all titles and slide lines in warm, simple, student-friendly Filipino (e.g., 'Ngayong araw, matututuhan natin...', 'Tingnan natin...', 'Buksan ang pahina...')."
    : "Write all titles and slide lines in warm, simple, student-friendly English (e.g., 'Today we will learn...', 'Let's look at...', 'Open your worktext to Pages...').";

  const prompt = `You are polishing classroom presentation slides for a teacher presenting on screen to ${ctx.gradeLabel} children.
Transform any stiff lesson-plan notes or teacher instructions ("The teacher will...", "Show and Tell:", "Demonstration:", "Ipapakita ng guro...") into warm, clear, student-facing presentation slides addressed DIRECTLY to the students!

STRICT GROUNDING & ZERO-HALLUCINATION RULES:
1. Keep the exact same slide count (${currentOutline.length} slides) and exact facts, characters, Bible verses, worktext page numbers, and activities from the lesson.
2. NEVER invent new stories, fake examples, new Bible verses, or exercises not already present in the outline.
3. Address the students directly ("Let's...", "We will...", "Look at...", "Can you...", "Your turn:") — NEVER write third-person teacher directions like "The teacher will..." or "Remind the students...".
4. Write complete, short bullet lines (1 to 4 lines per slide, separated by \\n). Never write "pp." — write "Pages" (or "Pahina").
5. ${langRule}
6. ZERO emojis. NEVER reveal quiz/activity answers.
7. Return ONLY valid JSON: {"pages":[{"page":1,"title":"...","content":"line 1\\nline 2"}]}

Lesson Topic: ${ctx.title} (${ctx.subject})
Outline to polish:
${JSON.stringify(
  currentOutline.map(({ page, theme, title, content }) => ({
    page,
    theme,
    title,
    content,
  }))
)}`;

  const raw = await callGeminiText(prompt, apiKey);
  const parsed = raw
    ? parseJsonBlock<{
        pages: Array<{ page?: number; title?: string; content?: string }>;
      }>(raw)
    : null;

  if (!parsed?.pages || !Array.isArray(parsed.pages) || parsed.pages.length === 0) {
    return currentOutline;
  }

  return currentOutline.map((prev, idx) => {
    const match =
      parsed.pages.find((p) => p.page === prev.page) || parsed.pages[idx];
    if (!match) return prev;
    const isQuiz = /quiz|activity|practice|gawain|pagsasanay|pagtataya/i.test(
      `${prev.theme} ${prev.title}`
    );
    const cleanedContent = String(match.content || "")
      .split("\n")
      .map((line) => {
        const base = isQuiz ? stripAnswerHints(line) : line.trim();
        return toStudentFacingClassroomText(
          base,
          isFilipino,
          isQuiz ? "activity" : "concept"
        );
      })
      .filter(Boolean)
      .join("\n");

    return {
      ...prev,
      title: match.title
        ? cleanLine(String(match.title), 90)
        : prev.title,
      content: cleanedContent || prev.content,
    };
  });
}

function inferLayoutKind(
  page: SlideBotOutlinePage,
  index: number,
  total: number
): SlideLayoutKind {
  if (index === 0) return "cover";
  if (page.integrations && page.integrations.length > 0) {
    return "integration-matrix";
  }
  const themeLower = page.theme.toLowerCase();
  const combined = `${page.theme} ${page.title}`.toLowerCase();

  if (
    index === total - 1 ||
    /homework|assignment|takdang|wrap-up|paglalahat/.test(themeLower)
  ) {
    return "starburst-banner";
  }
  if (
    /motivation|pagganyak|warm-up|unang bahagi ng kuwento|story part 1|story time/.test(
      combined
    )
  ) {
    return "split-visual";
  }
  if (/quiz|activity|practice|gawain|pagsasanay|seatwork/.test(themeLower)) {
    return "activity-grid";
  }
  if (/objective|layunin|question|tanong/.test(themeLower)) {
    return "numbered-grid";
  }
  if (
    /ikalawang bahagi ng kuwento|story part 2|konsepto ng aralin 2|concept 2/.test(
      themeLower
    )
  ) {
    return "centered-story";
  }
  return "three-columns";
}

function expandBulletsForCards(bullets: string[], targetCount: number): string[] {
  const clean = bullets.map((b) => b.trim()).filter(Boolean);
  if (clean.length >= targetCount || clean.length === 0) {
    return clean.slice(0, targetCount);
  }
  const expanded: string[] = [];
  for (const item of clean) {
    const sentences = splitSentencesSafely(item);
    if (sentences.length > 1 && clean.length + expanded.length < targetCount + 1) {
      expanded.push(...sentences);
    } else {
      expanded.push(item);
    }
  }
  return expanded.slice(0, targetCount);
}

/**
 * Port of SlideBot-AI's `STYLE_GENERATION_PROMPT` & `REFINE_STYLE_PROMPT`:
 * Generates per-page visual layout concepts and detailed slide design specs.
 */
export async function generateStyleDesignPlan(
  outline: SlideBotOutlinePage[],
  settings: SlideBotSettings,
  plan: LessonPlan,
  feedback?: string,
  customApiKey?: string
): Promise<SlideBotDesignPage[]> {
  const scheme = getEffectiveColorScheme(settings);
  const font =
    SLIDEBOT_FONT_SCHEMES[settings.fontSchemeId] ||
    SLIDEBOT_FONT_SCHEMES.playful;

  const basePages: SlideBotDesignPage[] = outline.map((o, idx) => {
    const layoutKind = inferLayoutKind(o, idx, outline.length);
    const bullets = o.content
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean)
      .slice(0, 5);

    const designConcept =
      layoutKind === "cover"
        ? `Playful Rainbow Cover: centered ${scheme.primary} pill badge, bold uppercase comic title, yellow double-underline, bottom rainbow arc, and corner starbursts.`
        : layoutKind === "split-visual"
        ? `Framed Story & Discovery Split: ice-blue comic-outlined card on the left + framed FLUX.1-schnell illustration on the right with golden starburst badge.`
        : layoutKind === "numbered-grid"
        ? `2x2 Numbered Doodle Cards: four soft ice-blue rounded boxes with bold ink-black borders and overlapping colored circle badges (1-4).`
        : layoutKind === "three-columns"
        ? `3-Column Tabbed Cards: three tall rounded cards with bold black outlines topped by protruding Lavender, Coral, and Yellow pill tabs.`
        : layoutKind === "centered-story"
        ? `Centered Story & Concept Canvas: bold playful headline, centered readable narrative block, framed by bottom starbursts and squiggle doodles.`
        : layoutKind === "activity-grid"
        ? `2x2 Playful Activity Grid: bold left-aligned title with four illustrated classroom activity blocks (student-safe: answers hidden).`
        : layoutKind === "starburst-banner"
        ? `Starburst Wrap-Up Banner: giant rounded black-outlined banner card with overlapping 10-point golden starburst corner badge.`
        : `2x2 Color-Coded Values Integration Grid.`;

    const prompt = `16:9 playful illustrated children's presentation slide (${layoutKind}). Background: ${scheme.background}, accents: ${scheme.primary}, ${scheme.secondary}, ${scheme.accent}, bold ink-black comic outlines. Header: "${o.theme}". Title: "${o.title}". Content: ${bullets.join("; ")}. Font: ${font.titleFont}. Zero plain bullet lists.`;

    return {
      page: o.page,
      theme: o.theme,
      title: o.title,
      bullets,
      layoutKind,
      designConcept,
      prompt,
      integrations: o.integrations,
    };
  });

  if (!feedback?.trim()) {
    return basePages;
  }

  const apiKey = resolveApiKey(customApiKey);
  const aiPrompt = `You are SlideBot AI's visual presentation director.
Refine the per-page visual design concepts and slide prompts based on the teacher's style feedback.
Palette: background ${scheme.background}, primary ${scheme.primary}, secondary ${scheme.secondary}.
Return ONLY valid JSON: {"pages":[{"page":1,"designConcept":"...","prompt":"..."}]}

Current Design Plan:
${JSON.stringify(
  basePages.map((p) => ({
    page: p.page,
    theme: p.theme,
    title: p.title,
    designConcept: p.designConcept,
    prompt: p.prompt,
  }))
)}

Teacher Style Feedback:
${feedback}
(${plan.templateType === "matatag" ? "Filipino lesson" : plan.subject})`;

  const raw = await callGeminiText(aiPrompt, apiKey);
  const parsed = raw
    ? parseJsonBlock<{
        pages: Array<{ page: number; designConcept?: string; prompt?: string }>;
      }>(raw)
    : null;

  if (!parsed?.pages) return basePages;
  return basePages.map((bp) => {
    const m = parsed.pages.find((x) => x.page === bp.page);
    if (!m) return bp;
    return {
      ...bp,
      designConcept: m.designConcept || bp.designConcept,
      prompt: m.prompt || bp.prompt,
    };
  });
}

function wrapCanvasLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = "";
  for (const w of words) {
    const candidate = current ? `${current} ${w}` : w;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = w;
    }
  }
  if (current) lines.push(current);
  return lines.length > 0 ? lines : [text];
}

function loadBrowserImage(src: string): Promise<HTMLImageElement | null> {
  if (typeof window === "undefined" || typeof Image === "undefined" || !src) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    const timer = setTimeout(() => resolve(null), 5000);
    img.onload = () => {
      clearTimeout(timer);
      resolve(img);
    };
    img.onerror = () => {
      clearTimeout(timer);
      resolve(null);
    };
    img.src = src;
  });
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function drawStarburst(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outerR: number,
  innerR: number,
  points: number,
  fillColor: string,
  rotation = -0.25
) {
  ctx.save();
  ctx.beginPath();
  const total = points * 2;
  for (let i = 0; i < total; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const angle = rotation + (i * Math.PI) / points;
    const x = cx + Math.cos(angle) * r;
    const y = cy + Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fillStyle = fillColor;
  ctx.fill();
  ctx.lineWidth = 5;
  ctx.lineJoin = "round";
  ctx.strokeStyle = "#0F0F0F";
  ctx.stroke();
  ctx.restore();
}

function drawRainbowArc(
  ctx: CanvasRenderingContext2D,
  cx: number,
  bottomY: number,
  outerR: number,
  bands: string[]
) {
  ctx.save();
  const bandThickness = 28;
  bands.forEach((color, idx) => {
    const rOuter = outerR - idx * bandThickness;
    const rInner = rOuter - bandThickness;
    if (rInner <= 20) return;
    ctx.beginPath();
    ctx.arc(cx, bottomY, rOuter, Math.PI, 0, false);
    ctx.arc(cx, bottomY, rInner, 0, Math.PI, true);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
    ctx.lineWidth = 5;
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#0F0F0F";
    ctx.stroke();
  });
  ctx.restore();
}

function drawSquiggleRibbon(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  fillColor: string,
  shadowColor: string
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  const traceWave = () => {
    ctx.beginPath();
    ctx.moveTo(0, 28);
    ctx.bezierCurveTo(22, 68, 52, 68, 68, 22);
    ctx.bezierCurveTo(84, -22, 118, -22, 136, 26);
    ctx.bezierCurveTo(154, 72, 186, 72, 206, 16);
  };

  ctx.save();
  ctx.translate(6, 8);
  traceWave();
  ctx.strokeStyle = "#0F0F0F";
  ctx.lineWidth = 28;
  ctx.stroke();
  ctx.strokeStyle = shadowColor;
  ctx.lineWidth = 18;
  ctx.stroke();
  ctx.restore();

  traceWave();
  ctx.strokeStyle = "#0F0F0F";
  ctx.lineWidth = 28;
  ctx.stroke();
  ctx.strokeStyle = fillColor;
  ctx.lineWidth = 18;
  ctx.stroke();
  ctx.restore();
}

function drawDoubleUnderline(
  ctx: CanvasRenderingContext2D,
  cx: number,
  y: number,
  w: number,
  color: string
) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineCap = "round";
  ctx.lineWidth = 13;
  ctx.beginPath();
  ctx.moveTo(cx - w / 2, y + 8);
  ctx.quadraticCurveTo(cx, y - 14, cx + w / 2, y + 10);
  ctx.stroke();

  ctx.lineWidth = 11;
  ctx.beginPath();
  ctx.moveTo(cx - w * 0.36, y + 30);
  ctx.quadraticCurveTo(cx - w * 0.04, y + 16, cx + w * 0.18, y + 30);
  ctx.stroke();
  ctx.restore();
}

function drawProtrudingPillTab(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  fillColor: string,
  label: string,
  fontFace: string
) {
  ctx.save();
  const r = 18;
  const tip = 36;
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - tip, y);
  ctx.quadraticCurveTo(x + w, y + h * 0.18, x + w, y + h / 2);
  ctx.quadraticCurveTo(x + w, y + h * 0.82, x + w - tip, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();

  ctx.fillStyle = fillColor;
  ctx.fill();
  ctx.lineWidth = 4.5;
  ctx.strokeStyle = "#0F0F0F";
  ctx.stroke();

  ctx.fillStyle = "#0F0F0F";
  ctx.font = `900 28px ${fontFace}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(label.toUpperCase(), x + (w - tip * 0.35) / 2, y + h / 2 + 2);
  ctx.textAlign = "left";
  ctx.restore();
}

function drawPlayfulCharacterEmblem(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  bgColor: string,
  variant: number
) {
  ctx.save();
  // Outer comic circle
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = bgColor;
  ctx.fill();
  ctx.lineWidth = 4.5;
  ctx.strokeStyle = "#0F0F0F";
  ctx.stroke();

  // Cheerful cartoon kid face / playfulclassroom emblem inside
  const faceR = r * 0.62;
  ctx.beginPath();
  ctx.arc(cx, cy + 6, faceR, 0, Math.PI * 2);
  ctx.fillStyle = "#FFD8C2";
  ctx.fill();
  ctx.lineWidth = 3.5;
  ctx.strokeStyle = "#0F0F0F";
  ctx.stroke();

  // Playful hair tufts (varies per child character matching 10.jpg)
  ctx.fillStyle = "#0F0F0F";
  ctx.beginPath();
  ctx.arc(cx, cy - faceR * 0.25, faceR * 0.98, Math.PI * 1.05, Math.PI * 1.95);
  ctx.fill();
  if (variant % 2 === 1) {
    // Twin buns!
    ctx.beginPath();
    ctx.arc(cx - faceR * 0.78, cy - faceR * 0.72, faceR * 0.32, 0, Math.PI * 2);
    ctx.arc(cx + faceR * 0.78, cy - faceR * 0.72, faceR * 0.32, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Little hair sprout!
    ctx.beginPath();
    ctx.ellipse(cx + 4, cy - faceR * 1.02, 8, 15, 0.3, 0, Math.PI * 2);
    ctx.fill();
  }

  // Big expressive cartoon eyes
  ctx.fillStyle = "#0F0F0F";
  ctx.beginPath();
  ctx.arc(cx - faceR * 0.34, cy + 4, faceR * 0.18, 0, Math.PI * 2);
  ctx.arc(cx + faceR * 0.34, cy + 4, faceR * 0.18, 0, Math.PI * 2);
  ctx.fill();

  // Eye sparkles
  ctx.fillStyle = "#FFFFFF";
  ctx.beginPath();
  ctx.arc(cx - faceR * 0.39, cy - 1, faceR * 0.06, 0, Math.PI * 2);
  ctx.arc(cx + faceR * 0.29, cy - 1, faceR * 0.06, 0, Math.PI * 2);
  ctx.fill();

  // Happy open smile
  ctx.beginPath();
  ctx.arc(cx, cy + faceR * 0.34, faceR * 0.26, 0.1, Math.PI - 0.1);
  ctx.closePath();
  ctx.fillStyle = "#EB4E3D";
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = "#0F0F0F";
  ctx.stroke();

  ctx.restore();
}

function drawDoodleDot(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  fillColor: string
) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = fillColor;
  ctx.fill();
  ctx.lineWidth = 4.5;
  ctx.strokeStyle = "#0F0F0F";
  ctx.stroke();
  ctx.restore();
}

/**
 * High-Resolution 1920x1080 16:9 Playful Illustrated Slide Renderer
 * Adapted directly from Colorful_Playful_Illustrated_Creativity_Children_Presentation.zip:
 * Rainbow Cover (1.jpg), Starburst Banner (2.jpg), Centered Story (4.jpg),
 * 2x2 Numbered Doodle Cards (7.jpg), 2x2 Activity Grid (10.jpg), and 3-Column Pill Tabs (14.jpg).
 */
async function renderHighResCanvasSlide(
  designPage: SlideBotDesignPage,
  totalSlides: number,
  settings: SlideBotSettings,
  planIllustrationUri?: string,
  materials: PageMaterial[] = []
): Promise<string> {
  const width = settings.quality === "high" ? 1920 : 1600;
  const height = Math.round((width * 9) / 16);
  const scale = width / 1920;

  // Node.js test environment fallback (returns a valid SVG data URI)
  if (typeof document === "undefined") {
    const scheme = getEffectiveColorScheme(settings);
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 1920 1080"><rect width="1920" height="1080" fill="${scheme.background}"/><rect width="1920" height="24" fill="${scheme.primary}"/><text x="100" y="180" font-family="Arial" font-size="56" font-weight="bold" fill="${scheme.textPrimary}">${designPage.title.replace(/[<>&"]/g, "")}</text></svg>`;
    return `data:image/svg+xml;base64,${Buffer.from(svg, "utf8").toString("base64")}`;
  }

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";

  ctx.save();
  ctx.scale(scale, scale);

  const scheme = getEffectiveColorScheme(settings);
  const font =
    SLIDEBOT_FONT_SCHEMES[settings.fontSchemeId] ||
    SLIDEBOT_FONT_SCHEMES.playful;

  const badgeColors = [
    scheme.primary,
    scheme.secondary,
    scheme.accent,
    scheme.primary,
  ];
  const inkColor = "#0F0F0F";

  // 1. Canvas Background (or Master Template Reference Background wash)
  ctx.fillStyle = scheme.background;
  ctx.fillRect(0, 0, 1920, 1080);

  if (settings.templateDataUri) {
    const tplImg = await loadBrowserImage(settings.templateDataUri);
    if (tplImg) {
      ctx.save();
      ctx.globalAlpha = 0.16;
      ctx.drawImage(tplImg, 0, 0, 1920, 1080);
      ctx.restore();
    }
  }

  const imageMaterial = materials.find((m) => m.type === "image" && m.dataUri);
  const tableMaterial = materials.find((m) => m.type === "table" && m.tableText);
  const isFilipinoSlide =
    /\b(pabalat|layunin|pagganyak|kuwento|gawain|tanong|aralin|paglalahat)\b/i.test(
      designPage.theme
    );

  // 2. Layout Rendering (6 Playful Illustrated Layouts — Zero Plain Bullet Slides!)
  if (designPage.layoutKind === "cover") {
    // Corner Starbursts, Squiggle & Dots matching 1.jpg!
    drawStarburst(ctx, 56, 260, 128, 54, 9, scheme.primary, 0.2);
    drawStarburst(ctx, 450, 20, 105, 42, 7, scheme.secondary, -0.4);
    drawStarburst(ctx, 1340, 12, 118, 46, 8, scheme.primary, 0.15);
    drawStarburst(ctx, 1850, 135, 136, 56, 8, scheme.accent, -0.2);
    drawSquiggleRibbon(ctx, 1380, 210, scheme.accent, scheme.primary);
    drawDoodleDot(ctx, 356, 272, 26, scheme.secondary);
    drawDoodleDot(ctx, 1832, 378, 28, scheme.secondary);

    // Playful Kid Characters in bottom-left & bottom-right corners!
    drawPlayfulCharacterEmblem(ctx, 215, 790, 125, scheme.primary, 0);
    drawPlayfulCharacterEmblem(ctx, 1705, 790, 125, scheme.secondary, 1);

    // Bottom Rainbow Arc matching 1.jpg!
    drawRainbowArc(ctx, 960, 1085, 295, [
      scheme.accent,
      scheme.primary,
      scheme.secondary,
    ]);

    // Centered Yellow Pill Badge ("Creative" / Subject Theme)
    ctx.font = `900 38px ${font.titleFont}`;
    const pillLabel = designPage.theme;
    const pillW = Math.min(760, Math.max(360, ctx.measureText(pillLabel).width + 110));
    const pillX = (1920 - pillW) / 2;
    const pillY = 235;
    ctx.fillStyle = scheme.primary;
    drawRoundedRect(ctx, pillX, pillY, pillW, 96, 48);
    ctx.fill();
    ctx.lineWidth = 4.5;
    ctx.strokeStyle = inkColor;
    ctx.stroke();

    ctx.fillStyle = inkColor;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(pillLabel, 960, pillY + 50);

    // Big Bold Centered Lesson Title
    const upperTitle = designPage.title.toUpperCase();
    const titleFontSize = upperTitle.length > 34 ? 66 : 82;
    ctx.font = `900 ${titleFontSize}px ${font.titleFont}`;
    ctx.fillStyle = inkColor;
    ctx.textBaseline = "top";
    const titleLines = wrapCanvasLines(ctx, upperTitle, 1440).slice(0, 2);
    let ty = 372;
    for (const line of titleLines) {
      ctx.fillText(line, 960, ty);
      ty += titleFontSize + 18;
    }

    // Playful Yellow Double-Underline matching 1.jpg!
    drawDoubleUnderline(ctx, 960, ty + 12, 620, scheme.primary);

    // Concise Subject & Grade Subtitle Pill
    const subText = designPage.bullets.slice(0, 2).join("  •  ");
    if (subText) {
      ctx.font = `700 31px ${font.bodyFont}`;
      ctx.fillStyle = scheme.textSecondary;
      ctx.fillText(subText, 960, ty + 78);
    }
    ctx.textAlign = "left";
  } else if (tableMaterial?.tableText) {
    // Embedded Data Table Material with Playful Ink Borders
    ctx.fillStyle = inkColor;
    ctx.font = `900 56px ${font.titleFont}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    ctx.fillText(designPage.title.toUpperCase(), 960, 80);
    ctx.textAlign = "left";

    const contentTop = 200;
    const contentHeight = 760;
    const rows = tableMaterial.tableText
      .split("\n")
      .map((r) => r.trim())
      .filter(Boolean)
      .slice(0, 7)
      .map((r) =>
        r.includes("\t")
          ? r.split("\t")
          : r.includes("|")
          ? r
              .split("|")
              .map((c) => c.trim())
              .filter(Boolean)
          : r.split(",").map((c) => c.trim())
      );

    const cols = Math.max(1, ...rows.map((r) => r.length));
    const colW = Math.floor(1680 / cols);
    const rowH = Math.min(104, Math.floor(contentHeight / Math.max(1, rows.length)));

    rows.forEach((r, rIdx) => {
      const ry = contentTop + rIdx * rowH;
      ctx.fillStyle =
        rIdx === 0
          ? scheme.primary
          : rIdx % 2 === 1
          ? "#FFFFFF"
          : scheme.cardBg;
      ctx.fillRect(120, ry, 1680, rowH);
      ctx.strokeStyle = inkColor;
      ctx.lineWidth = 3.5;
      ctx.strokeRect(120, ry, 1680, rowH);

      r.forEach((cell, cIdx) => {
        ctx.fillStyle = inkColor;
        ctx.font = `${rIdx === 0 ? "900" : "600"} 27px ${font.bodyFont}`;
        ctx.textBaseline = "middle";
        ctx.fillText(
          cleanLine(cell, 45),
          120 + cIdx * colW + 24,
          ry + rowH / 2
        );
      });
    });
  } else if (
    designPage.layoutKind === "split-visual" ||
    Boolean(imageMaterial?.dataUri)
  ) {
    // Framed Split Story / Warm-Up Slide (+ Starburst Badge on Visual Frame!)
    drawDoodleDot(ctx, 76, 110, 20, scheme.secondary);
    ctx.fillStyle = inkColor;
    ctx.font = `900 54px ${font.titleFont}`;
    ctx.textBaseline = "top";
    const tLines = wrapCanvasLines(ctx, designPage.title.toUpperCase(), 1540).slice(0, 2);
    let ty = 74;
    for (const tl of tLines) {
      ctx.fillText(tl, 120, ty);
      ty += 64;
    }

    const contentTop = Math.max(220, ty + 24);
    const contentH = 1080 - contentTop - 96;

    // Left Ice-Blue Comic-Outlined Card
    ctx.fillStyle = scheme.cardBg;
    ctx.strokeStyle = inkColor;
    ctx.lineWidth = 4.5;
    drawRoundedRect(ctx, 110, contentTop, 820, contentH, 38);
    ctx.fill();
    ctx.stroke();

    // Protruding top-left theme pill on left card
    drawProtrudingPillTab(
      ctx,
      110,
      contentTop - 32,
      Math.min(460, Math.max(260, designPage.theme.length * 22)),
      70,
      scheme.secondary,
      cleanLine(designPage.theme, 22),
      font.titleFont
    );

    const pts = expandBulletsForCards(designPage.bullets, 4);
    let by = contentTop + 68;
    pts.forEach((pt, idx) => {
      const cColor = badgeColors[idx % badgeColors.length];
      ctx.beginPath();
      ctx.arc(176, by + 24, 26, 0, Math.PI * 2);
      ctx.fillStyle = cColor;
      ctx.fill();
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = inkColor;
      ctx.stroke();

      ctx.fillStyle = inkColor;
      ctx.font = `900 26px ${font.titleFont}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(String(idx + 1), 176, by + 25);
      ctx.textAlign = "left";

      ctx.fillStyle = inkColor;
      ctx.font = `600 29px ${font.bodyFont}`;
      ctx.textBaseline = "top";
      const wrapped = wrapCanvasLines(ctx, pt, 665).slice(0, 3);
      for (const wl of wrapped) {
        ctx.fillText(wl, 224, by + 4);
        by += 39;
      }
      by += 26;
    });

    // Right Framed Visual Box (with FLUX.1-schnell image or Illustrated Highlight Card)
    const rx = 980;
    const rw = 830;
    ctx.fillStyle = "#FFFFFF";
    ctx.strokeStyle = inkColor;
    ctx.lineWidth = 5;
    drawRoundedRect(ctx, rx, contentTop, rw, contentH, 38);
    ctx.fill();
    ctx.stroke();

    const visualUri = imageMaterial?.dataUri || planIllustrationUri;
    const visualImg = visualUri ? await loadBrowserImage(visualUri) : null;
    if (visualImg) {
      const pad = 26;
      const boxW = rw - pad * 2;
      const boxH = contentH - pad * 2;
      const imgRatio = visualImg.width / Math.max(1, visualImg.height);
      const boxRatio = boxW / boxH;
      let dw = boxW;
      let dh = boxH;
      if (imgRatio > boxRatio) dh = boxW / imgRatio;
      else dw = boxH * imgRatio;
      const dx = rx + pad + (boxW - dw) / 2;
      const dy = contentTop + pad + (boxH - dh) / 2;

      ctx.save();
      drawRoundedRect(ctx, dx, dy, dw, dh, 24);
      ctx.clip();
      ctx.drawImage(visualImg, dx, dy, dw, dh);
      ctx.restore();
    } else {
      // Cheerful illustrated scene card when generating offline before Flux resolves
      drawPlayfulCharacterEmblem(
        ctx,
        rx + rw / 2,
        contentTop + contentH * 0.42,
        118,
        scheme.primary,
        designPage.page
      );
      ctx.fillStyle = inkColor;
      ctx.font = `900 34px ${font.titleFont}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      const capLines = wrapCanvasLines(
        ctx,
        designPage.title,
        rw - 120
      ).slice(0, 2);
      let cy = contentTop + contentH * 0.68;
      for (const cl of capLines) {
        ctx.fillText(cl, rx + rw / 2, cy);
        cy += 44;
      }
      ctx.textAlign = "left";
    }

    // Golden Starburst Corner Accent overlapping top-right of visual frame (matching 2.jpg)!
    drawStarburst(ctx, rx + rw - 24, contentTop + 18, 86, 36, 10, scheme.primary, 0.1);
  } else if (designPage.layoutKind === "numbered-grid") {
    // 2x2 Numbered Doodle Cards Layout matching 7.jpg!
    ctx.fillStyle = inkColor;
    ctx.font = `900 62px ${font.titleFont}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    const hLines = wrapCanvasLines(ctx, designPage.title.toUpperCase(), 1560).slice(0, 2);
    let hy = 88;
    for (const hl of hLines) {
      ctx.fillText(hl, 960, hy);
      hy += 72;
    }
    ctx.textAlign = "left";

    const cards = expandBulletsForCards(designPage.bullets, 4);
    const gridTop = Math.max(268, hy + 36);
    const cardW = 670;
    const cardH = 292;
    const colPositions = [265, 1115];
    const rowPositions = [gridTop, gridTop + cardH + 58];

    cards.forEach((text, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const cx = colPositions[col];
      const cy = rowPositions[row];

      // Soft ice-blue rounded box with bold black comic border
      ctx.fillStyle = scheme.cardBg;
      ctx.strokeStyle = inkColor;
      ctx.lineWidth = 4.5;
      drawRoundedRect(ctx, cx, cy, cardW, cardH, 42);
      ctx.fill();
      ctx.stroke();

      // Overlapping Big Colored Circle Badge on Left Edge (1, 2, 3, 4) matching 7.jpg!
      const circleR = 72;
      const badgeX = cx - 22;
      const badgeY = cy + cardH / 2;
      ctx.beginPath();
      ctx.arc(badgeX, badgeY, circleR, 0, Math.PI * 2);
      ctx.fillStyle = badgeColors[idx % badgeColors.length];
      ctx.fill();
      ctx.lineWidth = 4.5;
      ctx.strokeStyle = inkColor;
      ctx.stroke();

      ctx.fillStyle = inkColor;
      ctx.font = `900 68px ${font.titleFont}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(String(idx + 1), badgeX, badgeY + 4);
      ctx.textAlign = "left";

      // Crisp readable card text
      ctx.fillStyle = inkColor;
      ctx.font = `500 29px ${font.bodyFont}`;
      ctx.textBaseline = "top";
      const lines = wrapCanvasLines(ctx, text, cardW - 120).slice(0, 5);
      const blockH = lines.length * 40;
      let ty = cy + Math.max(32, (cardH - blockH) / 2);
      for (const l of lines) {
        ctx.fillText(l, cx + 78, ty);
        ty += 40;
      }
    });
  } else if (designPage.layoutKind === "three-columns") {
    // 3-Column Protruding Pill-Tab Cards Layout matching 14.jpg!
    ctx.fillStyle = inkColor;
    ctx.font = `900 54px ${font.titleFont}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    const hLines = wrapCanvasLines(ctx, designPage.title.toUpperCase(), 1580).slice(0, 1);
    ctx.fillText(hLines[0] || designPage.title.toUpperCase(), 960, 62);
    ctx.textAlign = "left";

    const rawCols = expandBulletsForCards(designPage.bullets, 3);
    const cols =
      rawCols.length >= 3
        ? rawCols.slice(0, 3)
        : [...rawCols, ...designPage.bullets].slice(0, Math.max(1, rawCols.length));

    const tabLabels = isFilipinoSlide
      ? ["UNA", "IKALAWA", "IKATLO"]
      : ["FIRST", "SECOND", "THIRD"];
    const tabColors = [scheme.secondary, scheme.accent, scheme.primary];

    const colCount = Math.min(3, Math.max(1, cols.length));
    const cardW = colCount === 3 ? 506 : colCount === 2 ? 740 : 1200;
    const gap = 66;
    const totalW = colCount * cardW + (colCount - 1) * gap;
    const startX = (1920 - totalW) / 2;
    const cardY = 205;
    const cardH = 745;

    cols.slice(0, colCount).forEach((text, idx) => {
      const cx = startX + idx * (cardW + gap);

      // Tall ice-blue rounded column card with bold black border
      ctx.fillStyle = scheme.cardBg;
      ctx.strokeStyle = inkColor;
      ctx.lineWidth = 4.5;
      drawRoundedRect(ctx, cx, cardY, cardW, cardH, 46);
      ctx.fill();
      ctx.stroke();

      // Protruding Colored Pill Tab at Top-Left matching 14.jpg!
      drawProtrudingPillTab(
        ctx,
        cx - 10,
        cardY - 26,
        Math.min(cardW * 0.64, 310),
        84,
        tabColors[idx % tabColors.length],
        tabLabels[idx] || `PART ${idx + 1}`,
        font.titleFont
      );

      // Column body text
      ctx.fillStyle = inkColor;
      ctx.font = `500 31px ${font.bodyFont}`;
      ctx.textBaseline = "top";
      const lines = wrapCanvasLines(ctx, text, cardW - 96).slice(0, 11);
      let ty = cardY + 98;
      for (const l of lines) {
        ctx.fillText(l, cx + 48, ty);
        ty += 46;
      }
    });
  } else if (designPage.layoutKind === "centered-story") {
    // Centered Story / Concept Slide with Playful Bottom Doodles matching 4.jpg!
    ctx.fillStyle = inkColor;
    ctx.font = `900 68px ${font.titleFont}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    const tLines = wrapCanvasLines(ctx, designPage.title.toUpperCase(), 1480).slice(0, 2);
    let ty = 135;
    for (const tl of tLines) {
      ctx.fillText(tl, 960, ty);
      ty += 80;
    }

    const paragraph = designPage.bullets.join("  ");
    ctx.fillStyle = inkColor;
    ctx.font = `500 36px ${font.bodyFont}`;
    const pLines = wrapCanvasLines(ctx, paragraph, 1280).slice(0, 7);
    let py = Math.max(330, ty + 48);
    for (const pl of pLines) {
      ctx.fillText(pl, 960, py);
      py += 58;
    }
    ctx.textAlign = "left";

    // Decorative Bottom Doodles matching 4.jpg!
    drawDoodleDot(ctx, 84, 650, 28, scheme.secondary);
    drawStarburst(ctx, 74, 920, 148, 58, 8, scheme.accent, 0.15);
    drawSquiggleRibbon(ctx, 305, 740, scheme.accent, scheme.primary);
    drawStarburst(ctx, 560, 1020, 140, 56, 9, scheme.primary, -0.2);
    drawStarburst(ctx, 1480, 1010, 132, 52, 8, scheme.secondary, 0.3);
    drawDoodleDot(ctx, 1562, 770, 28, scheme.secondary);
    drawStarburst(ctx, 1865, 735, 146, 58, 9, scheme.primary, -0.1);
  } else if (designPage.layoutKind === "activity-grid") {
    // Adaptive Illustrated Classroom Activity Grid (1, 2, or 2x2 balanced layout)
    ctx.fillStyle = inkColor;
    ctx.font = `900 62px ${font.titleFont}`;
    ctx.textBaseline = "top";
    const hLines = wrapCanvasLines(ctx, designPage.title.toUpperCase(), 1560).slice(0, 1);
    ctx.fillText(hLines[0] || designPage.title.toUpperCase(), 130, 92);

    const tasks = expandBulletsForCards(designPage.bullets, 4);
    const subLabels =
      tasks.length === 1
        ? isFilipinoSlide
          ? ["GAWAIN NATIN"]
          : ["OUR ACTIVITY"]
        : isFilipinoSlide
        ? ["GAWAIN 1", "GAWAIN 2", "GAWAIN 3", "GAWAIN 4"]
        : ["ACTIVITY 1", "ACTIVITY 2", "ACTIVITY 3", "ACTIVITY 4"];

    if (tasks.length === 1) {
      const bx = 180;
      const by = 330;
      const bw = 1560;
      const bh = 430;
      ctx.fillStyle = scheme.cardBg;
      ctx.strokeStyle = inkColor;
      ctx.lineWidth = 4.5;
      drawRoundedRect(ctx, bx, by, bw, bh, 42);
      ctx.fill();
      ctx.stroke();

      drawPlayfulCharacterEmblem(
        ctx,
        bx + 150,
        by + bh / 2,
        106,
        badgeColors[0],
        0
      );

      ctx.fillStyle = inkColor;
      ctx.font = `900 40px ${font.titleFont}`;
      ctx.textBaseline = "top";
      ctx.fillText(subLabels[0], bx + 310, by + 68);

      ctx.font = `500 34px ${font.bodyFont}`;
      const lines = wrapCanvasLines(ctx, tasks[0], bw - 370).slice(0, 5);
      let ly = by + 136;
      for (const l of lines) {
        ctx.fillText(l, bx + 310, ly);
        ly += 48;
      }
    } else if (tasks.length === 2) {
      const cardW = 810;
      const cardH = 420;
      const colPositions = [125, 985];
      const by = 330;

      tasks.forEach((task, idx) => {
        const bx = colPositions[idx];
        ctx.fillStyle = scheme.cardBg;
        ctx.strokeStyle = inkColor;
        ctx.lineWidth = 4.5;
        drawRoundedRect(ctx, bx, by, cardW, cardH, 38);
        ctx.fill();
        ctx.stroke();

        drawPlayfulCharacterEmblem(
          ctx,
          bx + 115,
          by + cardH / 2,
          86,
          badgeColors[idx % badgeColors.length],
          idx
        );

        ctx.fillStyle = inkColor;
        ctx.font = `900 36px ${font.titleFont}`;
        ctx.textBaseline = "top";
        ctx.fillText(subLabels[idx], bx + 230, by + 56);

        ctx.font = `500 30px ${font.bodyFont}`;
        const lines = wrapCanvasLines(ctx, task, cardW - 270).slice(0, 6);
        let ly = by + 120;
        for (const l of lines) {
          ctx.fillText(l, bx + 230, ly);
          ly += 42;
        }
      });
    } else {
      const colPositions = [135, 1020];
      const rowPositions = [275, 655];

      tasks.forEach((task, idx) => {
        const col = idx % 2;
        const row = Math.floor(idx / 2);
        const bx = colPositions[col];
        const by = rowPositions[row];

        drawPlayfulCharacterEmblem(
          ctx,
          bx + 92,
          by + 118,
          88,
          badgeColors[idx % badgeColors.length],
          idx
        );

        ctx.fillStyle = inkColor;
        ctx.font = `900 36px ${font.titleFont}`;
        ctx.textBaseline = "top";
        ctx.fillText(subLabels[idx] || `ITEM ${idx + 1}`, bx + 215, by + 12);

        ctx.font = `500 28px ${font.bodyFont}`;
        const lines = wrapCanvasLines(ctx, task, 560).slice(0, 5);
        let ly = by + 68;
        for (const l of lines) {
          ctx.fillText(l, bx + 215, ly);
          ly += 39;
        }
      });
    }
  } else if (
    designPage.layoutKind === "integration-matrix" &&
    designPage.integrations &&
    designPage.integrations.length > 0
  ) {
    ctx.fillStyle = inkColor;
    ctx.font = `900 54px ${font.titleFont}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    ctx.fillText(designPage.title.toUpperCase(), 960, 74);
    ctx.textAlign = "left";

    const matrixTop = 200;
    const cardW = 820;
    const cardH = 350;
    designPage.integrations.slice(0, 4).forEach((item, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const cx = 120 + col * (cardW + 40);
      const cy = matrixTop + row * (cardH + 34);

      ctx.fillStyle = item.bgColor;
      ctx.strokeStyle = inkColor;
      ctx.lineWidth = 4.5;
      drawRoundedRect(ctx, cx, cy, cardW, cardH, 32);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = inkColor;
      ctx.font = `900 32px ${font.titleFont}`;
      ctx.textBaseline = "top";
      ctx.fillText(item.label, cx + 36, cy + 28);

      ctx.font = `500 27px ${font.bodyFont}`;
      const ilines = wrapCanvasLines(ctx, item.text, cardW - 72).slice(0, 5);
      let iy = cy + 82;
      for (const il of ilines) {
        ctx.fillText(il, cx + 36, iy);
        iy += 38;
      }
    });
  } else {
    // Starburst Wrap-Up & Assignment Giant Outlined Banner matching 2.jpg!
    const boxX = 240;
    const boxY = 195;
    const boxW = 1440;
    const boxH = 690;

    ctx.fillStyle = scheme.cardBg;
    ctx.strokeStyle = inkColor;
    ctx.lineWidth = 5;
    drawRoundedRect(ctx, boxX, boxY, boxW, boxH, 52);
    ctx.fill();
    ctx.stroke();

    // Cheerful Cartoon Kid standing beside left edge of banner matching 2.jpg!
    drawPlayfulCharacterEmblem(ctx, boxX - 18, boxY + boxH * 0.54, 132, scheme.accent, 2);

    // Big Golden Starburst overlapping Top-Right Corner of Banner matching 2.jpg!
    drawStarburst(ctx, boxX + boxW - 22, boxY + 26, 155, 62, 10, scheme.primary, 0.12);

    // Bold Playful Headline inside Banner
    ctx.fillStyle = inkColor;
    ctx.font = `900 58px ${font.titleFont}`;
    ctx.textBaseline = "top";
    const bTitleLines = wrapCanvasLines(
      ctx,
      designPage.title.toUpperCase(),
      boxW - 320
    ).slice(0, 2);
    let ty = boxY + 58;
    for (const tl of bTitleLines) {
      ctx.fillText(tl, boxX + 150, ty);
      ty += 68;
    }

    // Wrap-Up & Assignment Items inside Banner
    let iy = ty + 28;
    designPage.bullets.slice(0, 4).forEach((item, idx) => {
      ctx.beginPath();
      ctx.arc(boxX + 178, iy + 22, 22, 0, Math.PI * 2);
      ctx.fillStyle = badgeColors[idx % badgeColors.length];
      ctx.fill();
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = inkColor;
      ctx.stroke();

      ctx.fillStyle = inkColor;
      ctx.font = `600 31px ${font.bodyFont}`;
      ctx.textBaseline = "top";
      const lines = wrapCanvasLines(ctx, item, boxW - 285).slice(0, 3);
      for (const l of lines) {
        ctx.fillText(l, boxX + 220, iy + 4);
        iy += 42;
      }
      iy += 20;
    });
  }

  // 3. Optional School Crest / Logo (Subtle Corner Badge)
  if (settings.logoPosition !== "none") {
    const logoSrc =
      settings.logoDataUri || `data:image/png;base64,${LCCP_CREST_BASE64}`;
    const logoImg = await loadBrowserImage(logoSrc);
    if (logoImg) {
      const lw = 84;
      const lh = 84;
      let lx = 1920 - lw - 44;
      let ly = 36;
      if (settings.logoPosition === "top-left") {
        lx = 44;
        ly = 36;
      } else if (settings.logoPosition === "bottom-right") {
        lx = 1920 - lw - 44;
        ly = 1080 - lh - 36;
      } else if (settings.logoPosition === "bottom-left") {
        lx = 44;
        ly = 1080 - lh - 36;
      }
      ctx.drawImage(logoImg, lx, ly, lw, lh);
    }
  }

  // 4. Page Number Control
  if (settings.pageNumberPosition !== "none" && designPage.layoutKind !== "cover") {
    ctx.fillStyle = scheme.textSecondary;
    ctx.font = `700 22px ${font.bodyFont}`;
    ctx.textBaseline = "bottom";
    const label = `${designPage.page} / ${totalSlides}`;
    if (settings.pageNumberPosition === "bottom-center") {
      ctx.textAlign = "center";
      ctx.fillText(label, 960, 1054);
    } else if (settings.pageNumberPosition === "bottom-right") {
      ctx.textAlign = "right";
      ctx.fillText(label, 1840, 1054);
    } else {
      ctx.textAlign = "left";
      ctx.fillText(label, 80, 1054);
    }
    ctx.textAlign = "left";
  }

  ctx.restore();
  return canvas.toDataURL("image/jpeg", 0.9);
}

/**
 * Renders 16:9 slide previews via the Playful Illustrated Canvas Engine
 * (or optional Gemini Multimodal Master Template cloner when both a custom key & template image are supplied).
 */
export async function generateSlideBotSlideImage(
  designPage: SlideBotDesignPage,
  totalSlides: number,
  settings: SlideBotSettings,
  planIllustrationUri?: string,
  materials: PageMaterial[] = [],
  customApiKey?: string
): Promise<SlideBotGeneratedSlide> {
  const apiKey = resolveApiKey(customApiKey);

  // Only invoke Gemini Multimodal Slide Image API when user explicitly uploaded a Master Template AND supplied a custom key
  if (settings.templateDataUri && customApiKey && customApiKey.trim().length > 10) {
    const parts: Array<Record<string, unknown>> = [
      {
        text: `${designPage.prompt}\n\nSTRICT RULES: 16:9 widescreen presentation slide. Title: "${designPage.title}". Points: ${designPage.bullets.join(" | ")}. High legibility, zero gibberish text.`,
      },
    ];

    if (settings.templateDataUri) {
      const m = settings.templateDataUri.match(
        /^data:(image\/[a-zA-Z0-9+.-]+);base64,(.+)$/
      );
      if (m) {
        parts.push({ inline_data: { mime_type: m[1], data: m[2] } });
      }
    }

    for (const model of GEMINI_IMAGE_MODELS) {
      try {
        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            signal: AbortSignal.timeout(25000),
            body: JSON.stringify({
              contents: [{ parts }],
              generationConfig: {
                responseModalities: ["TEXT", "IMAGE"],
              },
            }),
          }
        );
        if (res.ok) {
          const data = await res.json();
          const imgPart = (data?.candidates?.[0]?.content?.parts || []).find(
            (p: { inlineData?: { data?: string; mimeType?: string } }) =>
              p.inlineData?.data
          );
          if (imgPart?.inlineData?.data) {
            const mime = imgPart.inlineData.mimeType || "image/png";
            return {
              page: designPage.page,
              theme: designPage.theme,
              title: designPage.title,
              imageDataUri: `data:${mime};base64,${imgPart.inlineData.data}`,
              source: "gemini-image",
              timestamp: Date.now(),
            };
          }
        }
      } catch {
        // fallback to deterministic high-res SlideBot canvas renderer
      }
    }
  }

  const canvasUri = await renderHighResCanvasSlide(
    designPage,
    totalSlides,
    settings,
    planIllustrationUri,
    materials
  );
  return {
    page: designPage.page,
    theme: designPage.theme,
    title: designPage.title,
    imageDataUri: canvasUri,
    source: "slidebot-canvas",
    timestamp: Date.now(),
  };
}

/**
 * Port of SlideBot-AI's `REFINE_PAGE_PROMPT` (`/api/page/refine-and-regenerate`):
 * Fine-tunes a single slide's title, bullets, layout, or visual prompt without altering other slides.
 */
export async function refineSingleSlideWithAI(
  designPage: SlideBotDesignPage,
  feedback: string,
  totalSlides: number,
  settings: SlideBotSettings,
  planIllustrationUri?: string,
  materials: PageMaterial[] = [],
  customApiKey?: string
): Promise<{
  updatedDesign: SlideBotDesignPage;
  updatedSlide: SlideBotGeneratedSlide;
}> {
  const apiKey = resolveApiKey(customApiKey);
  const prompt = `You are SlideBot AI in Single-Slide Fine-Tuning Mode.
Modify ONLY what the teacher requested for Slide ${designPage.page}, keeping the rest intact.
NEVER reveal quiz answers. ZERO emojis.
Return ONLY valid JSON:
{
  "title": "...",
  "bullets": ["...", "..."],
  "layoutKind": "${designPage.layoutKind}",
  "designConcept": "...",
  "prompt": "..."
}
Valid layoutKind values: "cover", "split-visual", "numbered-grid", "three-columns", "centered-story", "activity-grid", "starburst-banner", "integration-matrix".

Current Slide ${designPage.page}:
${JSON.stringify({
  title: designPage.title,
  bullets: designPage.bullets,
  layoutKind: designPage.layoutKind,
  designConcept: designPage.designConcept,
})}

Teacher Fine-Tuning Request:
${feedback}`;

  const raw = await callGeminiText(prompt, apiKey);
  const parsed = raw
    ? parseJsonBlock<{
        title?: string;
        bullets?: string[];
        layoutKind?: SlideLayoutKind;
        designConcept?: string;
        prompt?: string;
      }>(raw)
    : null;

  const updatedDesign: SlideBotDesignPage = {
    ...designPage,
    title: parsed?.title ? cleanLine(parsed.title, 95) : designPage.title,
    bullets:
      Array.isArray(parsed?.bullets) && parsed.bullets.length > 0
        ? parsed.bullets.slice(0, 5).map((b) => cleanLine(stripAnswerHints(String(b)), 135))
        : designPage.bullets,
    layoutKind: parsed?.layoutKind || designPage.layoutKind,
    designConcept: parsed?.designConcept || designPage.designConcept,
    prompt: parsed?.prompt || designPage.prompt,
  };

  const updatedSlide = await generateSlideBotSlideImage(
    updatedDesign,
    totalSlides,
    settings,
    planIllustrationUri,
    materials,
    customApiKey
  );

  return { updatedDesign, updatedSlide };
}

function getSafeDeckFilename(plan: LessonPlan): string {
  const raw =
    plan.templateType === "matatag"
      ? plan.subjectMatter.paksa
      : `${plan.subject}_${plan.subjectMatter.lesson}`;
  return (
    raw
      .replace(/[^a-zA-Z0-9\s\-_]/g, "")
      .trim()
      .replace(/\s+/g, "_")
      .slice(0, 55) || "SlideBot_Presentation"
  );
}

/**
 * 1. SlideBot-AI Native ZIP Package Download (`/api/download/{session_id}`)
 */
export async function downloadSlideBotZip(
  slides: SlideBotGeneratedSlide[],
  plan: LessonPlan
): Promise<void> {
  const zip = new JSZip();
  slides.forEach((s) => {
    const m = s.imageDataUri.match(/^data:image\/([a-zA-Z0-9+.-]+);base64,(.+)$/);
    if (m) {
      const ext = m[1].includes("png") ? "png" : "jpg";
      zip.file(`Slide_${String(s.page).padStart(2, "0")}.${ext}`, m[2], {
        base64: true,
      });
    }
  });
  const blob = await zip.generateAsync({ type: "blob" });
  saveAs(blob, `${getSafeDeckFilename(plan)}_Slides.zip`);
}

/**
 * 2. SlideBot-AI Widescreen 16:9 PDF Download (`/api/download/{session_id}/pdf`)
 */
export async function downloadSlideBotPdf(
  slides: SlideBotGeneratedSlide[],
  plan: LessonPlan
): Promise<void> {
  const doc = new jsPDF({
    orientation: "landscape",
    unit: "px",
    format: [1280, 720],
  });

  slides.forEach((s, idx) => {
    if (idx > 0) doc.addPage([1280, 720], "landscape");
    const fmt = s.imageDataUri.includes("image/png") ? "PNG" : "JPEG";
    doc.addImage(s.imageDataUri, fmt, 0, 0, 1280, 720, undefined, "FAST");
  });

  doc.save(`${getSafeDeckFilename(plan)}.pdf`);
}

/**
 * 3. Editable 16:9 PowerPoint (.pptx) Download (with editable native text boxes, cards, crest & illustrations)
 */
export async function generateSlideBotEditablePptx(
  designPages: SlideBotDesignPage[],
  settings: SlideBotSettings,
  plan: LessonPlan,
  profile?: TeacherProfile,
  allMaterials: Record<number, PageMaterial[]> = {}
): Promise<Blob | ArrayBuffer> {
  const scheme = getEffectiveColorScheme(settings);
  const font =
    SLIDEBOT_FONT_SCHEMES[settings.fontSchemeId] ||
    SLIDEBOT_FONT_SCHEMES.playful;
  const hex = (c: string) => c.replace("#", "");
  const ink = "0F0F0F";
  const badgePalette = [
    hex(scheme.primary),
    hex(scheme.secondary),
    hex(scheme.accent),
    hex(scheme.primary),
  ];

  const pptx = new PptxGenJS();
  pptx.layout = "LAYOUT_WIDE";
  pptx.author = profile?.teacherName || "Ms. Kathrynn Ross L. Acola";
  pptx.company = profile?.schoolName || "La Consolacion College - Pasig";
  pptx.title =
    plan.templateType === "matatag"
      ? plan.subjectMatter.paksa
      : plan.subjectMatter.lesson;

  const logoDataUri =
    settings.logoDataUri || `data:image/png;base64,${LCCP_CREST_BASE64}`;

  designPages.forEach((dp, idx) => {
    const slide = pptx.addSlide();
    slide.background = { color: hex(scheme.background) };

    if (
      settings.templateDataUri &&
      /^data:image\/(png|jpeg|jpg);base64,/i.test(settings.templateDataUri)
    ) {
      slide.addImage({
        data: settings.templateDataUri,
        x: 0,
        y: 0,
        w: 13.333,
        h: 7.5,
        transparency: 84,
      });
    }

    const isFilipinoSlide =
      /\b(pabalat|layunin|pagganyak|kuwento|gawain|tanong|aralin|paglalahat)\b/i.test(
        dp.theme
      );

    const mats = allMaterials[idx] || [];
    const imgMat = mats.find(
      (m) =>
        m.type === "image" &&
        m.dataUri &&
        /^data:image\/(png|jpeg|jpg);base64,/i.test(m.dataUri)
    );
    const visualUri =
      imgMat?.dataUri ||
      (dp.layoutKind === "split-visual" &&
      plan.generatedIllustrationUrl &&
      /^data:image\/(png|jpeg|jpg);base64,/i.test(plan.generatedIllustrationUrl)
        ? plan.generatedIllustrationUrl
        : undefined);

    if (dp.layoutKind === "cover") {
      // Corner Starbursts & Doodle Dots matching 1.jpg
      slide.addShape(pptx.ShapeType.star8, {
        x: 0.15,
        y: 1.0,
        w: 1.45,
        h: 1.45,
        fill: { color: hex(scheme.primary) },
        line: { color: ink, pt: 2.2 },
      });
      slide.addShape(pptx.ShapeType.star8, {
        x: 11.75,
        y: 0.35,
        w: 1.4,
        h: 1.4,
        fill: { color: hex(scheme.accent) },
        line: { color: ink, pt: 2.2 },
      });
      slide.addShape(pptx.ShapeType.ellipse, {
        x: 2.15,
        y: 1.65,
        w: 0.36,
        h: 0.36,
        fill: { color: hex(scheme.secondary) },
        line: { color: ink, pt: 2 },
      });
      slide.addShape(pptx.ShapeType.ellipse, {
        x: 12.25,
        y: 2.45,
        w: 0.38,
        h: 0.38,
        fill: { color: hex(scheme.secondary) },
        line: { color: ink, pt: 2 },
      });

      // Centered Yellow Pill Badge
      slide.addShape(pptx.ShapeType.roundRect, {
        x: 4.35,
        y: 1.55,
        w: 4.65,
        h: 0.68,
        fill: { color: hex(scheme.primary) },
        line: { color: ink, pt: 2.2 },
        rectRadius: 0.34,
      });
      slide.addText(dp.theme, {
        x: 4.35,
        y: 1.55,
        w: 4.65,
        h: 0.68,
        fontFace: font.titleFont,
        fontSize: 20,
        bold: true,
        color: ink,
        align: "center",
        valign: "middle",
      });

      // Big Centered Uppercase Lesson Title
      slide.addText(dp.title.toUpperCase(), {
        x: 1.1,
        y: 2.45,
        w: 11.133,
        h: 1.85,
        fontFace: font.titleFont,
        fontSize: dp.title.length > 34 ? 38 : font.sizes.mainTitle,
        bold: true,
        color: ink,
        align: "center",
        valign: "middle",
      });

      // Double Yellow Underline Bars
      slide.addShape(pptx.ShapeType.roundRect, {
        x: 4.5,
        y: 4.42,
        w: 4.33,
        h: 0.12,
        fill: { color: hex(scheme.primary) },
        line: { type: "none" },
        rectRadius: 0.06,
      });
      slide.addShape(pptx.ShapeType.roundRect, {
        x: 5.2,
        y: 4.62,
        w: 2.4,
        h: 0.09,
        fill: { color: hex(scheme.primary) },
        line: { type: "none" },
        rectRadius: 0.05,
      });

      // Concise Subject & Grade Subtitle
      const coverSub = dp.bullets.slice(0, 2).join("  •  ");
      if (coverSub) {
        slide.addText(coverSub, {
          x: 1.5,
          y: 4.88,
          w: 10.333,
          h: 0.6,
          fontFace: font.bodyFont,
          fontSize: 19,
          bold: true,
          color: hex(scheme.textSecondary),
          align: "center",
          valign: "middle",
        });
      }

      // Bottom Rainbow Semicircle Bands matching 1.jpg
      [hex(scheme.accent), hex(scheme.primary), hex(scheme.secondary)].forEach(
        (bandColor, bIdx) => {
          const w = 3.8 - bIdx * 0.65;
          const h = 1.85 - bIdx * 0.32;
          slide.addShape(pptx.ShapeType.pie, {
            x: (13.333 - w) / 2,
            y: 7.5 - h / 2,
            w,
            h,
            fill: { color: bandColor },
            line: { color: ink, pt: 2.2 },
          });
        }
      );
    } else if (dp.layoutKind === "split-visual" || Boolean(visualUri)) {
      slide.addText(dp.title.toUpperCase(), {
        x: 0.75,
        y: 0.45,
        w: 11.4,
        h: 0.9,
        fontFace: font.titleFont,
        fontSize: font.sizes.pageTitle,
        bold: true,
        color: ink,
        align: "left",
        valign: "middle",
      });

      // Left Comic-Outlined Story/Warm-Up Card
      slide.addShape(pptx.ShapeType.roundRect, {
        x: 0.75,
        y: 1.65,
        w: 5.75,
        h: 5.15,
        fill: { color: hex(scheme.cardBg) },
        line: { color: ink, pt: 2.2 },
        rectRadius: 0.22,
      });
      slide.addShape(pptx.ShapeType.homePlate, {
        x: 0.75,
        y: 1.42,
        w: 2.9,
        h: 0.5,
        fill: { color: hex(scheme.secondary) },
        line: { color: ink, pt: 2 },
      });
      slide.addText(cleanLine(dp.theme.toUpperCase(), 20), {
        x: 0.78,
        y: 1.42,
        w: 2.65,
        h: 0.5,
        fontFace: font.titleFont,
        fontSize: 13,
        bold: true,
        color: ink,
        align: "center",
        valign: "middle",
      });

      const pts = expandBulletsForCards(dp.bullets, 4);
      pts.forEach((pt, pIdx) => {
        const py = 2.15 + pIdx * 1.12;
        slide.addShape(pptx.ShapeType.ellipse, {
          x: 1.0,
          y: py,
          w: 0.44,
          h: 0.44,
          fill: { color: badgePalette[pIdx % badgePalette.length] },
          line: { color: ink, pt: 1.8 },
        });
        slide.addText(String(pIdx + 1), {
          x: 1.0,
          y: py,
          w: 0.44,
          h: 0.44,
          fontFace: font.titleFont,
          fontSize: 14,
          bold: true,
          color: ink,
          align: "center",
          valign: "middle",
        });
        slide.addText(pt, {
          x: 1.56,
          y: py - 0.04,
          w: 4.72,
          h: 0.98,
          fontFace: font.bodyFont,
          fontSize: 17,
          color: ink,
          align: "left",
          valign: "top",
        });
      });

      // Right Framed Visual Card + Starburst Corner Badge
      slide.addShape(pptx.ShapeType.roundRect, {
        x: 6.8,
        y: 1.65,
        w: 5.8,
        h: 5.15,
        fill: { color: "FFFFFF" },
        line: { color: ink, pt: 2.4 },
        rectRadius: 0.22,
      });
      if (visualUri) {
        slide.addImage({
          data: visualUri,
          x: 7.0,
          y: 1.85,
          w: 5.4,
          h: 4.75,
          sizing: { type: "contain", w: 5.4, h: 4.75 },
        });
      } else {
        slide.addText(dp.title, {
          x: 7.15,
          y: 3.4,
          w: 5.1,
          h: 1.6,
          fontFace: font.titleFont,
          fontSize: 24,
          bold: true,
          color: ink,
          align: "center",
          valign: "middle",
        });
      }
      slide.addShape(pptx.ShapeType.star10, {
        x: 11.82,
        y: 1.25,
        w: 1.05,
        h: 1.05,
        fill: { color: hex(scheme.primary) },
        line: { color: ink, pt: 2 },
      });
    } else if (dp.layoutKind === "numbered-grid") {
      // 2x2 Numbered Doodle Cards matching 7.jpg
      slide.addText(dp.title.toUpperCase(), {
        x: 0.8,
        y: 0.48,
        w: 11.733,
        h: 0.95,
        fontFace: font.titleFont,
        fontSize: font.sizes.pageTitle,
        bold: true,
        color: ink,
        align: "center",
        valign: "middle",
      });

      const cards = expandBulletsForCards(dp.bullets, 4);
      cards.forEach((text, cIdx) => {
        const col = cIdx % 2;
        const row = Math.floor(cIdx / 2);
        const cx = col === 0 ? 1.55 : 7.45;
        const cy = row === 0 ? 1.78 : 4.42;
        const cw = 4.95;
        const ch = 2.22;

        slide.addShape(pptx.ShapeType.roundRect, {
          x: cx,
          y: cy,
          w: cw,
          h: ch,
          fill: { color: hex(scheme.cardBg) },
          line: { color: ink, pt: 2.2 },
          rectRadius: 0.25,
        });

        // Overlapping Numbered Circle Badge on Left Edge
        slide.addShape(pptx.ShapeType.ellipse, {
          x: cx - 0.52,
          y: cy + (ch - 1.05) / 2,
          w: 1.05,
          h: 1.05,
          fill: { color: badgePalette[cIdx % badgePalette.length] },
          line: { color: ink, pt: 2.2 },
        });
        slide.addText(String(cIdx + 1), {
          x: cx - 0.52,
          y: cy + (ch - 1.05) / 2,
          w: 1.05,
          h: 1.05,
          fontFace: font.titleFont,
          fontSize: 32,
          bold: true,
          color: ink,
          align: "center",
          valign: "middle",
        });

        slide.addText(text, {
          x: cx + 0.66,
          y: cy + 0.2,
          w: cw - 0.88,
          h: ch - 0.4,
          fontFace: font.bodyFont,
          fontSize: 17,
          color: ink,
          align: "left",
          valign: "middle",
        });
      });
    } else if (dp.layoutKind === "three-columns") {
      // 3-Column Protruding Pill-Tab Cards matching 14.jpg
      slide.addText(dp.title.toUpperCase(), {
        x: 0.8,
        y: 0.4,
        w: 11.733,
        h: 0.82,
        fontFace: font.titleFont,
        fontSize: font.sizes.pageTitle,
        bold: true,
        color: ink,
        align: "center",
        valign: "middle",
      });

      const cols = expandBulletsForCards(dp.bullets, 3);
      const colCount = Math.min(3, Math.max(1, cols.length));
      const cw = colCount === 3 ? 3.65 : colCount === 2 ? 5.3 : 8.6;
      const gap = 0.45;
      const totalW = colCount * cw + (colCount - 1) * gap;
      const startX = (13.333 - totalW) / 2;
      const tabLabels = isFilipinoSlide
        ? ["UNA", "IKALAWA", "IKATLO"]
        : ["FIRST", "SECOND", "THIRD"];
      const tabPalette = [
        hex(scheme.secondary),
        hex(scheme.accent),
        hex(scheme.primary),
      ];

      cols.slice(0, colCount).forEach((text, cIdx) => {
        const cx = startX + cIdx * (cw + gap);
        const cy = 1.62;
        const ch = 5.15;

        slide.addShape(pptx.ShapeType.roundRect, {
          x: cx,
          y: cy,
          w: cw,
          h: ch,
          fill: { color: hex(scheme.cardBg) },
          line: { color: ink, pt: 2.2 },
          rectRadius: 0.26,
        });

        slide.addShape(pptx.ShapeType.homePlate, {
          x: cx - 0.06,
          y: cy - 0.22,
          w: Math.min(2.25, cw * 0.65),
          h: 0.58,
          fill: { color: tabPalette[cIdx % tabPalette.length] },
          line: { color: ink, pt: 2.2 },
        });
        slide.addText(tabLabels[cIdx] || `PART ${cIdx + 1}`, {
          x: cx - 0.04,
          y: cy - 0.22,
          w: Math.min(2.05, cw * 0.6),
          h: 0.58,
          fontFace: font.titleFont,
          fontSize: 16,
          bold: true,
          color: ink,
          align: "center",
          valign: "middle",
        });

        slide.addText(text, {
          x: cx + 0.28,
          y: cy + 0.58,
          w: cw - 0.56,
          h: ch - 0.85,
          fontFace: font.bodyFont,
          fontSize: 18,
          color: ink,
          align: "left",
          valign: "top",
        });
      });
    } else if (dp.layoutKind === "centered-story") {
      // Centered Story / Concept Slide matching 4.jpg
      slide.addText(dp.title.toUpperCase(), {
        x: 1.0,
        y: 0.85,
        w: 11.333,
        h: 1.15,
        fontFace: font.titleFont,
        fontSize: 38,
        bold: true,
        color: ink,
        align: "center",
        valign: "middle",
      });

      slide.addText(dp.bullets.join("  "), {
        x: 1.65,
        y: 2.25,
        w: 10.033,
        h: 3.35,
        fontFace: font.bodyFont,
        fontSize: 22,
        color: ink,
        align: "center",
        valign: "top",
      });

      // Decorative Bottom Starbursts & Dots
      slide.addShape(pptx.ShapeType.star8, {
        x: 0.35,
        y: 5.55,
        w: 1.45,
        h: 1.45,
        fill: { color: hex(scheme.accent) },
        line: { color: ink, pt: 2.2 },
      });
      slide.addShape(pptx.ShapeType.star10, {
        x: 3.4,
        y: 5.95,
        w: 1.3,
        h: 1.3,
        fill: { color: hex(scheme.primary) },
        line: { color: ink, pt: 2.2 },
      });
      slide.addShape(pptx.ShapeType.star8, {
        x: 9.6,
        y: 5.85,
        w: 1.35,
        h: 1.35,
        fill: { color: hex(scheme.secondary) },
        line: { color: ink, pt: 2.2 },
      });
      slide.addShape(pptx.ShapeType.star10, {
        x: 11.65,
        y: 5.1,
        w: 1.4,
        h: 1.4,
        fill: { color: hex(scheme.primary) },
        line: { color: ink, pt: 2.2 },
      });
    } else if (dp.layoutKind === "activity-grid") {
      // Adaptive Illustrated Activity Grid (1, 2, or 2x2 balanced layout)
      slide.addText(dp.title.toUpperCase(), {
        x: 0.85,
        y: 0.55,
        w: 11.6,
        h: 0.9,
        fontFace: font.titleFont,
        fontSize: font.sizes.pageTitle,
        bold: true,
        color: ink,
        align: "left",
        valign: "middle",
      });

      const tasks = expandBulletsForCards(dp.bullets, 4);
      const subLabels =
        tasks.length === 1
          ? isFilipinoSlide
            ? ["GAWAIN NATIN"]
            : ["OUR ACTIVITY"]
          : isFilipinoSlide
          ? ["GAWAIN 1", "GAWAIN 2", "GAWAIN 3", "GAWAIN 4"]
          : ["ACTIVITY 1", "ACTIVITY 2", "ACTIVITY 3", "ACTIVITY 4"];

      if (tasks.length === 1) {
        const bx = 1.1;
        const by = 2.15;
        const bw = 11.13;
        const bh = 3.6;

        slide.addShape(pptx.ShapeType.roundRect, {
          x: bx,
          y: by,
          w: bw,
          h: bh,
          fill: { color: hex(scheme.cardBg) },
          line: { color: ink, pt: 2.2 },
          rectRadius: 0.25,
        });
        slide.addShape(pptx.ShapeType.ellipse, {
          x: bx + 0.55,
          y: by + 1.05,
          w: 1.45,
          h: 1.45,
          fill: { color: badgePalette[0] },
          line: { color: ink, pt: 2.2 },
        });
        slide.addText("1", {
          x: bx + 0.55,
          y: by + 1.05,
          w: 1.45,
          h: 1.45,
          fontFace: font.titleFont,
          fontSize: 36,
          bold: true,
          color: ink,
          align: "center",
          valign: "middle",
        });
        slide.addText(subLabels[0], {
          x: bx + 2.35,
          y: by + 0.55,
          w: bw - 2.8,
          h: 0.6,
          fontFace: font.titleFont,
          fontSize: 24,
          bold: true,
          color: ink,
          align: "left",
          valign: "middle",
        });
        slide.addText(tasks[0], {
          x: bx + 2.35,
          y: by + 1.25,
          w: bw - 2.8,
          h: 2.0,
          fontFace: font.bodyFont,
          fontSize: 21,
          color: ink,
          align: "left",
          valign: "top",
        });
      } else if (tasks.length === 2) {
        const cardW = 5.65;
        const cardH = 3.65;
        const by = 2.1;

        tasks.forEach((task, tIdx) => {
          const bx = tIdx === 0 ? 0.85 : 6.83;
          slide.addShape(pptx.ShapeType.roundRect, {
            x: bx,
            y: by,
            w: cardW,
            h: cardH,
            fill: { color: hex(scheme.cardBg) },
            line: { color: ink, pt: 2.2 },
            rectRadius: 0.24,
          });
          slide.addShape(pptx.ShapeType.ellipse, {
            x: bx + 0.35,
            y: by + 1.15,
            w: 1.25,
            h: 1.25,
            fill: { color: badgePalette[tIdx % badgePalette.length] },
            line: { color: ink, pt: 2.2 },
          });
          slide.addText(String(tIdx + 1), {
            x: bx + 0.35,
            y: by + 1.15,
            w: 1.25,
            h: 1.25,
            fontFace: font.titleFont,
            fontSize: 32,
            bold: true,
            color: ink,
            align: "center",
            valign: "middle",
          });
          slide.addText(subLabels[tIdx], {
            x: bx + 1.8,
            y: by + 0.45,
            w: cardW - 2.1,
            h: 0.55,
            fontFace: font.titleFont,
            fontSize: 21,
            bold: true,
            color: ink,
            align: "left",
            valign: "middle",
          });
          slide.addText(task, {
            x: bx + 1.8,
            y: by + 1.05,
            w: cardW - 2.1,
            h: 2.25,
            fontFace: font.bodyFont,
            fontSize: 18,
            color: ink,
            align: "left",
            valign: "top",
          });
        });
      } else {
        tasks.forEach((task, tIdx) => {
          const col = tIdx % 2;
          const row = Math.floor(tIdx / 2);
          const bx = col === 0 ? 0.85 : 6.85;
          const by = row === 0 ? 1.85 : 4.45;

          slide.addShape(pptx.ShapeType.ellipse, {
            x: bx,
            y: by + 0.25,
            w: 1.25,
            h: 1.25,
            fill: { color: badgePalette[tIdx % badgePalette.length] },
            line: { color: ink, pt: 2.2 },
          });
          slide.addText(String(tIdx + 1), {
            x: bx,
            y: by + 0.25,
            w: 1.25,
            h: 1.25,
            fontFace: font.titleFont,
            fontSize: 32,
            bold: true,
            color: ink,
            align: "center",
            valign: "middle",
          });

          slide.addText(subLabels[tIdx] || `ITEM ${tIdx + 1}`, {
            x: bx + 1.48,
            y: by,
            w: 4.1,
            h: 0.5,
            fontFace: font.titleFont,
            fontSize: 20,
            bold: true,
            color: ink,
            align: "left",
            valign: "middle",
          });

          slide.addText(task, {
            x: bx + 1.48,
            y: by + 0.52,
            w: 4.15,
            h: 1.65,
            fontFace: font.bodyFont,
            fontSize: 17,
            color: ink,
            align: "left",
            valign: "top",
          });
        });
      }
    } else if (
      dp.layoutKind === "integration-matrix" &&
      dp.integrations &&
      dp.integrations.length > 0
    ) {
      slide.addText(dp.title.toUpperCase(), {
        x: 0.7,
        y: 0.45,
        w: 11.9,
        h: 0.8,
        fontFace: font.titleFont,
        fontSize: font.sizes.pageTitle,
        bold: true,
        color: ink,
        align: "center",
        valign: "middle",
      });
      dp.integrations.slice(0, 4).forEach((item, iIdx) => {
        const col = iIdx % 2;
        const row = Math.floor(iIdx / 2);
        const cx = 0.7 + col * 6.05;
        const cy = 1.6 + row * 2.55;
        slide.addShape(pptx.ShapeType.roundRect, {
          x: cx,
          y: cy,
          w: 5.85,
          h: 2.3,
          fill: { color: hex(item.bgColor) },
          line: { color: ink, pt: 2 },
          rectRadius: 0.18,
        });
        slide.addText(item.label, {
          x: cx + 0.25,
          y: cy + 0.18,
          w: 5.35,
          h: 0.45,
          fontFace: font.titleFont,
          fontSize: 19,
          bold: true,
          color: ink,
          align: "left",
          valign: "top",
        });
        slide.addText(item.text, {
          x: cx + 0.25,
          y: cy + 0.68,
          w: 5.35,
          h: 1.45,
          fontFace: font.bodyFont,
          fontSize: 17,
          color: ink,
          align: "left",
          valign: "top",
        });
      });
    } else {
      // Starburst Wrap-Up & Assignment Giant Outlined Banner matching 2.jpg
      slide.addShape(pptx.ShapeType.roundRect, {
        x: 1.25,
        y: 1.25,
        w: 10.833,
        h: 5.15,
        fill: { color: hex(scheme.cardBg) },
        line: { color: ink, pt: 2.6 },
        rectRadius: 0.32,
      });

      slide.addShape(pptx.ShapeType.star10, {
        x: 11.15,
        y: 0.68,
        w: 1.55,
        h: 1.55,
        fill: { color: hex(scheme.primary) },
        line: { color: ink, pt: 2.2 },
      });

      slide.addText(dp.title.toUpperCase(), {
        x: 1.75,
        y: 1.55,
        w: 9.2,
        h: 0.95,
        fontFace: font.titleFont,
        fontSize: font.sizes.pageTitle,
        bold: true,
        color: ink,
        align: "left",
        valign: "middle",
      });

      dp.bullets.slice(0, 4).forEach((item, bIdx) => {
        const iy = 2.68 + bIdx * 0.88;
        slide.addShape(pptx.ShapeType.ellipse, {
          x: 1.78,
          y: iy + 0.06,
          w: 0.36,
          h: 0.36,
          fill: { color: badgePalette[bIdx % badgePalette.length] },
          line: { color: ink, pt: 1.8 },
        });
        slide.addText(item, {
          x: 2.28,
          y: iy,
          w: 9.3,
          h: 0.78,
          fontFace: font.bodyFont,
          fontSize: 19,
          color: ink,
          align: "left",
          valign: "top",
        });
      });
    }

    // Subtle School Crest / Logo
    if (
      settings.logoPosition !== "none" &&
      /^data:image\/(png|jpeg|jpg);base64,/i.test(logoDataUri)
    ) {
      const size = 0.62;
      const lx = settings.logoPosition.includes("left") ? 0.35 : 13.333 - size - 0.35;
      const ly = settings.logoPosition.includes("bottom") ? 7.5 - size - 0.28 : 0.28;
      slide.addImage({ data: logoDataUri, x: lx, y: ly, w: size, h: size });
    }

    // Page number
    if (settings.pageNumberPosition !== "none" && dp.layoutKind !== "cover") {
      const align =
        settings.pageNumberPosition === "bottom-left"
          ? "left"
          : settings.pageNumberPosition === "bottom-right"
          ? "right"
          : "center";
      slide.addText(`${dp.page} / ${designPages.length}`, {
        x: 0.7,
        y: 7.04,
        w: 11.9,
        h: 0.34,
        fontFace: font.bodyFont,
        fontSize: 13,
        bold: true,
        color: hex(scheme.textSecondary),
        align,
        valign: "middle",
      });
    }
  });

  if (typeof window !== "undefined") {
    return (await pptx.write({ outputType: "blob" })) as Blob;
  }
  return (await pptx.write({ outputType: "arraybuffer" })) as ArrayBuffer;
}

export async function downloadSlideBotEditablePptx(
  designPages: SlideBotDesignPage[],
  settings: SlideBotSettings,
  plan: LessonPlan,
  profile?: TeacherProfile,
  allMaterials: Record<number, PageMaterial[]> = {}
): Promise<void> {
  const blob = (await generateSlideBotEditablePptx(
    designPages,
    settings,
    plan,
    profile,
    allMaterials
  )) as Blob;
  saveAs(blob, `${getSafeDeckFilename(plan)}.pptx`);
}

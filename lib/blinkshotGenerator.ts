import type { LessonPlan } from "./types";
import { createTimeoutSignal, postBackendJson } from "./apiClient";

/**
 * 100% Wordless Real-Time Lesson & Story Image Generator (All 5 Subjects)
 * Step 1: Translates any Filipino, Language, Science, Math, or RVE lesson into a pure English
 *         visual-only scene description via Gemini Text AI (or deterministic visual sanitizer offline)
 *         — stripping all titles, quotes, numbers, signs, boards, and teacher instructions.
 * Step 2: Generates high-resolution wordless artwork across a 4-tier free keyless failover pool:
 *         1) Black Forest Labs FLUX.1-schnell (HF Space)
 *         2) MultimodalArt FLUX.1-merged (HF Space)
 *         3) Stability AI SD 3.5 Large Turbo (HF Space, with explicit anti-text negative prompt)
 *         4) AI Horde Free Fast Queue (512x512, with explicit anti-text negative prompt)
 * Step 3: Converts WebP outputs to standard JPEG data URIs for Web, PDF, Word (.docx), and PPTX.
 */

export const BLINKSHOT_PRIMARY_MODEL =
  "black-forest-labs/FLUX.1-schnell" as const;

export const HF_FLUX_SPACE_URLS = [
  "https://black-forest-labs-flux-1-schnell.hf.space",
  "https://multimodalart-flux-1-merged.hf.space",
  "https://stabilityai-stable-diffusion-3-5-large-turbo.hf.space",
] as const;

const GEMINI_SCENE_MODELS = [
  "gemini-flash-lite-latest",
  "gemini-flash-latest",
  "gemini-3-flash-preview",
] as const;

const STRICT_NEGATIVE_TEXT_PROMPT =
  "photorealistic, photograph, realistic photo, adult, grownup, man, woman, teenager, deformed anatomy, extra limbs, extra fingers, mutated hands, distorted face, creepy face, ugly, blurry, oil smear, melted, disfigured, crowd, surreal, abstract, text, words, letters, alphabet, numbers, digits, typography, title, heading, caption, subtitle, banner, ribbon, label, sign, signboard, poster, chart, blackboard, chalkboard, whiteboard, speech bubble, thought bubble, watermark, logo, signature, UI, frame, border, book cover text";

const BLINKSHOT_CACHE_STORAGE_KEY = "kat_lesson_image_cache_v1";
const BLINKSHOT_CACHE_MAX_ENTRIES = 8;
const inflightGenerationMap = new Map<string, Promise<string | null>>();

export const BLINKSHOT_WIDTH = 1024;
export const BLINKSHOT_HEIGHT = 768;
export const BLINKSHOT_STEPS = 4;
export const BLINKSHOT_ITERATIVE_SEED = 123;

export const BLINKSHOT_STYLE_SLUGS = [
  "storybook",
  "watercolor",
  "vibrant",
  "cinematic",
  "minimal",
  "pop-art",
  "retro",
  "fantasy",
] as const;

export type BlinkshotStyleSlug = (typeof BLINKSHOT_STYLE_SLUGS)[number];

export const BLINKSHOT_STYLE_LABELS: Record<BlinkshotStyleSlug, string> = {
  storybook: "Children's Storybook",
  watercolor: "Soft Watercolor",
  vibrant: "Vibrant Classroom",
  cinematic: "Cinematic Realism",
  minimal: "Clean Minimal",
  "pop-art": "Playful Pop-Art",
  retro: "Vintage Poster",
  fantasy: "Whimsical Wonder",
};

export const BLINKSHOT_STYLE_PROMPTS: Record<BlinkshotStyleSlug, string> = {
  storybook:
    "Crisp 2D children's storybook illustration, 1 to 3 cheerful Filipino children max with clear natural faces and hands, warm morning sunlight, clean uncluttered scenery, full-bleed wordless artwork with zero text or symbols.",
  watercolor:
    "Crisp 2D watercolor children's storybook illustration, 1 to 3 cheerful Filipino children with clear natural faces and hands, gentle brushstrokes, soft pastel scenery, full-bleed wordless artwork with zero text or symbols.",
  vibrant:
    "Crisp 2D cheerful children's storybook artwork, 1 to 3 smiling Filipino children with clear faces and hands, bright harmonious colors, clean uncluttered scenery, full-bleed wordless artwork with zero text or symbols.",
  cinematic:
    "Warm sunlit children's illustration, 1 to 3 expressive Filipino children with clear faces and hands, natural depth and clean scenery, full-bleed wordless artwork with zero text or symbols.",
  minimal:
    "Clean flat 2D children's storybook illustration, 1 to 3 cheerful Filipino children with clear simple shapes, soft pastel backdrop, full-bleed wordless artwork with zero text or symbols.",
  "pop-art":
    "Playful clean-line cartoon children's storybook illustration, 1 to 3 smiling Filipino children with clear faces and hands, bright primary colors, plain clean backdrop, zero text or symbols.",
  retro:
    "Charming mid-century 2D children's picture-book illustration, 1 to 3 cheerful Filipino children with clear faces and hands, warm nostalgic palette, full-bleed wordless artwork with zero text or symbols.",
  fantasy:
    "Whimsical crisp 2D children's storybook illustration, 1 to 3 happy Filipino children with clear faces and hands, magical warm golden light, clean scenery, zero text or symbols.",
};

export interface BlinkshotLessonContext {
  title: string;
  subject: string;
  gradeLabel: string;
  hasStory: boolean;
  storyTitle: string;
  storyExcerpt: string;
  contextSummary: string;
  caption: string;
}

/**
 * Deterministically strips all quotes, lesson/page numbers, teacher meta-instructions,
 * and text-bearing classroom props so diffusion models NEVER render banners, signs, or gibberish text.
 */
export function sanitizeToWordlessVisualPrompt(raw: string): string {
  let cleaned = (raw || "")
    // Remove all straight and curly quotes so FLUX never interprets quoted text as a title/caption
    .replace(/["'“”‘’«»`]/g, " ")
    // Remove parenthetical remarks which often contain instructions or answers
    .replace(/\([^)]*\)/g, " ")
    // Remove lesson, unit, week, and page prefixes without touching normal words starting with 'p'
    .replace(/\bpp?\.\s*\d+(?:\s*[-–]\s*\d+)?/gi, " ")
    .replace(
      /\b(?:lessons?|aralin|units?|yunit|weeks?|linggo|pages?|pahina|items?|steps?|gawain|parts?|bahagi)\b\s*(?:#\s*)?(?:\d+\b|[ivx]+\b)?\s*[:.\-–—]?/gi,
      " "
    )
    // Remove common pedagogical / instructional prefixes
    .replace(
      /\b(?:show and tell|demonstration|practice and drill|play\s*based?|art of questioning|panimula|kuwento|kwento|pagganyak|motivation|lectio|oratio|guide questions?|takdang[- ]aralin)\s*[:.\-–—]?/gi,
      " "
    )
    .replace(
      /\b(?:the teachers?\s+will\s+(?:show|present|read|ask|guide|model|demonstrate|explain|introduce|discuss)|present\s+real|ipapakita\s+ng\s+guro|ipapakilala\s+ng\s+guro|babasahin\s+ng\s+guro|magpapakita\s+ang\s+guro|tatanungin\s+ng\s+guro|hihingi\s+ang\s+guro)\b/gi,
      " "
    )
    // Replace text-bearing classroom objects with wordless visual objects
    .replace(
      /\b(?:flashcards?|worksheets?|worktexts?|notebooks?|textbooks?|storybooks?|books?|signs?|signboards?|banners?|posters?|charts?|labels?|captions?|subtitles?|blackboards?|chalkboards?|whiteboards?|boards?|letters?|alphabets?|words?|sentences?|pangungusap|salita|titik|pantig|patlang)\b/gi,
      "colorful classroom objects"
    )
    // Remove standalone digits/numbers that cause models to paint giant numbers
    .replace(/\b\d+\b/g, " ")
    // Remove colons/semicolons/slashes that look like title/subtitle separators
    .replace(/[:;/\\|]+/g, ", ")
    .replace(/\s*,\s*,+/g, ", ")
    .replace(/\s+/g, " ")
    .trim();

  if (cleaned.length < 12) {
    cleaned =
      "Happy young Filipino elementary children exploring nature and learning together in a bright sunlit garden";
  }

  return cleaned.slice(0, 260).replace(/[,.\s]+$/, "");
}

function buildOfflineSubjectVisualFallback(
  subject: string,
  title: string,
  hasStory: boolean,
  rawContext: string
): string {
  const subj = subject.toLowerCase();
  const combined = `${title} ${rawContext}`.toLowerCase();

  if (subj.includes("math")) {
    return "Cheerful young Filipino kindergarten children sitting together at a warm wooden table grouping colorful wooden blocks, bright red apples, and toy shapes in a sunlit room";
  }
  if (subj.includes("science")) {
    if (/sense|eye|ear|nose|tongue|skin/.test(combined)) {
      return "Happy young Filipino children outdoors in a sunlit garden smelling colorful flowers, listening to singing birds, and looking at a bright butterfly";
    }
    if (/animal|pet|living/.test(combined)) {
      return "Smiling young Filipino children gently observing friendly farm animals, a puppy, a kitten, and colorful birds in a green sunlit meadow";
    }
    if (/plant|tree|leaf|flower/.test(combined)) {
      return "Joyful young Filipino children watering green plants and blooming yellow flowers in a sunny school garden";
    }
    return "Curious young Filipino children exploring nature, green leaves, flowers, and butterflies outdoors in warm morning sunlight";
  }
  if (subj.includes("rve")) {
    if (
      /\b(?:baby jesus|nativity|mary and joseph|manger|bible story)\b/i.test(
        combined
      )
    ) {
      return "Gentle warm 2D children's storybook cartoon of Baby Jesus with Mary and Joseph smiling under warm golden morning light, peaceful clean scenery, zero text";
    }
    if (/\b(?:school|morning|class|pray|friend|share|kind)\b/i.test(combined)) {
      return "Cheerful young Filipino elementary children smiling warmly together in a bright sunlit classroom with colorful pencils and school bags, helping each other joyfully, zero text";
    }
    return "Kind young Filipino children helping one another and praying joyfully in a peaceful sunlit garden with blooming flowers, zero text";
  }
  if (subj.includes("filipino")) {
    if (/lider|leader/.test(combined)) {
      return "Helpful young Filipino child leader smiling and guiding happy classmates as they tidy toys and plant flowers together in a sunny courtyard";
    }
    if (/sapatos|sinturon|siso/.test(combined)) {
      return "Smiling young Filipino boy neatly polishing his clean shoes beside his loving mother in a cozy sunlit Filipino home";
    }
    if (hasStory) {
      return "Expressive young Filipino children and friendly animal characters in a vibrant Philippine village garden scene under warm morning sunlight";
    }
    return "Happy young Filipino Grade One children smiling and interacting warmly in a cozy sunlit Philippine neighborhood scene";
  }
  // Language / default
  if (/house|home|room|family/.test(combined)) {
    return "Warm cozy Filipino family living room with happy children tidying cushions and toys beside a sunny window";
  }
  const sanitizedTopic = sanitizeToWordlessVisualPrompt(`${title}, ${rawContext}`);
  return `Cheerful young Filipino children in a warm sunlit scene showing ${sanitizedTopic}`;
}

export function extractBlinkshotLessonContext(
  plan: LessonPlan
): BlinkshotLessonContext {
  if (plan.templateType === "matatag") {
    const title = (plan.subjectMatter.paksa || "Aralin sa Filipino").trim();
    const steps = plan.procedures?.discussion?.steps || [];
    const motivation = plan.procedures?.motivation || "";
    const questions = plan.procedures?.discussion?.guideQuestions || [];
    const combined = [title, motivation, ...steps, ...questions].join(" ");

    const hasStory =
      /\b(kuwento|kwento|story|fable|pabula|parabula|alamat|tauhan|lider|gamu-gamo|siso|leon|daga|pagong|matsing)\b/i.test(
        combined
      );

    const storyStep =
      steps.find((s) =>
        /\b(kuwento|kwento|tauhan|pabula|alamat|binasa|pakikinig)\b/i.test(s)
      ) ||
      steps[0] ||
      motivation;

    const cleanSnippet = (storyStep || title)
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 180);

    return {
      title,
      subject: "Filipino",
      gradeLabel: plan.gradeSection || "Grade 1",
      hasStory,
      storyTitle: title,
      storyExcerpt: cleanSnippet,
      contextSummary: [
        cleanSnippet,
        ...(plan.illustrationPanels || []).slice(0, 2),
      ]
        .filter(Boolean)
        .join("; ")
        .slice(0, 220),
      caption: hasStory
        ? `Tagpo mula sa Kuwento: ${title}`
        : `Larawan para sa Aralin: ${title}`,
    };
  }

  const title = (
    plan.subjectMatter?.lesson ||
    plan.adidse?.lessonTitle ||
    `${plan.subject} Lesson`
  ).trim();
  const strategies = plan.procedures?.learningStrategies || [];
  const stratText = strategies
    .map((s) => `${s.title || ""} ${s.instructions || ""}`.trim())
    .filter(Boolean);
  const motivation = plan.procedures?.motivation || "";
  const lectio = plan.adidse?.lectio || "";
  const combined = [title, motivation, lectio, ...stratText].join(" ");

  const hasStory =
    /\b(story|stories|fable|tale|parable|character|characters|plot|myth|legend)\b/i.test(
      combined
    );

  const primaryContext =
    (hasStory && lectio ? lectio : "") ||
    stratText[0] ||
    motivation.split("\n")[0] ||
    title;
  const cleanSnippet = primaryContext
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 180);

  return {
    title,
    subject: plan.subject || "Lesson",
    gradeLabel: plan.gradeLevel || "Kinder 2",
    hasStory,
    storyTitle: title,
    storyExcerpt: cleanSnippet,
    contextSummary: [
      cleanSnippet,
      ...(plan.illustrationPanels || []).slice(0, 2),
    ]
      .filter(Boolean)
      .join("; ")
      .slice(0, 220),
    caption: hasStory
      ? `Story Illustration: ${title}`
      : `Lesson Illustration: ${title}`,
  };
}

export function buildBlinkshotPromptFromPlan(plan: LessonPlan): string {
  if (plan.blinkshotPrompt && plan.blinkshotPrompt.trim().length > 10) {
    return sanitizeToWordlessVisualPrompt(plan.blinkshotPrompt);
  }
  const ctx = extractBlinkshotLessonContext(plan);
  return buildOfflineSubjectVisualFallback(
    ctx.subject,
    ctx.title,
    ctx.hasStory,
    ctx.contextSummary
  );
}

/**
 * Uses the built-in Gemini Text AI to translate ANY lesson plan (Filipino, Language, Science, Math, or RVE)
 * into a pure 1-sentence English visual scene with ZERO titles, quotes, digits, signs, or text-bearing props.
 */
export async function synthesizeVisualOnlyPromptWithGemini(
  plan: LessonPlan,
  _customGeminiKey?: string,
  variationSeed?: number
): Promise<string> {
  const fallback = buildBlinkshotPromptFromPlan(plan);
  const ctx = extractBlinkshotLessonContext(plan);
  const framingAngles = [
    "Show children front-facing looking cheerful and engaged.",
    "Set the scene in a bright sunlit classroom table with concrete school objects.",
    "Set the scene in a sunny outdoor school garden with warm morning light.",
    "Show two classmates cooperating joyfully side by side.",
  ];
  const variationHint =
    typeof variationSeed === "number"
      ? `\nVariation cue: ${framingAngles[Math.abs(variationSeed) % framingAngles.length]}`
      : "";

  const prompt = `You write pure WORDLESS children's storybook scene descriptions for an AI image generator.
Convert this ${ctx.gradeLabel} ${ctx.subject} lesson into ONE single clear English visual sentence (20 to 32 words) describing ONLY 1 to 3 cheerful Filipino children facing toward the viewer, concrete physical objects, a simple real-world action, and a bright clean setting.

Lesson Subject: ${ctx.subject}
Lesson Topic: ${ctx.title}
Lesson Context: ${ctx.contextSummary}${variationHint}

STRICT RULES:
- Output ONLY one simple, grounded English visual sentence.
- Depict 1 to 3 cheerful Filipino children max (NEVER a crowd, NEVER show backs turned to camera, NEVER deformed hands or floating shapes) doing a concrete relatable classroom, family, prayer, or play activity.
- Translate any Filipino/Tagalog words into clear English visual actions and objects.
- Keep the scene cheerful, bright, grounded, and easy to illustrate — NEVER abstract or surreal scenes, NEVER show a teacher holding up pictures, cards, worksheets, or charts.
- NEVER include quotation marks, titles, lesson numbers, digits, words, letters, signs, posters, banners, labels, boards, chalkboards, or open books with writing.`;

  try {
    const data = await postBackendJson<{ text?: string }>(
      "/api/ai/scene-prompt",
      {
        prompt,
        temperature: typeof variationSeed === "number" ? 0.65 : 0.35,
        maxOutputTokens: 90,
      },
      10_000
    );
    const rawText = (data?.text || "").trim();
    if (rawText.length > 20) {
      return sanitizeToWordlessVisualPrompt(rawText);
    }
  } catch {
    // Fall back deterministically offline when backend proxy is unreachable
  }

  return fallback;
}

export interface BlinkshotGenerationRequest {
  prompt: string;
  style?: BlinkshotStyleSlug;
  iterativeMode?: boolean;
  apiKey?: string;
  seed?: number;
}

export function buildBlinkshotPayload(input: BlinkshotGenerationRequest) {
  const styleSlug: BlinkshotStyleSlug =
    input.style && BLINKSHOT_STYLE_PROMPTS[input.style]
      ? input.style
      : "storybook";
  const cleanScene = sanitizeToWordlessVisualPrompt(input.prompt);
  const styleLead =
    styleSlug === "cinematic"
      ? "Warm sunlit 2D storybook artwork of"
      : styleSlug === "watercolor"
      ? "Soft watercolor 2D children's book illustration of"
      : styleSlug === "pop-art"
      ? "Playful clean-line 2D cartoon children's book illustration of"
      : "2D children's storybook cartoon illustration of";
  const effectivePrompt = `${styleLead} ${cleanScene}. ${BLINKSHOT_STYLE_PROMPTS[styleSlug]}`;
  const seed =
    typeof input.seed === "number"
      ? input.seed
      : input.iterativeMode
      ? BLINKSHOT_ITERATIVE_SEED
      : Math.floor(Math.random() * 1_000_000);

  return {
    effectivePrompt,
    model: BLINKSHOT_PRIMARY_MODEL,
    width: BLINKSHOT_WIDTH,
    height: BLINKSHOT_HEIGHT,
    steps: BLINKSHOT_STEPS,
    seed,
  };
}

/**
 * Converts any fetched image Blob (including WebP from FLUX.1-schnell or AI Horde)
 * into a standard `data:image/jpeg;base64,...` URI so Web Preview, Print PDF,
 * Word (.docx), and SlideBot PowerPoint (.pptx) all embed it seamlessly.
 */
async function blobToJpegDataUri(
  blob: Blob,
  cropBottomFraction = 0
): Promise<string | null> {
  if (!blob || blob.size < 100) return null;

  if (typeof document !== "undefined" && typeof URL !== "undefined") {
    const objectUrl = URL.createObjectURL(blob);
    try {
      const dataUri = await new Promise<string | null>((resolve) => {
        const img = new Image();
        const timer = setTimeout(() => resolve(null), 8000);
        img.onload = () => {
          clearTimeout(timer);
          try {
            const w = img.naturalWidth || BLINKSHOT_WIDTH;
            const h = img.naturalHeight || BLINKSHOT_HEIGHT;
            const trimRatio =
              cropBottomFraction > 0 && cropBottomFraction < 0.25
                ? cropBottomFraction
                : 0;
            const srcH = Math.max(120, Math.round(h * (1 - trimRatio)));
            const canvas = document.createElement("canvas");
            canvas.width = w;
            canvas.height = srcH;
            const ctx = canvas.getContext("2d");
            if (!ctx) {
              resolve(null);
              return;
            }
            ctx.fillStyle = "#FFFFFF";
            ctx.fillRect(0, 0, w, srcH);
            ctx.drawImage(img, 0, 0, w, srcH, 0, 0, w, srcH);
            resolve(canvas.toDataURL("image/jpeg", 0.92));
          } catch {
            resolve(null);
          }
        };
        img.onerror = () => {
          clearTimeout(timer);
          resolve(null);
        };
        img.src = objectUrl;
      });
      if (dataUri && dataUri.length > 200) return dataUri;
    } finally {
      URL.revokeObjectURL(objectUrl);
    }
  }

  const buf = await blob.arrayBuffer();
  const mime =
    blob.type && blob.type.startsWith("image/") ? blob.type : "image/jpeg";
  if (typeof Buffer !== "undefined") {
    return `data:${mime};base64,${Buffer.from(buf).toString("base64")}`;
  }
  const bytes = new Uint8Array(buf);
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return `data:${mime};base64,${btoa(binary)}`;
}

async function generateViaHuggingFaceSpacePool(
  effectivePrompt: string,
  width: number,
  height: number,
  steps: number,
  seed: number
): Promise<string | null> {
  const safeSeed = Math.max(0, Math.min(2147483647, Math.floor(Math.abs(seed))));

  const spaceConfigs: Array<{ url: string; data: unknown[] }> = [
    {
      url: "https://multimodalart-flux-1-merged.hf.space",
      data: [effectivePrompt, safeSeed, false, width, height, 3.5, 6],
    },
    {
      url: "https://black-forest-labs-flux-1-schnell.hf.space",
      data: [effectivePrompt, safeSeed, false, width, height, steps],
    },
    {
      url: "https://stabilityai-stable-diffusion-3-5-large-turbo.hf.space",
      data: [
        effectivePrompt,
        STRICT_NEGATIVE_TEXT_PROMPT,
        safeSeed,
        false,
        width,
        height,
        0,
        4,
      ],
    },
  ];

  for (const space of spaceConfigs) {
    try {
      const postTimeout = createTimeoutSignal(10000);
      let callRes: Response;
      try {
        callRes = await fetch(`${space.url}/gradio_api/call/infer`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: postTimeout.signal,
          body: JSON.stringify({ data: space.data }),
        });
      } finally {
        postTimeout.cleanup();
      }
      if (!callRes.ok) continue;

      const callJson = (await callRes.json()) as { event_id?: string };
      if (!callJson?.event_id) continue;

      const sseTimeout = createTimeoutSignal(15000);
      let sseRes: Response;
      try {
        sseRes = await fetch(
          `${space.url}/gradio_api/call/infer/${callJson.event_id}`,
          { signal: sseTimeout.signal }
        );
      } finally {
        sseTimeout.cleanup();
      }
      if (!sseRes.ok) continue;

      const sseText = await sseRes.text();
      if (/event:\s*error/i.test(sseText)) {
        if (/ZeroGPU|quota/i.test(sseText)) break;
        continue;
      }

      let imageUrl = "";
      const lines = sseText.split(/\r?\n/);
      for (let i = 0; i < lines.length; i++) {
        if (/^event:\s*complete/i.test(lines[i])) {
          const dataLine = lines
            .slice(i + 1)
            .find((l) => l.startsWith("data:"));
          if (dataLine) {
            try {
              const parsed = JSON.parse(dataLine.replace(/^data:\s*/, ""));
              const first = Array.isArray(parsed) ? parsed[0] : null;
              if (first?.url && typeof first.url === "string") {
                imageUrl = first.url;
              } else if (first?.path && typeof first.path === "string") {
                imageUrl = `${space.url}/gradio_api/file=${first.path}`;
              }
            } catch {
              // fallback to regex below
            }
          }
        }
      }

      if (!imageUrl) {
        const match = sseText.match(/"url"\s*:\s*"(https:\/\/[^"]+)"/);
        if (match?.[1]) imageUrl = match[1];
      }

      if (!imageUrl) continue;

      const imgTimeout = createTimeoutSignal(10000);
      let imgRes: Response;
      try {
        imgRes = await fetch(imageUrl, { signal: imgTimeout.signal });
      } finally {
        imgTimeout.cleanup();
      }
      if (!imgRes.ok) continue;

      const blob = await imgRes.blob();
      const jpegUri = await blobToJpegDataUri(blob);
      if (jpegUri) return jpegUri;
    } catch {
      // Fail over seamlessly to next independent HF Space
    }
  }

  return null;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function buildLessonImageCacheKey(
  subject: string,
  titleOrPrompt: string,
  style: BlinkshotStyleSlug = "storybook"
): string {
  const norm = `${subject}|${titleOrPrompt}|${style}`
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .slice(0, 96);
  return norm;
}

export function getCachedLessonIllustration(cacheKey: string): string | null {
  if (!cacheKey || typeof window === "undefined" || !window.localStorage) {
    return null;
  }
  try {
    const raw = window.localStorage.getItem(BLINKSHOT_CACHE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Array<{ key: string; dataUri: string }>;
    if (!Array.isArray(parsed)) return null;
    const hit = parsed.find((entry) => entry.key === cacheKey);
    return hit?.dataUri && hit.dataUri.startsWith("data:image/") ? hit.dataUri : null;
  } catch {
    return null;
  }
}

export function setCachedLessonIllustration(cacheKey: string, dataUri: string): void {
  if (!cacheKey || !dataUri || typeof window === "undefined" || !window.localStorage) {
    return;
  }
  try {
    const raw = window.localStorage.getItem(BLINKSHOT_CACHE_STORAGE_KEY);
    const existing: Array<{ key: string; dataUri: string }> = raw
      ? JSON.parse(raw)
      : [];
    const next = [
      { key: cacheKey, dataUri },
      ...(Array.isArray(existing) ? existing.filter((e) => e.key !== cacheKey) : []),
    ];
    for (let limit = BLINKSHOT_CACHE_MAX_ENTRIES; limit >= 1; limit--) {
      try {
        window.localStorage.setItem(
          BLINKSHOT_CACHE_STORAGE_KEY,
          JSON.stringify(next.slice(0, limit))
        );
        return;
      } catch {
        // Evict oldest cached images if localStorage quota is tight
      }
    }
  } catch {
    // Ignore storage unavailability
  }
}

async function generateViaPollinations(
  effectivePrompt: string,
  width: number,
  height: number,
  seed: number
): Promise<string | null> {
  const safeSeed = Math.max(
    1,
    Math.min(999999, Math.abs(Math.floor(seed)) || 42)
  );
  const cleanPrompt = effectivePrompt.replace(/\s+/g, " ").trim().slice(0, 420);

  const attempts: Array<{ model: string; seed: number }> = [
    { model: "sana", seed: safeSeed },
    { model: "turbo", seed: ((safeSeed + 137) % 999999) + 1 },
  ];

  for (const attempt of attempts) {
    try {
      const url = `https://image.pollinations.ai/prompt/${encodeURIComponent(
        cleanPrompt
      )}?model=${attempt.model}&width=${width}&height=${height}&nologo=true&safe=true&seed=${attempt.seed}`;
      const t = createTimeoutSignal(10000);
      let res: Response;
      try {
        res = await fetch(url, { signal: t.signal });
      } finally {
        t.cleanup();
      }
      if (!res.ok) continue;

      const contentType = (res.headers.get("content-type") || "").toLowerCase();
      if (!contentType.startsWith("image/")) continue;

      const blob = await res.blob();
      if (!blob || blob.size < 2500) continue;

      const uri = await blobToJpegDataUri(blob, 0.065);
      if (uri) return uri;
    } catch {
      // try next Pollinations variant
    }
  }

  return null;
}

async function generateViaAiHorde(
  effectivePrompt: string,
  seed: number
): Promise<string | null> {
  // Use curated fast 2D anime/cartoon/storybook checkpoints (5 kudos, queue bailout when congested).
  const candidateConfigs: Array<{
    models: string[];
    width: number;
    height: number;
    steps: number;
    cfg_scale: number;
    maxPolls: number;
  }> = [
    {
      models: [
        "Flat-2D Animerge",
        "ToonYou",
        "NeverEnding Dream",
        "Dreamlike Diffusion",
        "AnyLoRA",
        "Anything Diffusion",
      ],
      width: 512,
      height: 384,
      steps: 18,
      cfg_scale: 7,
      maxPolls: 2,
    },
  ];

  const hordePrompt = `${effectivePrompt} ### ${STRICT_NEGATIVE_TEXT_PROMPT}`;

  for (const cfg of candidateConfigs) {
    try {
      const startTimeout = createTimeoutSignal(8000);
      let startRes: Response;
      try {
        startRes = await fetch("https://aihorde.net/api/v2/generate/async", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            apikey: "0000000000",
            "Client-Agent": "KathrynnLessonPlanMaker:1.0:web",
          },
          signal: startTimeout.signal,
          body: JSON.stringify({
            prompt: hordePrompt,
            models: cfg.models,
            params: {
              seed: String(Math.abs(Math.floor(seed))),
              width: cfg.width,
              height: cfg.height,
              steps: cfg.steps,
              cfg_scale: cfg.cfg_scale,
              n: 1,
            },
            r2: true,
          }),
        });
      } finally {
        startTimeout.cleanup();
      }
      if (!startRes.ok) continue;

      const startData = (await startRes.json()) as { id?: string };
      if (!startData?.id) continue;

      for (let attempt = 0; attempt < cfg.maxPolls; attempt++) {
        await sleep(3400);
        const statusTimeout = createTimeoutSignal(6000);
        let statusRes: Response;
        try {
          statusRes = await fetch(
            `https://aihorde.net/api/v2/generate/status/${startData.id}`,
            {
              headers: {
                "Client-Agent": "KathrynnLessonPlanMaker:1.0:web",
              },
              signal: statusTimeout.signal,
            }
          );
        } finally {
          statusTimeout.cleanup();
        }
        if (!statusRes.ok) continue;

        const statusData = (await statusRes.json()) as {
          done?: boolean;
          faulted?: boolean;
          wait_time?: number;
          queue_position?: number;
          generations?: Array<{ img?: string }>;
        };

        if (statusData.faulted) break;
        if (
          typeof statusData.wait_time === "number" &&
          statusData.wait_time > 90 &&
          typeof statusData.queue_position === "number" &&
          statusData.queue_position > 80
        ) {
          // Public queue is heavily backed up; bail out cleanly instead of stalling
          break;
        }
        if (statusData.done && statusData.generations?.[0]?.img) {
          const imgField = statusData.generations[0].img;
          if (imgField.startsWith("http")) {
            const imgTimeout = createTimeoutSignal(10000);
            let r: Response;
            try {
              r = await fetch(imgField, { signal: imgTimeout.signal });
            } finally {
              imgTimeout.cleanup();
            }
            if (!r.ok) break;
            return await blobToJpegDataUri(await r.blob());
          } else {
            const binary =
              typeof atob !== "undefined"
                ? atob(imgField)
                : Buffer.from(imgField, "base64").toString("binary");
            const bytes = new Uint8Array(binary.length);
            for (let i = 0; i < binary.length; i++) {
              bytes[i] = binary.charCodeAt(i);
            }
            const blob = new Blob([bytes], { type: "image/webp" });
            return await blobToJpegDataUri(blob);
          }
        }
      }
    } catch {
      // Try next curated Horde config
    }
  }

  return null;
}

export async function generateBlinkshotImage(
  input: BlinkshotGenerationRequest
): Promise<string | null> {
  const payload = buildBlinkshotPayload(input);
  const styleSlug: BlinkshotStyleSlug =
    input.style && BLINKSHOT_STYLE_PROMPTS[input.style]
      ? input.style
      : "storybook";
  const cacheKey = buildLessonImageCacheKey("global", payload.effectivePrompt, styleSlug);
  const inflightKey =
    typeof input.seed === "number" ? `${cacheKey}_s${input.seed}` : cacheKey;

  if (typeof input.seed !== "number") {
    const cached = getCachedLessonIllustration(cacheKey);
    if (cached) return cached;
  }

  const existingInflight = inflightGenerationMap.get(inflightKey);
  if (existingInflight) {
    return existingInflight;
  }

  const workPromise = (async () => {
    // 1. Primary 3-Space Keyless Hugging Face Pool (FLUX.1-schnell -> FLUX.1-merged -> SD 3.5 Turbo)
    const hfResult = await generateViaHuggingFaceSpacePool(
      payload.effectivePrompt,
      payload.width,
      payload.height,
      payload.steps,
      payload.seed
    );
    if (hfResult) {
      setCachedLessonIllustration(cacheKey, hfResult);
      return hfResult;
    }

    // 2. Keyless Fast CORS Image Engine (Pollinations sana/turbo, zero API key, bottom badge trimmed)
    const pollinationsResult = await generateViaPollinations(
      payload.effectivePrompt,
      payload.width,
      payload.height,
      payload.seed
    );
    if (pollinationsResult) {
      setCachedLessonIllustration(cacheKey, pollinationsResult);
      return pollinationsResult;
    }

    // 3. Curated Clean Backup: Fast 2D Cartoon Checkpoints on AI Horde
    const hordeResult = await generateViaAiHorde(
      payload.effectivePrompt,
      payload.seed
    );
    if (hordeResult) {
      setCachedLessonIllustration(cacheKey, hordeResult);
      return hordeResult;
    }

    return null;
  })();

  inflightGenerationMap.set(inflightKey, workPromise);
  try {
    return await workPromise;
  } finally {
    inflightGenerationMap.delete(inflightKey);
  }
}

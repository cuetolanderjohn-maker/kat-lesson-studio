import {
  buildMatatagSystemPrompt,
  buildLccpSystemPrompt,
  parseLessonPlanResponse,
} from "./prompts";
import { postBackendJson } from "./apiClient";
import type {
  GenerateRequestMeta,
  TeacherProfile,
  LessonPlan,
  TemplateType,
  ImageInput,
  AIProvider,
} from "./types";

export interface ScanRequest {
  images: ImageInput[];
  meta: GenerateRequestMeta;
  profile?: TeacherProfile;
  provider?: AIProvider;
}

/**
 * Universal Multimodal Lesson Plan Generator
 * Routes ALL vision requests securely through the backend API proxy (/api/ai/lesson-plan).
 * Upstream provider credentials (Gemini, Groq, OpenRouter, Mistral) are never shipped
 * to the browser or mobile apps, and arbitrary custom URLs are disabled to prevent SSRF.
 */
export async function generateLessonPlanUniversal(
  req: ScanRequest
): Promise<LessonPlan> {
  const { images, meta, profile } = req;
  const requestedProvider: AIProvider = req.provider || profile?.aiProvider || "gemini";
  const safeProvider: AIProvider =
    requestedProvider === "custom_openai" ? "gemini" : requestedProvider;

  const templateType: TemplateType =
    meta.templateType ||
    (meta.subject === "filipino" ? "matatag" : "lccp");

  const systemInstruction =
    templateType === "matatag"
      ? buildMatatagSystemPrompt(meta, profile)
      : buildLccpSystemPrompt(meta, profile);

  const userPrompt = `Here are the ${images.length} photo(s) of the lesson from the textbook. Deeply read and analyze the story, headings, vocabulary, guide questions, and exercises, and return the complete lesson plan JSON.`;

  const preferredModel =
    safeProvider === "groq"
      ? profile?.groqModel
      : safeProvider === "gemini" && profile?.geminiModel !== "auto"
      ? profile?.geminiModel
      : undefined;

  const data = await postBackendJson<{ text: string; provider?: string }>(
    "/api/ai/lesson-plan",
    {
      images: images.map((img) => ({
        base64Data: img.base64Data,
        mimeType: img.mimeType || "image/jpeg",
      })),
      systemInstruction,
      userPrompt,
      preferredProvider: safeProvider,
      preferredModel,
    },
    50_000
  );

  if (!data?.text || !data.text.trim()) {
    throw new Error("No structured lesson plan returned by the backend AI service.");
  }

  return parseLessonPlanResponse(data.text, templateType);
}

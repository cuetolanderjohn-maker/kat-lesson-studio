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
} from "./types";

export interface ImageInput {
  base64Data: string;
  mimeType: string;
}

export const GEMINI_CANDIDATE_MODELS = [
  "gemini-3.5-flash-lite",
  "gemini-flash-lite-latest",
  "gemini-3.1-flash-lite",
  "gemini-3-flash-preview",
  "gemini-3.8-flash",
  "gemini-flash-latest",
  "gemini-3.5-flash",
  "gemini-3.1-pro-preview",
];

/**
 * Generates a structured lesson plan by calling the secured backend proxy
 * (/api/ai/lesson-plan). Upstream Gemini/Groq API keys stay strictly server-side.
 */
export async function generateLessonPlanWithGemini(
  images: ImageInput[],
  meta: GenerateRequestMeta,
  profile?: TeacherProfile
): Promise<LessonPlan> {
  const templateType: TemplateType =
    meta.templateType ||
    (meta.subject === "filipino" ? "matatag" : "lccp");

  const systemInstruction =
    templateType === "matatag"
      ? buildMatatagSystemPrompt(meta, profile)
      : buildLccpSystemPrompt(meta, profile);

  const userPrompt = `Here are ${images.length} photo(s) of the lesson from the textbook. Analyze the images thoroughly, identify the main lesson, story, exercises, and concepts, and generate the full structured lesson plan according to the schema provided.`;

  const data = await postBackendJson<{ text: string; provider?: string }>(
    "/api/ai/lesson-plan",
    {
      images: images.map((img) => ({
        base64Data: img.base64Data,
        mimeType: img.mimeType || "image/jpeg",
      })),
      systemInstruction,
      userPrompt,
      preferredProvider: "gemini",
      preferredModel:
        profile?.geminiModel && profile.geminiModel !== "auto"
          ? profile.geminiModel
          : undefined,
    },
    45_000
  );

  if (!data?.text || !data.text.trim()) {
    throw new Error("Empty response from AI vision backend.");
  }

  return parseLessonPlanResponse(data.text, templateType);
}

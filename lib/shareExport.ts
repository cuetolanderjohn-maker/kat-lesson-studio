import { saveAs } from "file-saver";
import type { LessonPlan, TeacherProfile } from "./types";
import { generateMatatagDocx, generateLccpDocx } from "./docxGenerator";
import {
  generateSlideBotEditablePptx,
  type SlideBotDesignPage,
  type SlideBotSettings,
  type PageMaterial,
} from "./slideBotEngine";

export type ShareOrDownloadResult = "shared" | "downloaded" | "cancelled";

export function isTouchMobileOrTablet(): boolean {
  if (typeof window === "undefined") return false;
  const ua = navigator.userAgent || "";
  const isIOS =
    /iPad|iPhone|iPod/i.test(ua) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const isAndroid = /Android/i.test(ua);
  return isIOS || isAndroid;
}

export async function shareOrDownloadBlob(
  blob: Blob,
  fileName: string,
  mimeType: string,
  title?: string,
  preferShareSheet = true
): Promise<ShareOrDownloadResult> {
  if (
    preferShareSheet &&
    typeof navigator !== "undefined" &&
    typeof navigator.share === "function" &&
    typeof File !== "undefined" &&
    isTouchMobileOrTablet()
  ) {
    try {
      const file = new File([blob], fileName, { type: mimeType });
      const canShareFiles =
        typeof navigator.canShare === "function"
          ? navigator.canShare({ files: [file] })
          : true;

      if (canShareFiles) {
        await navigator.share({
          title: title || fileName,
          files: [file],
        });
        return "shared";
      }
    } catch (err: unknown) {
      if (err instanceof Error && err.name === "AbortError") {
        return "cancelled";
      }
      console.warn("[ShareExport] Web Share unavailable, falling back to saveAs:", err);
    }
  }

  saveAs(blob, fileName);
  return "downloaded";
}

export function buildDocxFileName(plan: LessonPlan): string {
  const rawTopic =
    plan.templateType === "matatag"
      ? plan.subjectMatter.paksa
      : plan.subjectMatter.lesson;
  const cleanTopic = (rawTopic || "Lesson_Plan")
    .replace(/[^a-zA-Z0-9_-]/g, "_")
    .replace(/_+/g, "_")
    .slice(0, 40);

  return plan.templateType === "matatag"
    ? `${
        plan.gradeSection.toLowerCase().includes("kinder")
          ? "K2-FILIPINO"
          : "GRADE1-FILIPINO-LP"
      }-${cleanTopic}.docx`
    : `K2-${plan.subject.toUpperCase()}-${cleanTopic}.docx`;
}

export function buildPptxFileName(plan: LessonPlan): string {
  const rawTopic =
    plan.templateType === "matatag"
      ? plan.subjectMatter.paksa
      : plan.subjectMatter.lesson;
  const cleanTopic = (rawTopic || "Lesson_Slides")
    .replace(/[^a-zA-Z0-9_-]/g, "_")
    .replace(/_+/g, "_")
    .slice(0, 40);
  return `${plan.subject || "Lesson"}-${cleanTopic}-Slides.pptx`;
}

export async function exportLessonPlanDocx(
  plan: LessonPlan,
  profile?: TeacherProfile,
  preferShareSheet = true
): Promise<ShareOrDownloadResult> {
  const blob =
    plan.templateType === "matatag"
      ? ((await generateMatatagDocx(plan, profile)) as Blob)
      : ((await generateLccpDocx(plan, profile)) as Blob);

  const fileName = buildDocxFileName(plan);
  return shareOrDownloadBlob(
    blob,
    fileName,
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    `${plan.subject} Lesson Plan`,
    preferShareSheet
  );
}

export async function exportSlideBotPptx(
  designPages: SlideBotDesignPage[],
  settings: SlideBotSettings,
  plan: LessonPlan,
  profile?: TeacherProfile,
  allMaterials: Record<number, PageMaterial[]> = {},
  preferShareSheet = true
): Promise<ShareOrDownloadResult> {
  const blob = (await generateSlideBotEditablePptx(
    designPages,
    settings,
    plan,
    profile,
    allMaterials
  )) as Blob;

  const fileName = buildPptxFileName(plan);
  return shareOrDownloadBlob(
    blob,
    fileName,
    "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    `${plan.subject} Presentation`,
    preferShareSheet
  );
}

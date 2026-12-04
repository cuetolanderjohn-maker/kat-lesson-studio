import { saveAs } from "file-saver";
import { Capacitor } from "@capacitor/core";
import { Filesystem, Directory } from "@capacitor/filesystem";
import { Share } from "@capacitor/share";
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

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = String(reader.result || "");
      const idx = result.indexOf(",");
      resolve(idx >= 0 ? result.slice(idx + 1) : result);
    };
    reader.onerror = () => reject(new Error("Failed to encode file for mobile share"));
    reader.readAsDataURL(blob);
  });
}

export async function shareOrDownloadBlob(
  blob: Blob,
  fileName: string,
  mimeType: string,
  title?: string,
  preferShareSheet = true
): Promise<ShareOrDownloadResult> {
  // Inside native Android .apk or iOS .ipa via Capacitor
  if (typeof window !== "undefined" && Capacitor.isNativePlatform()) {
    try {
      const base64Data = await blobToBase64(blob);
      const written = await Filesystem.writeFile({
        path: fileName,
        data: base64Data,
        directory: Directory.Cache,
      });
      await Share.share({
        title: title || fileName,
        text: `${title || fileName} from Kat's Studio`,
        url: written.uri,
        dialogTitle: "Save or Share File",
      });
      return "shared";
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.toLowerCase().includes("cancel")) {
        return "cancelled";
      }
      console.warn("[ShareExport] Capacitor native share fallback:", err);
    }
  }

  // Mobile browser / PWA Web Share API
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

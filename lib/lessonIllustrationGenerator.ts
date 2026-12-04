import type { LessonPlan, ImageInput, IllustrationStyle } from "./types";
import {
  type BlinkshotStyleSlug,
  buildBlinkshotPromptFromPlan,
  extractBlinkshotLessonContext,
  generateBlinkshotImage,
  sanitizeToWordlessVisualPrompt,
  synthesizeVisualOnlyPromptWithGemini,
} from "./blinkshotGenerator";

export interface IllustrationGeneratorOptions {
  style?: IllustrationStyle;
  blinkshotStyle?: BlinkshotStyleSlug;
  customPrompt?: string;
  isManualPromptEdit?: boolean;
  iterativeMode?: boolean;
  variationSeed?: number;
  forceNewGeneration?: boolean;
  geminiApiKey?: string;
}

export function inferIllustrationStyle(plan: {
  templateType?: string;
  subject?: string;
  gradeSection?: string;
  gradeLevel?: string;
  subjectMatter?: { paksa?: string; lesson?: string };
}): IllustrationStyle {
  const subj = (plan.subject || "").toLowerCase();
  if (subj.includes("math")) return "math_concept_sets";
  if (plan.templateType === "matatag") return "pag_uugnay_speech";
  return "comic_story";
}

export function getDefaultIllustrationStyle(
  plan: LessonPlan
): IllustrationStyle {
  return inferIllustrationStyle(plan);
}

/**
 * Generates a real-time BlinkShot illustration (Together AI Juggernaut Lightning Flux)
 * directly grounded in the generated lesson plan's topic and story (if present).
 * Returns the base64 image data URI, or "" if no Together AI API key is configured.
 */
export async function generateUniqueLessonIllustration(
  plan: LessonPlan,
  _sourceImages?: ImageInput[],
  options?: IllustrationGeneratorOptions
): Promise<string> {
  const prompt =
    options?.isManualPromptEdit &&
    options?.customPrompt &&
    options.customPrompt.trim().length > 5
      ? sanitizeToWordlessVisualPrompt(options.customPrompt.trim())
      : await synthesizeVisualOnlyPromptWithGemini(
          plan,
          options?.geminiApiKey,
          options?.variationSeed
        );

  const styleSlug: BlinkshotStyleSlug =
    options?.blinkshotStyle ||
    ((plan.blinkshotStyle as BlinkshotStyleSlug | undefined) ?? "storybook");

  const dataUri = await generateBlinkshotImage({
    prompt,
    style: styleSlug,
    iterativeMode: options?.iterativeMode ?? false,
    apiKey: options?.geminiApiKey,
    seed: options?.variationSeed,
  });

  return dataUri || "";
}

export {
  extractBlinkshotLessonContext,
  buildBlinkshotPromptFromPlan,
  sanitizeToWordlessVisualPrompt,
  synthesizeVisualOnlyPromptWithGemini,
};

/**
 * Minimal neutral 1x1-style clean card buffer used ONLY by docxGenerator
 * when exporting a Word document before a BlinkShot image has been generated.
 */
export function generateFallbackPngDataUri(_seedText?: string | number): string {
  const width = 400;
  const height = 220;
  const rawData: number[] = [];

  for (let y = 0; y < height; y++) {
    rawData.push(0);
    for (let x = 0; x < width; x++) {
      const isBorder = x < 4 || x >= width - 4 || y < 4 || y >= height - 4;
      if (isBorder) {
        rawData.push(217, 119, 6, 255);
      } else {
        rawData.push(255, 253, 247, 255);
      }
    }
  }

  return encodeRgbaToUncompressedPngDataUri(
    width,
    height,
    new Uint8Array(rawData)
  );
}

function encodeRgbaToUncompressedPngDataUri(
  width: number,
  height: number,
  filteredRows: Uint8Array
): string {
  const blocks: number[] = [0x78, 0x01];
  const maxBlock = 65535;
  let offset = 0;
  while (offset < filteredRows.length) {
    const len = Math.min(maxBlock, filteredRows.length - offset);
    const isLast = offset + len >= filteredRows.length ? 1 : 0;
    blocks.push(isLast);
    blocks.push(len & 0xff, (len >> 8) & 0xff);
    const nlen = ~len & 0xffff;
    blocks.push(nlen & 0xff, (nlen >> 8) & 0xff);
    for (let i = 0; i < len; i++) {
      blocks.push(filteredRows[offset + i]);
    }
    offset += len;
  }

  let s1 = 1;
  let s2 = 0;
  for (let i = 0; i < filteredRows.length; i++) {
    s1 = (s1 + filteredRows[i]) % 65521;
    s2 = (s2 + s1) % 65521;
  }
  const adler = ((s2 << 16) | s1) >>> 0;
  blocks.push(
    (adler >> 24) & 0xff,
    (adler >> 16) & 0xff,
    (adler >> 8) & 0xff,
    adler & 0xff
  );

  const zlibData = new Uint8Array(blocks);
  const crcTable = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    crcTable[n] = c;
  }

  function crc32(buf: Uint8Array): number {
    let c = 0xffffffff;
    for (let i = 0; i < buf.length; i++) {
      c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
    }
    return (c ^ 0xffffffff) >>> 0;
  }

  function makeChunk(typeStr: string, data: Uint8Array): Uint8Array {
    const chunk = new Uint8Array(12 + data.length);
    const len = data.length;
    chunk[0] = (len >> 24) & 0xff;
    chunk[1] = (len >> 16) & 0xff;
    chunk[2] = (len >> 8) & 0xff;
    chunk[3] = len & 0xff;
    for (let i = 0; i < 4; i++) chunk[4 + i] = typeStr.charCodeAt(i);
    chunk.set(data, 8);
    const crc = crc32(chunk.subarray(4, 8 + len));
    chunk[8 + len] = (crc >> 24) & 0xff;
    chunk[9 + len] = (crc >> 16) & 0xff;
    chunk[10 + len] = (crc >> 8) & 0xff;
    chunk[11 + len] = crc & 0xff;
    return chunk;
  }

  const sig = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdrData = new Uint8Array([
    (width >> 24) & 0xff,
    (width >> 16) & 0xff,
    (width >> 8) & 0xff,
    width & 0xff,
    (height >> 24) & 0xff,
    (height >> 16) & 0xff,
    (height >> 8) & 0xff,
    height & 0xff,
    8,
    6,
    0,
    0,
    0,
  ]);
  const ihdr = makeChunk("IHDR", ihdrData);
  const idat = makeChunk("IDAT", zlibData);
  const iend = makeChunk("IEND", new Uint8Array(0));

  const out = new Uint8Array(
    sig.length + ihdr.length + idat.length + iend.length
  );
  let pos = 0;
  for (const part of [sig, ihdr, idat, iend]) {
    out.set(part, pos);
    pos += part.length;
  }

  if (typeof Buffer !== "undefined") {
    return `data:image/png;base64,${Buffer.from(out).toString("base64")}`;
  }
  let binary = "";
  for (let i = 0; i < out.length; i++) binary += String.fromCharCode(out[i]);
  return `data:image/png;base64,${btoa(binary)}`;
}

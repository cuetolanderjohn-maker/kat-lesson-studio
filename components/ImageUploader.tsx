"use client";

import React, { useRef, useState } from "react";
import { Camera, X, Image as ImageIcon, ZoomIn, FileText, Plus, AlertCircle } from "lucide-react";
import type { ImageInput } from "@/lib/types";

const MAX_UPLOAD_PAGES = 10;
const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB raw photo limit before compression
const ALLOWED_IMAGE_TYPES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "image/heic",
  "image/heif",
]);
const ALLOWED_IMAGE_EXTS = new Set([
  ".jpg",
  ".jpeg",
  ".png",
  ".webp",
  ".heic",
  ".heif",
]);

function validateImageFile(file: File): string | null {
  if (file.size > MAX_UPLOAD_BYTES) {
    return `"${file.name}" is too large (max 10 MB per photo).`;
  }
  const type = (file.type || "").toLowerCase();
  const extMatch = file.name.toLowerCase().match(/\.[^.]+$/);
  const ext = extMatch ? extMatch[0] : "";
  const typeValid = type ? ALLOWED_IMAGE_TYPES.has(type) : false;
  const extValid = ext ? ALLOWED_IMAGE_EXTS.has(ext) : false;
  if (!typeValid && !extValid) {
    return `"${file.name}" is not a supported image format (JPG, PNG, WEBP, HEIC).`;
  }
  return null;
}

interface ImageUploaderProps {
  images: ImageInput[];
  onImagesChange: (imgs: ImageInput[]) => void;
  disabled?: boolean;
  onSwitchToText?: () => void;
}

export const ImageUploader: React.FC<ImageUploaderProps> = ({
  images,
  onImagesChange,
  disabled = false,
  onSwitchToText,
}) => {
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [uploadNotice, setUploadNotice] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  const compressImage = (
    file: File
  ): Promise<{ image: ImageInput | null; warning?: string }> => {
    return new Promise((resolve) => {
      let settled = false;
      const done = (result: { image: ImageInput | null; warning?: string }) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolve(result);
      };
      const timer = setTimeout(() => {
        done({
          image: null,
          warning: `"${file.name}" took too long to load. Try a smaller JPG or PNG photo.`,
        });
      }, 10000);

      const reader = new FileReader();
      reader.onload = (e) => {
        const img = new Image();
        img.onload = () => {
          const MAX_DIM = 1200;
          let width = img.width;
          let height = img.height;
          if (width > MAX_DIM || height > MAX_DIM) {
            if (width > height) {
              height = Math.round((height * MAX_DIM) / width);
              width = MAX_DIM;
            } else {
              width = Math.round((width * MAX_DIM) / height);
              height = MAX_DIM;
            }
          }
          const canvas = document.createElement("canvas");
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext("2d");
          if (!ctx) {
            const rawMime = (file.type || "image/jpeg").toLowerCase();
            if (rawMime.includes("heic") || rawMime.includes("heif")) {
              done({
                image: null,
                warning: `"${file.name}" (HEIC) couldn't be converted by this browser. Use JPG/PNG or snap directly with the camera.`,
              });
              return;
            }
            done({
              image: {
                base64Data: reader.result as string,
                mimeType: rawMime,
              },
            });
            return;
          }
          ctx.drawImage(img, 0, 0, width, height);
          const compressedBase64 = canvas.toDataURL("image/jpeg", 0.78);
          done({
            image: {
              base64Data: compressedBase64,
              mimeType: "image/jpeg",
            },
          });
        };
        img.onerror = () => {
          const rawMime = (file.type || "").toLowerCase();
          const isHeic =
            rawMime.includes("heic") ||
            rawMime.includes("heif") ||
            /\.hei[cf]$/i.test(file.name);
          if (isHeic) {
            done({
              image: null,
              warning: `"${file.name}" is an HEIC photo that this browser can't convert. Please choose a JPG/PNG or take a fresh photo with the Camera button.`,
            });
            return;
          }
          done({
            image: {
              base64Data: reader.result as string,
              mimeType: rawMime || "image/jpeg",
            },
          });
        };
        img.src = e.target?.result as string;
      };
      reader.onerror = () => {
        done({
          image: null,
          warning: `Could not read "${file.name}". Please try another photo.`,
        });
      };
      reader.readAsDataURL(file);
    });
  };

  const processFiles = (files: FileList | null) => {
    if (!files || files.length === 0) return;

    setUploadNotice(null);
    const remainingSlots = Math.max(0, MAX_UPLOAD_PAGES - images.length);
    if (remainingSlots === 0) {
      setUploadNotice(`Maximum ${MAX_UPLOAD_PAGES} textbook pages reached. Remove a page to add another.`);
      return;
    }

    const acceptedFiles: File[] = [];
    const warnings: string[] = [];

    for (const file of Array.from(files)) {
      if (acceptedFiles.length >= remainingSlots) {
        warnings.push(`Only the first ${MAX_UPLOAD_PAGES} pages were kept.`);
        break;
      }
      const err = validateImageFile(file);
      if (err) {
        warnings.push(err);
      } else {
        acceptedFiles.push(file);
      }
    }

    if (warnings.length > 0) {
      setUploadNotice(warnings[0]);
    }
    if (acceptedFiles.length === 0) return;

    const newImages = acceptedFiles.map((file) => compressImage(file));

    Promise.all(newImages)
      .then((results) => {
        const firstWarn = results.find((r) => r.warning)?.warning;
        if (firstWarn && warnings.length === 0) {
          setUploadNotice(firstWarn);
        }
        const valid = results
          .map((r) => r.image)
          .filter((img): img is ImageInput => Boolean(img && img.base64Data && img.base64Data.length > 0));
        if (valid.length > 0) {
          onImagesChange([...images, ...valid]);
        }
      })
      .catch((err) => {
        console.error("Error compressing image:", err);
      });
  };

  const removeImage = (index: number) => {
    const updated = [...images];
    updated.splice(index, 1);
    onImagesChange(updated);
  };

  return (
    <div className="rounded-[28px] bg-gradient-to-br from-butter-200/85 via-butter-100 to-blush-50 border border-butter-300/70 p-5 shadow-butter">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/heic,image/heif"
        multiple
        className="hidden"
        onChange={(e) => {
          processFiles(e.target.files);
          e.target.value = "";
        }}
        disabled={disabled}
      />
      <input
        ref={cameraInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/heic,image/heif"
        capture="environment"
        className="hidden"
        onChange={(e) => {
          processFiles(e.target.files);
          e.target.value = "";
        }}
        disabled={disabled}
      />

      {uploadNotice && (
        <div
          role="alert"
          className="mb-3 flex items-center gap-2 rounded-2xl bg-blush-100 border border-blush-200 px-3.5 py-2 text-xs text-espresso-900"
        >
          <AlertCircle className="w-4 h-4 text-espresso-800 shrink-0" />
          <span>{uploadNotice}</span>
        </div>
      )}

      {images.length === 0 ? (
        <div className="flex flex-col items-center text-center py-3 space-y-4">
          <button
            type="button"
            onClick={() => cameraInputRef.current?.click()}
            disabled={disabled}
            className="w-20 h-20 rounded-full bg-butter-400 hover:bg-butter-300 text-espresso-900 shadow-honey flex items-center justify-center transition-transform active:scale-95 disabled:opacity-50"
            aria-label="Snap textbook page"
          >
            <Camera className="w-9 h-9" />
          </button>

          <div className="space-y-1">
            <h2 className="font-display text-lg font-semibold text-espresso-900">
              Snap textbook page
            </h2>
            <p className="text-xs text-espresso-700 max-w-xs">
              Capture story, vocabulary, or exercises to turn them into a formatted lesson plan.
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={disabled}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-surface/90 hover:bg-surface border border-borderMuted text-xs font-semibold text-espresso-900 shadow-2xs min-h-[42px]"
            >
              <ImageIcon className="w-4 h-4 text-butter-600" />
              <span>Photo Library</span>
            </button>

            {onSwitchToText && (
              <button
                type="button"
                onClick={onSwitchToText}
                disabled={disabled}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-surface/90 hover:bg-surface border border-borderMuted text-xs font-semibold text-espresso-900 shadow-2xs min-h-[42px]"
              >
                <FileText className="w-4 h-4 text-butter-600" />
                <span>Type Notes</span>
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="font-display text-sm font-semibold text-espresso-900">
                {images.length} {images.length === 1 ? "page" : "pages"} ready
              </p>
              <p className="text-[11px] text-espresso-700">
                Swipe to review or add more pages
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => cameraInputRef.current?.click()}
                disabled={disabled}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-butter-400 text-espresso-900 text-xs font-semibold min-h-[34px]"
              >
                <Camera className="w-3.5 h-3.5" />
                <span>Snap</span>
              </button>
              <button
                type="button"
                onClick={() => onImagesChange([])}
                disabled={disabled}
                className="px-2.5 py-1.5 rounded-full bg-surface/80 text-espresso-700 text-xs font-semibold min-h-[34px]"
              >
                Clear
              </button>
            </div>
          </div>

          {/* Horizontal Filmstrip so 10+ pages stay compact and app-like */}
          <div className="flex items-center gap-2.5 overflow-x-auto pb-1">
            {images.map((img, idx) => (
              <div
                key={idx}
                className="relative w-20 sm:w-24 aspect-[3/4] rounded-2xl overflow-hidden border border-borderMuted bg-surface shadow-xs shrink-0"
              >
                <img
                  src={img.base64Data}
                  alt={`Page ${idx + 1}`}
                  className="w-full h-full object-cover"
                />
                <button
                  type="button"
                  onClick={() => setPreviewImage(img.base64Data)}
                  className="absolute bottom-1 right-1 p-1 rounded-full bg-surface/90 text-espresso-900 shadow"
                  title="Zoom"
                >
                  <ZoomIn className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  onClick={() => removeImage(idx)}
                  className="absolute top-1 right-1 w-6 h-6 rounded-full bg-espresso-900/80 text-canvas flex items-center justify-center shadow"
                  title="Remove"
                >
                  <X className="w-3 h-3" />
                </button>
                <span className="absolute bottom-1 left-1 bg-espresso-900/80 text-canvas text-[9px] font-semibold px-1.5 py-0.5 rounded-full">
                  {idx + 1}
                </span>
              </div>
            ))}

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={disabled}
              className="w-20 sm:w-24 aspect-[3/4] rounded-2xl border-2 border-dashed border-butter-500/50 bg-surface/60 hover:bg-surface flex flex-col items-center justify-center gap-1 text-espresso-800 text-[11px] font-semibold shrink-0"
            >
              <Plus className="w-5 h-5" />
              <span>Add Page</span>
            </button>
          </div>

          {onSwitchToText && (
            <button
              type="button"
              onClick={onSwitchToText}
              className="text-[11px] font-semibold text-espresso-700 underline underline-offset-2"
            >
              Or type/paste lesson notes instead
            </button>
          )}
        </div>
      )}

      {/* Lightbox */}
      {previewImage && (
        <div
          className="fixed inset-0 z-50 bg-espresso-900/85 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setPreviewImage(null)}
        >
          <div className="relative max-w-3xl max-h-[90vh] bg-surface rounded-3xl overflow-hidden shadow-2xl p-2">
            <button
              type="button"
              onClick={() => setPreviewImage(null)}
              className="absolute top-4 right-4 p-2.5 rounded-full bg-espresso-900 text-canvas shadow"
            >
              <X className="w-4 h-4" />
            </button>
            <img
              src={previewImage}
              alt="Full textbook preview"
              className="max-h-[85vh] w-auto object-contain rounded-2xl"
            />
          </div>
        </div>
      )}
    </div>
  );
};

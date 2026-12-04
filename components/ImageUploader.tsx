"use client";

import React, { useRef, useState } from "react";
import { UploadCloud, Camera, X, Image as ImageIcon, ZoomIn, FileText } from "lucide-react";
import type { ImageInput } from "@/lib/types";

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
  const [isDragging, setIsDragging] = useState(false);
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  const compressImage = (file: File): Promise<ImageInput> => {
    return new Promise((resolve) => {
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
            resolve({
              base64Data: reader.result as string,
              mimeType: file.type || "image/jpeg",
            });
            return;
          }
          ctx.drawImage(img, 0, 0, width, height);
          const compressedBase64 = canvas.toDataURL("image/jpeg", 0.78);
          resolve({
            base64Data: compressedBase64,
            mimeType: "image/jpeg",
          });
        };
        img.onerror = () => {
          resolve({
            base64Data: reader.result as string,
            mimeType: file.type || "image/jpeg",
          });
        };
        img.src = e.target?.result as string;
      };
      reader.onerror = () => {
        resolve({
          base64Data: "",
          mimeType: "image/jpeg",
        });
      };
      reader.readAsDataURL(file);
    });
  };

  const processFiles = (files: FileList | null) => {
    if (!files || files.length === 0) return;

    const newImages = Array.from(files).map((file) => compressImage(file));

    Promise.all(newImages)
      .then((loaded) => {
        const valid = loaded.filter((img) => img.base64Data && img.base64Data.length > 0);
        onImagesChange([...images, ...valid]);
      })
      .catch((err) => {
        console.error("Error compressing image:", err);
      });
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (disabled) return;
    processFiles(e.dataTransfer.files);
  };

  const removeImage = (index: number) => {
    const updated = [...images];
    updated.splice(index, 1);
    onImagesChange(updated);
  };

  return (
    <div className="bg-surface rounded-3xl border border-borderMuted p-4 sm:p-5 shadow-butter space-y-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <span className="inline-block text-[11px] font-bold uppercase tracking-wider text-butter-600">
            Step 1
          </span>
          <h2 className="font-display text-base sm:text-lg font-semibold text-espresso-900 leading-tight">
            Snap or add textbook pages
          </h2>
          <p className="text-xs text-espresso-600 mt-0.5">
            Take a clear photo of the story, lesson, or exercises.
          </p>
        </div>

        {images.length > 0 ? (
          <span className="text-xs font-semibold text-espresso-900 bg-butter-200 px-3 py-1 rounded-full border border-butter-300 shrink-0">
            {images.length} {images.length === 1 ? "page" : "pages"}
          </span>
        ) : (
          onSwitchToText && (
            <button
              type="button"
              onClick={onSwitchToText}
              className="inline-flex items-center gap-1 text-xs font-semibold text-espresso-700 hover:text-espresso-900 underline underline-offset-2 shrink-0 py-1"
            >
              <FileText className="w-3.5 h-3.5 text-butter-600" />
              <span>Type text instead</span>
            </button>
          )
        )}
      </div>

      {/* Primary Capture + Photo Library Buttons */}
      <div className="grid grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={() => cameraInputRef.current?.click()}
          disabled={disabled}
          className="flex items-center justify-center gap-2 px-4 py-4 rounded-2xl bg-butter-400 hover:bg-butter-300 text-espresso-900 font-semibold text-sm shadow-honey transition-all active:scale-[0.98] disabled:opacity-50 min-h-[54px]"
        >
          <Camera className="w-5 h-5 shrink-0" />
          <span>Take Photo</span>
        </button>

        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={disabled}
          className="flex items-center justify-center gap-2 px-4 py-4 rounded-2xl bg-butter-100 hover:bg-butter-200 border border-borderMuted text-espresso-900 font-semibold text-sm transition-all active:scale-[0.98] disabled:opacity-50 min-h-[54px]"
        >
          <ImageIcon className="w-5 h-5 shrink-0" />
          <span>Choose Photos</span>
        </button>
      </div>

      {/* Drag & Drop helper (hidden compact on phone when empty, visible on tablet/desktop) */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          if (!disabled) setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        onClick={() => !disabled && fileInputRef.current?.click()}
        className={`hidden sm:flex relative border-2 border-dashed rounded-2xl p-4 transition-all cursor-pointer items-center justify-center gap-3 ${
          isDragging
            ? "border-butter-500 bg-butter-100"
            : "border-borderMuted bg-canvas hover:border-butter-400 hover:bg-butter-50/70"
        } ${disabled ? "opacity-50 cursor-not-allowed" : ""}`}
      >
        <div className="w-8 h-8 rounded-xl bg-butter-100 border border-borderMuted flex items-center justify-center text-espresso-900 shrink-0">
          <UploadCloud className="w-4 h-4" />
        </div>
        <p className="text-xs font-medium text-espresso-700">
          Or drag and drop multiple textbook images here
        </p>
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={(e) => processFiles(e.target.files)}
        disabled={disabled}
      />
      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={(e) => processFiles(e.target.files)}
        disabled={disabled}
      />

      {/* Thumbnails */}
      {images.length > 0 && (
        <div className="space-y-2 pt-1">
          <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5">
            {images.map((img, idx) => (
              <div
                key={idx}
                className="group relative aspect-[3/4] rounded-2xl overflow-hidden border border-borderMuted bg-canvas shadow-xs"
              >
                <img
                  src={img.base64Data}
                  alt={`Textbook page ${idx + 1}`}
                  className="w-full h-full object-cover"
                />
                <button
                  type="button"
                  onClick={() => setPreviewImage(img.base64Data)}
                  className="absolute bottom-1.5 right-1.5 p-1.5 rounded-full bg-surface/90 text-espresso-900 shadow"
                  title="Zoom"
                >
                  <ZoomIn className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => removeImage(idx)}
                  className="absolute top-1.5 right-1.5 w-7 h-7 rounded-full bg-espresso-900/80 text-canvas flex items-center justify-center shadow"
                  title="Remove"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
                <div className="absolute bottom-1.5 left-1.5 bg-espresso-900/75 text-canvas text-[10px] font-semibold px-2 py-0.5 rounded-full">
                  Page {idx + 1}
                </div>
              </div>
            ))}
          </div>

          {onSwitchToText && (
            <button
              type="button"
              onClick={onSwitchToText}
              className="text-xs font-semibold text-espresso-600 hover:text-espresso-900 underline underline-offset-2"
            >
              Switch to typing/pasting text instead
            </button>
          )}
        </div>
      )}

      {/* Lightbox */}
      {previewImage && (
        <div
          className="fixed inset-0 z-50 bg-espresso-900/80 backdrop-blur-sm flex items-center justify-center p-4"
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

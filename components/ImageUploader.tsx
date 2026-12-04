"use client";

import React, { useRef, useState } from "react";
import { UploadCloud, Camera, X, Image as ImageIcon, ZoomIn } from "lucide-react";
import type { ImageInput } from "@/lib/types";

interface ImageUploaderProps {
  images: ImageInput[];
  onImagesChange: (imgs: ImageInput[]) => void;
  disabled?: boolean;
}

export const ImageUploader: React.FC<ImageUploaderProps> = ({
  images,
  onImagesChange,
  disabled = false,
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
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="text-xs font-bold text-espresso-800 uppercase tracking-wider">
            Textbook Lesson Photos
          </h2>
          <p className="text-xs text-espresso-600 mt-0.5">
            Snap with your iPhone/iPad/Android camera or choose pages from Photos
          </p>
        </div>
        {images.length > 0 && (
          <span className="text-xs font-semibold text-espresso-900 bg-butter-200 px-3 py-1 rounded-full border border-butter-300 shrink-0">
            {images.length} {images.length === 1 ? "page" : "pages"}
          </span>
        )}
      </div>

      {/* Primary Mobile Capture + Library Buttons */}
      <div className="grid grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={() => cameraInputRef.current?.click()}
          disabled={disabled}
          className="flex items-center justify-center gap-2 px-4 py-3.5 rounded-2xl bg-butter-400 hover:bg-butter-300 text-espresso-900 font-semibold text-xs sm:text-sm shadow-xs transition-all active:scale-[0.98] disabled:opacity-50 min-h-[48px]"
        >
          <Camera className="w-4 h-4 shrink-0" />
          <span>Take Photo</span>
        </button>

        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={disabled}
          className="flex items-center justify-center gap-2 px-4 py-3.5 rounded-2xl bg-butter-100 hover:bg-butter-200 border border-borderMuted text-espresso-900 font-semibold text-xs sm:text-sm transition-all active:scale-[0.98] disabled:opacity-50 min-h-[48px]"
        >
          <ImageIcon className="w-4 h-4 shrink-0" />
          <span>Photo Library</span>
        </button>
      </div>

      {/* Drag & Drop Zone (iPad / Desktop friendly) */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          if (!disabled) setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        onClick={() => !disabled && fileInputRef.current?.click()}
        className={`relative border-2 border-dashed rounded-2xl p-4 sm:p-5 transition-all cursor-pointer flex items-center justify-center gap-3 text-center ${
          isDragging
            ? "border-butter-500 bg-butter-100"
            : "border-borderMuted bg-canvas hover:border-butter-400 hover:bg-butter-50/70"
        } ${disabled ? "opacity-50 cursor-not-allowed" : ""}`}
      >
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
        <div className="w-9 h-9 rounded-xl bg-butter-100 border border-borderMuted flex items-center justify-center text-espresso-900 shrink-0">
          <UploadCloud className="w-4 h-4" />
        </div>
        <div className="text-left">
          <p className="text-xs font-semibold text-espresso-900">
            Drop textbook images here or tap to browse files
          </p>
          <p className="text-[11px] text-espresso-600">
            Supports multi-page uploads • Auto-compressed for fast mobile scanning
          </p>
        </div>
      </div>

      {/* Thumbnails */}
      {images.length > 0 && (
        <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5 pt-1">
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
              <div className="absolute inset-0 bg-espresso-900/35 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => setPreviewImage(img.base64Data)}
                  className="p-2 rounded-full bg-surface text-espresso-900 shadow"
                  title="Zoom"
                >
                  <ZoomIn className="w-4 h-4" />
                </button>
              </div>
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

"use client";

import { useRef, useState } from "react";
import { ArrowUpRight, Upload } from "lucide-react";
import type { SampleItem } from "@/lib/types";
import { resolveApiUrl } from "@/lib/api";

interface ImageUploaderProps {
  samples: SampleItem[];
  onPickFile: () => void;
  onDropFile: (file: File) => void;
  onSelectSample: (sample: SampleItem) => void;
}

export function ImageUploader({
  samples,
  onPickFile,
  onDropFile,
  onSelectSample,
}: ImageUploaderProps) {
  const [dragging, setDragging] = useState(false);
  const dragDepthRef = useRef(0);

  const handleDragEnter = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    dragDepthRef.current += 1;
    setDragging(true);
  };

  const handleDragOver = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
  };

  const handleDragLeave = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
    if (dragDepthRef.current === 0) setDragging(false);
  };

  const handleDrop = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    dragDepthRef.current = 0;
    setDragging(false);
    const file = event.dataTransfer.files?.[0];
    if (file) onDropFile(file);
  };

  return (
    <div
      onDragEnter={handleDragEnter}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className="animate-soft-fade p-6 sm:p-10 lg:p-14"
    >
      <div
        role="button"
        tabIndex={0}
        onClick={onPickFile}
        onKeyDown={(event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            onPickFile();
          }
        }}
        aria-label="Unggah citra satelit JPG atau PNG"
        className={`group flex cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed px-6 py-14 text-center transition-[border-color,background-color,transform] duration-300 ease-editorial focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent sm:py-20 ${
          dragging
            ? "scale-[0.995] border-accent bg-accent/[0.04]"
            : "border-border bg-canvas/70 hover:border-ink/35 hover:bg-subtle/60"
        }`}
      >
        {/* Minimal layered optical frame illustration */}
        <div className="relative mb-6 flex h-16 w-24 items-center justify-center" aria-hidden="true">
          <div className="absolute left-1 top-1.5 h-12 w-12 -rotate-6 rounded-xl border border-border bg-surface shadow-sm transition-transform duration-300 ease-editorial group-hover:-translate-x-1 group-hover:-rotate-12" />
          <div className="absolute right-1 top-1.5 h-12 w-12 rotate-6 rounded-xl border border-border bg-surface shadow-sm transition-transform duration-300 ease-editorial group-hover:translate-x-1 group-hover:rotate-12" />
          <div
            className={`relative z-10 flex h-14 w-14 items-center justify-center rounded-xl border transition-colors duration-250 ${
              dragging
                ? "border-accent bg-accent text-white"
                : "border-border bg-surface text-ink shadow-[0_8px_22px_rgba(17,17,17,0.07)] group-hover:border-ink/30"
            }`}
          >
            <Upload className="h-5 w-5" />
          </div>
        </div>

        <h3 className="text-[22px] font-medium tracking-[-0.03em] text-ink sm:text-[26px]">
          {dragging ? "Lepaskan citra di sini" : "Unggah citra satelit"}
        </h3>
        <p className="mt-2 max-w-[40ch] text-[15px] leading-[1.55] text-secondary sm:text-[16px]">
          {dragging
            ? "Berkas akan langsung dimuat ke pratinjau tanpa dikirim ke pihak ketiga."
            : "Seret gambar ke sini atau pilih berkas."}
        </p>
        <p className="mt-4 font-mono text-[12px] text-secondary">
          JPG atau PNG · Maks. 5 MB
        </p>
      </div>

      {/* Curated sample shortcuts inside the unified workspace */}
      <div className="mt-7 flex flex-col gap-3.5 border-t border-border pt-6 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-[14px] text-secondary">
          Atau mulai langsung dengan sampel asli EuroSAT:
        </p>

        <div className="flex flex-wrap items-center gap-2.5">
          {samples.slice(0, 3).map((sample) => (
            <button
              key={sample.id}
              type="button"
              onClick={() => onSelectSample(sample)}
              aria-label={`Contoh EuroSAT: ${sample.label}`}
              className="group inline-flex min-h-[44px] items-center gap-2.5 rounded-full border border-border bg-canvas pl-1.5 pr-4 text-[14px] font-medium text-ink transition-[border-color,background-color,transform] duration-200 ease-editorial hover:border-ink/35 hover:bg-subtle active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              <img
                src={resolveApiUrl(sample.url)}
                alt=""
                width={32}
                height={32}
                className="eurosat-sample-pixel h-8 w-8 rounded-full object-cover"
              />
              <span>{sample.label}</span>
              <ArrowUpRight className="h-3.5 w-3.5 text-secondary transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-ink" />
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

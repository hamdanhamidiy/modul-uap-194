"use client";

import { useRef, useState } from "react";
import { ArrowRight, Loader2, RefreshCw, Trash2 } from "lucide-react";
import type { DemoStatus, SampleItem, SelectedInput } from "@/lib/types";
import { formatBytes, formatInteger } from "@/lib/eurosat";
import { resolveApiUrl } from "@/lib/api";

interface ImagePreviewProps {
  selectedInput: SelectedInput;
  status: DemoStatus;
  errorMessage: string | null;
  backendUnavailable: boolean;
  samples: SampleItem[];
  selectionVersion: number;
  onReplace: () => void;
  onRemove: () => void;
  onDropFile: (file: File) => void;
  onSelectSample: (sample: SampleItem) => void;
  onAnalyze: () => void;
}

export function ImagePreview({
  selectedInput,
  status,
  errorMessage,
  backendUnavailable,
  samples,
  selectionVersion,
  onReplace,
  onRemove,
  onDropFile,
  onSelectSample,
  onAnalyze,
}: ImagePreviewProps) {
  const [dragging, setDragging] = useState(false);
  const dragDepthRef = useRef(0);
  const isLoading = status === "loading";
  const isSmallPatch =
    selectedInput.width !== null &&
    selectedInput.height !== null &&
    selectedInput.width <= 128 &&
    selectedInput.height <= 128;

  return (
    <div
      onDragEnter={(e) => {
        e.preventDefault();
        dragDepthRef.current += 1;
        setDragging(true);
      }}
      onDragOver={(e) => e.preventDefault()}
      onDragLeave={(e) => {
        e.preventDefault();
        dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
        if (dragDepthRef.current === 0) setDragging(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        dragDepthRef.current = 0;
        setDragging(false);
        const file = e.dataTransfer.files?.[0];
        if (file) onDropFile(file);
      }}
      className={`flex flex-col p-6 transition-colors duration-200 sm:p-8 ${
        dragging ? "bg-accent/[0.03]" : ""
      }`}
    >
      {/* Image preview surface */}
      <div
        className={`relative mx-auto aspect-square w-full max-w-[360px] overflow-hidden rounded-2xl bg-subtle transition-[border-color] duration-200 ${
          dragging ? "ring-2 ring-accent" : "ring-1 ring-border"
        }`}
      >
        <img
          key={selectionVersion}
          src={selectedInput.objectUrl}
          alt={`Pratinjau citra ${selectedInput.safeFilename}`}
          width={selectedInput.width ?? 160}
          height={selectedInput.height ?? 160}
          className={`animate-soft-fade h-full w-full object-contain ${
            isSmallPatch ? "eurosat-sample-pixel" : ""
          }`}
        />

        {/* Subtle optical scanning overlay ONLY while real inference is running */}
        {isLoading ? (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-ink/10 backdrop-blur-[1px]"
          >
            <div className="animate-optical-scan h-16 w-full bg-gradient-to-b from-transparent via-accent/30 to-transparent border-b border-accent/70" />
            <div className="absolute bottom-4 left-4 inline-flex items-center gap-2 rounded-full bg-ink/85 px-3.5 py-1.5 text-[12px] font-medium text-white backdrop-blur-sm">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              <span>Menganalisis citra…</span>
            </div>
          </div>
        ) : null}

        {dragging ? (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-white/80 text-[14px] font-medium text-accent backdrop-blur-[2px]">
            Lepaskan berkas untuk mengganti citra
          </div>
        ) : null}
      </div>

      {/* Actual filename, dimensions & replace/remove controls */}
      <div className="mt-5 flex items-center justify-between gap-3 border-b border-border pb-4">
        <div className="min-w-0">
          <p
            className="truncate text-[15px] font-medium text-ink"
            title={selectedInput.safeFilename}
          >
            {selectedInput.safeFilename}
          </p>
          <p className="mt-0.5 font-mono text-[12px] tabular-nums text-secondary">
            {selectedInput.width && selectedInput.height
              ? `${formatInteger(selectedInput.width)} × ${formatInteger(selectedInput.height)} px`
              : "Membaca dimensi…"}
            {" · "}
            {formatBytes(selectedInput.sizeBytes)}
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={onReplace}
            aria-label="Ganti citra"
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-border bg-canvas px-3.5 text-[13px] font-medium text-ink transition-colors hover:bg-subtle active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Ganti</span>
          </button>
          <button
            type="button"
            onClick={onRemove}
            aria-label="Hapus citra"
            className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-full border border-border bg-canvas text-secondary transition-colors hover:bg-subtle hover:text-ink active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Primary analysis CTA */}
      <button
        type="button"
        onClick={onAnalyze}
        disabled={isLoading || backendUnavailable}
        aria-busy={isLoading}
        className="group mt-5 inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-full bg-accent px-6 text-[15px] font-medium text-white transition-[background-color,transform,opacity] duration-200 ease-editorial hover:bg-accent-hover active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-45 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent sm:text-[16px]"
      >
        {isLoading ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" />
            <span>Menganalisis citra…</span>
          </>
        ) : (
          <>
            <span>Analisis citra</span>
            <ArrowRight className="h-4 w-4 transition-transform duration-200 ease-editorial group-hover:translate-x-1" />
          </>
        )}
      </button>

      {/* Inline error notice with retry on the exact same file */}
      {errorMessage ? (
        <div
          role="alert"
          className="mt-4 rounded-xl border border-red-200 bg-red-50/70 px-4 py-3 text-[13px] text-red-900"
        >
          <p>{errorMessage}</p>
          <button
            type="button"
            onClick={onAnalyze}
            className="mt-2 inline-flex min-h-[36px] items-center rounded-full border border-red-300 bg-white px-3.5 text-[13px] font-medium text-ink transition-colors hover:bg-red-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            Coba lagi
          </button>
        </div>
      ) : null}

      {/* Compact sample switcher */}
      <div className="mt-5 pt-1">
        <p className="text-[12px] text-secondary">Ganti cepat dengan sampel EuroSAT</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {samples.slice(0, 3).map((sample) => {
            const active = selectedInput.sampleId === sample.id;
            return (
              <button
                key={sample.id}
                type="button"
                onClick={() => onSelectSample(sample)}
                aria-label={`Contoh EuroSAT: ${sample.label}`}
                aria-pressed={active}
                className={`inline-flex min-h-[38px] items-center gap-2 rounded-full border pl-1 pr-3 text-[13px] font-medium transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
                  active
                    ? "border-accent bg-accent/[0.06] text-ink"
                    : "border-border bg-canvas text-secondary hover:border-ink/30 hover:text-ink"
                }`}
              >
                <img
                  src={resolveApiUrl(sample.url)}
                  alt=""
                  width={26}
                  height={26}
                  className="eurosat-sample-pixel h-6 w-6 rounded-full object-cover"
                />
                <span>{sample.label}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

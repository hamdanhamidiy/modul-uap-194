"use client";

import { useRef } from "react";
import type {
  DemoStatus,
  HealthResponse,
  PredictionResponse,
  SampleItem,
  SelectedInput,
} from "@/lib/types";
import { ImageUploader } from "./ImageUploader";
import { ImagePreview } from "./ImagePreview";
import { PredictionResults } from "./PredictionResults";

interface ClassificationWorkspaceProps {
  samples: SampleItem[];
  health: HealthResponse | null;
  selectedInput: SelectedInput | null;
  status: DemoStatus;
  prediction: PredictionResponse | null;
  errorMessage: string | null;
  liveAnnouncement: string;
  selectionVersion: number;
  resultVersion: number;
  onSelectFile: (file: File) => void;
  onSelectSample: (sample: SampleItem) => void;
  onClear: () => void;
  onAnalyze: () => void;
  onDownloadJson: () => void;
}

export function ClassificationWorkspace({
  samples,
  health,
  selectedInput,
  status,
  prediction,
  errorMessage,
  liveAnnouncement,
  selectionVersion,
  resultVersion,
  onSelectFile,
  onSelectSample,
  onClear,
  onAnalyze,
  onDownloadJson,
}: ClassificationWorkspaceProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const backendUnavailable = health !== null && !health.ready;

  const openFilePicker = () => {
    const el = fileInputRef.current;
    if (!el) return;
    el.value = "";
    el.click();
  };

  return (
    <section
      id="klasifikasi"
      aria-labelledby="klasifikasi-heading"
      className="bg-canvas pb-20 pt-14 md:pb-28 md:pt-20 lg:pb-32"
    >
      {/* Alias anchor for backwards compatibility with #demo links */}
      <span id="demo" className="sr-only" />

      <input
        ref={fileInputRef}
        id="eurosat-file-input"
        type="file"
        accept="image/jpeg,image/png,.jpg,.jpeg,.png"
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) onSelectFile(file);
        }}
        className="sr-only"
        aria-label="Unggah citra satelit JPG atau PNG"
      />

      <div className="sr-only" role="status" aria-live="polite" aria-atomic="true">
        {liveAnnouncement}
      </div>

      <div className="mx-auto max-w-editorial px-5 md:px-[5vw] lg:px-[6vw]">
        <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
          <div>
            <h2
              id="klasifikasi-heading"
              className="text-balance text-[clamp(36px,4.5vw,72px)] font-semibold leading-[1.03] tracking-[-0.05em] text-ink"
            >
              Klasifikasi citra
            </h2>
            <p className="mt-3 text-[17px] leading-[1.55] text-secondary sm:text-[18px]">
              Pilih contoh atau unggah citra satelit Anda.
            </p>
          </div>

          {backendUnavailable ? (
            <p
              role="status"
              className="rounded-full border border-amber-200 bg-amber-50 px-4 py-2 text-[13px] text-amber-900"
            >
              Layanan inferensi belum siap (503). Evaluasi model di bawah tetap dapat ditinjau.
            </p>
          ) : null}
        </div>

        {/* Unified premium workspace surface — no nested cards, no empty fake result panels */}
        <div className="mt-8 overflow-hidden rounded-[24px] border border-border bg-surface shadow-[0_2px_24px_rgba(17,17,17,0.03)] md:mt-10">
          {!selectedInput ? (
            <ImageUploader
              samples={samples}
              onPickFile={openFilePicker}
              onDropFile={onSelectFile}
              onSelectSample={onSelectSample}
            />
          ) : (
            <div className="grid grid-cols-1 divide-y divide-border lg:grid-cols-12 lg:divide-x lg:divide-y-0">
              <div className="lg:col-span-5">
                <ImagePreview
                  selectedInput={selectedInput}
                  status={status}
                  errorMessage={errorMessage}
                  backendUnavailable={backendUnavailable}
                  samples={samples}
                  selectionVersion={selectionVersion}
                  onReplace={openFilePicker}
                  onRemove={onClear}
                  onDropFile={onSelectFile}
                  onSelectSample={onSelectSample}
                  onAnalyze={onAnalyze}
                />
              </div>

              <div className="lg:col-span-7">
                <PredictionResults
                  status={status}
                  prediction={prediction}
                  resultVersion={resultVersion}
                  onDownloadJson={onDownloadJson}
                  onReset={onClear}
                />
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

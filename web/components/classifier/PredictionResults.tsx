"use client";

import { useState } from "react";
import { Check, ChevronDown, Download, RotateCcw, Split } from "lucide-react";
import type { DemoStatus, ModelName, PredictionResponse } from "@/lib/types";
import {
  formatProbability,
  getClassGloss,
  getTopEntries,
  MODEL_DISPLAY_NAME,
} from "@/lib/eurosat";
import { ProbabilityBars } from "./ProbabilityBars";
import { ModelComparison } from "./ModelComparison";

interface PredictionResultsProps {
  status: DemoStatus;
  prediction: PredictionResponse | null;
  resultVersion: number;
  onDownloadJson: () => void;
  onReset: () => void;
}

export function PredictionResults({
  status,
  prediction,
  resultVersion,
  onDownloadJson,
  onReset,
}: PredictionResultsProps) {
  const [showAllClasses, setShowAllClasses] = useState(false);

  if (status !== "success" || !prediction) {
    return (
      <div className="flex h-full flex-col justify-between p-6 sm:p-8 lg:p-10">
        <div>
          <p className="text-[13px] font-medium text-secondary">Siap untuk inferensi</p>
          <h3 className="mt-2 text-[26px] font-medium leading-[1.15] tracking-[-0.04em] text-ink sm:text-[32px]">
            {status === "loading"
              ? "Memproses citra pada dua arsitektur."
              : "Bandingkan dua model secara langsung."}
          </h3>
          <p className="mt-3 max-w-[44ch] text-[15px] leading-[1.55] text-secondary">
            {status === "loading"
              ? "ResNet-18 dan MobileNetV2 sedang membaca citra yang sama langsung di perangkat Anda."
              : "Tekan tombol Analisis citra di sebelah kiri untuk melihat prediksi kelas teratas, tingkat keyakinan softmax, dan distribusi probabilitas dari ResNet-18 serta MobileNetV2."}
          </p>
        </div>

        <div className="mt-10 grid grid-cols-2 gap-6 border-t border-border pt-6">
          <div>
            <p className="text-[14px] font-medium text-ink">ResNet-18</p>
            <p className="mt-1 text-[13px] text-secondary">
              Arsitektur residual 18 lapis · Input 160 × 160 px
            </p>
          </div>
          <div>
            <p className="text-[14px] font-medium text-ink">MobileNetV2</p>
            <p className="mt-1 text-[13px] text-secondary">
              Inverted residual ringan · Input 160 × 160 px
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="animate-soft-fade flex h-full flex-col">
      {/* Top agreement bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-6 py-4 sm:px-8">
        <div className="flex items-center gap-2.5">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[13px] font-medium ${
              prediction.agreement
                ? "bg-emerald-50 text-emerald-800 ring-1 ring-inset ring-emerald-200"
                : "bg-amber-50 text-amber-900 ring-1 ring-inset ring-amber-200"
            }`}
          >
            {prediction.agreement ? (
              <Check className="h-3.5 w-3.5" />
            ) : (
              <Split className="h-3.5 w-3.5" />
            )}
            <span>{prediction.agreement ? "Prediksi sama" : "Prediksi berbeda"}</span>
          </span>
        </div>

        <span className="font-mono text-[12px] tabular-nums text-secondary">
          {prediction.inference_ms.toFixed(0)} ms · 10 kelas
        </span>
      </div>

      {/* Neutral note when models disagree */}
      {!prediction.agreement ? (
        <div className="border-b border-border bg-canvas px-6 py-3 text-[13px] leading-[1.5] text-ink sm:px-8">
          ResNet-18 memprediksi{" "}
          <span className="font-medium">{prediction.models.ResNet18.predicted_class}</span>,
          sedangkan MobileNetV2 memprediksi{" "}
          <span className="font-medium">{prediction.models.MobileNetV2.predicted_class}</span>.
          Keyakinan lebih tinggi tidak otomatis menandakan prediksi lebih akurat.
        </div>
      ) : null}

      {/* Side-by-side model results */}
      <div className="grid flex-1 grid-cols-1 divide-y divide-border md:grid-cols-2 md:divide-x md:divide-y-0">
        {(["ResNet18", "MobileNetV2"] as ModelName[]).map((modelKey) => {
          const out = prediction.models[modelKey];
          const top3 = getTopEntries(out.probabilities, 3);

          return (
            <div key={modelKey} className="p-6 sm:p-8">
              <div className="flex items-baseline justify-between gap-2">
                <p className="text-[13px] font-medium text-secondary">
                  {MODEL_DISPLAY_NAME[modelKey]}
                </p>
                <span className="font-mono text-[18px] font-medium tabular-nums text-accent">
                  {formatProbability(out.confidence)}
                </span>
              </div>

              <div className="mt-3">
                <p className="text-[28px] font-semibold leading-[1.1] tracking-[-0.045em] text-ink sm:text-[32px]">
                  {out.predicted_class}
                </p>
                <p className="mt-1 text-[15px] text-secondary">
                  {getClassGloss(out.predicted_class)}
                </p>
              </div>

              <div className="mt-7">
                <ProbabilityBars entries={top3} animationKey={resultVersion} />
              </div>
            </div>
          );
        })}
      </div>

      {/* Actions & concise note */}
      <div className="border-t border-border px-6 py-5 sm:px-8">
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setShowAllClasses((prev) => !prev)}
            aria-expanded={showAllClasses}
            aria-controls="all-classes-comparison"
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full border border-border bg-canvas px-4 text-[14px] font-medium text-ink transition-colors hover:bg-subtle active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            <span>{showAllClasses ? "Sembunyikan kelas" : "Lihat semua kelas"}</span>
            <ChevronDown
              className={`h-4 w-4 text-secondary transition-transform duration-200 ${
                showAllClasses ? "rotate-180" : ""
              }`}
            />
          </button>

          <button
            type="button"
            onClick={onDownloadJson}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full border border-border bg-canvas px-4 text-[14px] font-medium text-ink transition-colors hover:bg-subtle active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            <Download className="h-4 w-4 text-secondary" />
            <span>Unduh hasil</span>
          </button>

          <button
            type="button"
            onClick={onReset}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full px-3.5 text-[14px] font-medium text-secondary transition-colors hover:bg-subtle hover:text-ink active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Uji citra lain</span>
          </button>
        </div>

        <details className="mt-4 text-[13px] text-secondary">
          <summary className="cursor-pointer list-none font-normal text-secondary transition-colors hover:text-ink">
            Catatan probabilitas softmax ·{" "}
            <span className="underline decoration-border underline-offset-4">Pelajari</span>
          </summary>
          <p className="mt-2 max-w-[60ch] leading-[1.55] text-secondary">
            Nilai persentase berasal dari keluaran softmax pada 10 kelas EuroSAT RGB dan bukan
            ukuran ketidakpastian terkalibrasi. Citra di luar domain satelit EuroSAT dapat
            menghasilkan keyakinan tinggi yang keliru.
          </p>
        </details>
      </div>

      {showAllClasses ? <ModelComparison prediction={prediction} /> : null}
    </div>
  );
}

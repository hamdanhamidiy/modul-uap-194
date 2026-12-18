"use client";

import { useMemo, useState } from "react";
import type { PredictionResponse } from "@/lib/types";
import {
  buildAlignedClassComparison,
  type ComparisonSortKey,
  formatProbability,
} from "@/lib/eurosat";

interface ModelComparisonProps {
  prediction: PredictionResponse;
}

export function ModelComparison({ prediction }: ModelComparisonProps) {
  const [sortKey, setSortKey] = useState<ComparisonSortKey>("resnet");

  const rows = useMemo(
    () =>
      buildAlignedClassComparison(
        prediction.classes,
        prediction.models.ResNet18.probabilities,
        prediction.models.MobileNetV2.probabilities,
        sortKey,
      ),
    [prediction, sortKey],
  );

  return (
    <div
      id="all-classes-comparison"
      className="animate-soft-fade border-t border-border bg-canvas/60 px-6 py-6 sm:px-8"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h4 className="text-[15px] font-medium text-ink">
            Distribusi lengkap 10 kelas EuroSAT
          </h4>
          <p className="text-[13px] text-secondary">
            Sejajar berdasarkan nama kelas asli pada skala tetap 0–100%.
          </p>
        </div>

        <div className="flex items-center gap-1 rounded-full border border-border bg-surface p-1 text-[12px]">
          {(
            [
              ["resnet", "ResNet-18"],
              ["mobilenet", "MobileNetV2"],
              ["class", "Nama kelas"],
            ] as Array<[ComparisonSortKey, string]>
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setSortKey(key)}
              aria-pressed={sortKey === key}
              className={`min-h-[32px] rounded-full px-3 font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
                sortKey === key
                  ? "bg-ink text-white"
                  : "text-secondary hover:text-ink"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Legend */}
      <div className="mt-4 flex items-center gap-5 text-[12px] text-secondary">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-accent" aria-hidden="true" />
          ResNet-18
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-ink/45" aria-hidden="true" />
          MobileNetV2
        </span>
      </div>

      {/* Aligned dual-bar chart per class */}
      <div className="mt-4 divide-y divide-border/70">
        {rows.map((row) => {
          const rn = Math.min(Math.max(row.resnetProbability, 0), 1);
          const mn = Math.min(Math.max(row.mobilenetProbability, 0), 1);
          return (
            <div
              key={row.className}
              className="grid grid-cols-1 gap-2 py-3 sm:grid-cols-12 sm:items-center sm:gap-4"
            >
              <div className="sm:col-span-4">
                <span className="text-[14px] font-medium text-ink">{row.className}</span>
                <span className="ml-1.5 text-[12px] text-secondary">{row.gloss}</span>
              </div>

              <div className="space-y-1.5 sm:col-span-8">
                <div className="flex items-center gap-3">
                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-subtle">
                    <div
                      style={{ transform: `scaleX(${rn})` }}
                      className="h-full w-full origin-left rounded-full bg-accent transition-transform duration-500 ease-editorial"
                    />
                  </div>
                  <span className="w-16 shrink-0 text-right font-mono text-[12px] tabular-nums text-ink">
                    {formatProbability(rn)}
                  </span>
                </div>

                <div className="flex items-center gap-3">
                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-subtle">
                    <div
                      style={{ transform: `scaleX(${mn})` }}
                      className="h-full w-full origin-left rounded-full bg-ink/45 transition-transform duration-500 ease-editorial"
                    />
                  </div>
                  <span className="w-16 shrink-0 text-right font-mono text-[12px] tabular-nums text-secondary">
                    {formatProbability(mn)}
                  </span>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

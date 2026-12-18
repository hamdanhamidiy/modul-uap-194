"use client";

import { useState } from "react";
import { Maximize2 } from "lucide-react";
import type { ChartAsset } from "@/lib/types";
import { resolveApiUrl } from "@/lib/api";

interface ConfusionMatrixProps {
  charts: ChartAsset[];
  onZoom: (chart: ChartAsset, trigger: HTMLButtonElement) => void;
}

export function ConfusionMatrix({ charts, onZoom }: ConfusionMatrixProps) {
  const [view, setView] = useState<"both" | "ResNet18" | "MobileNetV2">("both");
  const visibleCharts =
    view === "both" ? charts : charts.filter((c) => c.model === view);

  return (
    <div className="animate-soft-fade space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-full border border-obsidian-border bg-obsidian-surface p-1">
          {(
            [
              ["both", "Keduanya"],
              ["ResNet18", "ResNet-18"],
              ["MobileNetV2", "MobileNetV2"],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setView(key)}
              aria-pressed={view === key}
              className={`min-h-[38px] rounded-full px-4 text-[13px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-dark ${
                view === key
                  ? "bg-white text-obsidian"
                  : "text-obsidian-muted hover:text-white"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <p className="text-[13px] text-obsidian-muted">
          Distribusi prediksi 10 kelas pada himpunan uji identik
        </p>
      </div>

      <div
        className={`grid grid-cols-1 gap-6 ${
          visibleCharts.length > 1 ? "md:grid-cols-2" : "max-w-3xl"
        }`}
      >
        {visibleCharts.map((chart) => (
          <figure
            key={chart.id}
            className="rounded-2xl border border-obsidian-border bg-obsidian-surface p-5"
          >
            <div className="mb-3 flex items-center justify-between gap-2">
              <figcaption className="text-[14px] font-medium text-white">
                {chart.title}
              </figcaption>
              <button
                type="button"
                onClick={(e) => onZoom(chart, e.currentTarget)}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-obsidian-border px-3.5 text-[12px] font-medium text-white transition-colors hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-dark"
              >
                <Maximize2 className="h-3.5 w-3.5" />
                <span>Perbesar</span>
              </button>
            </div>
            <div className="overflow-hidden rounded-xl bg-white p-2">
              <img
                src={resolveApiUrl(chart.url)}
                alt={chart.alt}
                loading="lazy"
                width={900}
                height={780}
                className="h-auto w-full object-contain"
              />
            </div>
          </figure>
        ))}
      </div>
    </div>
  );
}

"use client";

import { useState } from "react";
import { Maximize2 } from "lucide-react";
import type { ChartAsset, HistoryRow } from "@/lib/types";
import { resolveApiUrl } from "@/lib/api";
import { formatMetricPercent } from "@/lib/eurosat";

interface TrainingCurvesProps {
  charts: ChartAsset[];
  history: Record<string, HistoryRow[]>;
  onZoom: (chart: ChartAsset, trigger: HTMLButtonElement) => void;
}

export function TrainingCurves({ charts, history, onZoom }: TrainingCurvesProps) {
  const [selectedModel, setSelectedModel] = useState<"ResNet18" | "MobileNetV2">("ResNet18");
  const activeChart = charts.find((c) => c.model === selectedModel) ?? charts[0];
  const rows = history[selectedModel] ?? [];

  // Build crisp SVG polyline for validation Macro-F1 across 8 epochs
  const width = 520;
  const height = 180;
  const padX = 36;
  const padY = 20;
  const minVal = 0.7;
  const maxVal = 1.0;

  const toPoint = (idx: number, val: number) => {
    const x =
      rows.length > 1
        ? padX + (idx / (rows.length - 1)) * (width - padX * 2)
        : padX;
    const norm = Math.min(Math.max((val - minVal) / (maxVal - minVal), 0), 1);
    const y = height - padY - norm * (height - padY * 2);
    return { x, y };
  };

  const valPath = rows
    .map((r, idx) => {
      const pt = toPoint(idx, r.val_macro_f1);
      return `${idx === 0 ? "M" : "L"}${pt.x.toFixed(1)},${pt.y.toFixed(1)}`;
    })
    .join(" ");

  const trainPath = rows
    .map((r, idx) => {
      const pt = toPoint(idx, r.train_macro_f1);
      return `${idx === 0 ? "M" : "L"}${pt.x.toFixed(1)},${pt.y.toFixed(1)}`;
    })
    .join(" ");

  return (
    <div className="animate-soft-fade space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-full border border-obsidian-border bg-obsidian-surface p-1">
          {(["ResNet18", "MobileNetV2"] as const).map((model) => (
            <button
              key={model}
              type="button"
              onClick={() => setSelectedModel(model)}
              aria-pressed={selectedModel === model}
              className={`min-h-[38px] rounded-full px-4 text-[13px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-dark ${
                selectedModel === model
                  ? "bg-white text-obsidian"
                  : "text-obsidian-muted hover:text-white"
              }`}
            >
              {model === "ResNet18" ? "ResNet-18" : "MobileNetV2"}
            </button>
          ))}
        </div>

        <p className="text-[13px] text-obsidian-muted">
          3 epoch head training dilanjutkan 5 epoch fine-tuning
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Interactive SVG curve from actual history CSV */}
        <div className="rounded-2xl border border-obsidian-border bg-obsidian-surface p-5 lg:col-span-5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[14px] font-medium text-white">Macro-F1 per epoch</p>
            <div className="flex items-center gap-3 text-[12px] text-obsidian-muted">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-accent-dark" />
                Validasi
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-white/40" />
                Latih
              </span>
            </div>
          </div>

          {rows.length > 0 ? (
            <svg
              viewBox={`0 0 ${width} ${height}`}
              role="img"
              aria-label={`Kurva Macro-F1 latih dan validasi ${selectedModel}`}
              className="mt-4 h-auto w-full"
            >
              {[0.7, 0.8, 0.9, 1.0].map((tick) => {
                const { y } = toPoint(0, tick);
                return (
                  <g key={tick}>
                    <line
                      x1={padX}
                      x2={width - padX}
                      y1={y}
                      y2={y}
                      stroke="rgba(255,255,255,0.08)"
                      strokeDasharray="3 4"
                    />
                    <text
                      x={padX - 8}
                      y={y + 4}
                      textAnchor="end"
                      fill="#A1A1AA"
                      fontSize="10"
                      fontFamily="var(--font-geist-mono)"
                    >
                      {Math.round(tick * 100)}%
                    </text>
                  </g>
                );
              })}

              {/* Vertical divider between head (3 epochs) and fine-tuning (5 epochs) */}
              {rows.length >= 4 ? (
                <line
                  x1={toPoint(2.5, 0.7).x}
                  x2={toPoint(2.5, 0.7).x}
                  y1={padY}
                  y2={height - padY}
                  stroke="rgba(255,255,255,0.18)"
                  strokeDasharray="4 4"
                />
              ) : null}

              <path
                d={trainPath}
                fill="none"
                stroke="rgba(255,255,255,0.4)"
                strokeWidth="2"
                strokeLinecap="round"
              />
              <path
                d={valPath}
                fill="none"
                stroke="#60A5FA"
                strokeWidth="2.5"
                strokeLinecap="round"
              />

              {rows.map((r, idx) => {
                const pt = toPoint(idx, r.val_macro_f1);
                return (
                  <g key={`${r.stage}-${r.epoch}`}>
                    <circle cx={pt.x} cy={pt.y} r="3.5" fill="#60A5FA" />
                    <text
                      x={pt.x}
                      y={height - 4}
                      textAnchor="middle"
                      fill="#A1A1AA"
                      fontSize="10"
                      fontFamily="var(--font-geist-mono)"
                    >
                      {r.stage === "head" ? `H${r.epoch}` : `F${r.epoch}`}
                    </text>
                  </g>
                );
              })}
            </svg>
          ) : null}

          {rows.length > 0 ? (
            <div className="mt-4 flex items-center justify-between border-t border-obsidian-border pt-3 font-mono text-[12px] text-obsidian-muted">
              <span>Validasi akhir</span>
              <span className="tabular-nums text-white">
                {formatMetricPercent(rows[rows.length - 1]?.val_macro_f1 ?? 0)}
              </span>
            </div>
          ) : null}
        </div>

        {/* Original experiment training curves artifact with zoom */}
        {activeChart ? (
          <div className="rounded-2xl border border-obsidian-border bg-obsidian-surface p-5 lg:col-span-7">
            <div className="mb-3 flex items-center justify-between gap-2">
              <p className="text-[14px] font-medium text-white">{activeChart.title}</p>
              <button
                type="button"
                onClick={(e) => onZoom(activeChart, e.currentTarget)}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-obsidian-border px-3.5 text-[12px] font-medium text-white transition-colors hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-dark"
              >
                <Maximize2 className="h-3.5 w-3.5" />
                <span>Perbesar</span>
              </button>
            </div>
            <div className="overflow-hidden rounded-xl bg-white p-2">
              <img
                src={resolveApiUrl(activeChart.url)}
                alt={activeChart.alt}
                loading="lazy"
                width={1200}
                height={480}
                className="h-auto w-full object-contain"
              />
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}

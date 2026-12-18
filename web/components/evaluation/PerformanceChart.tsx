"use client";

import { formatMetricPercent } from "@/lib/eurosat";

interface PerformanceChartProps {
  metricLabel: string;
  resnetValue: number;
  mobilenetValue: number;
}

export function PerformanceChart({
  metricLabel,
  resnetValue,
  mobilenetValue,
}: PerformanceChartProps) {
  const diffPoints = (resnetValue - mobilenetValue) * 100;
  const formattedDiff = new Intl.NumberFormat("id-ID", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
    signDisplay: "exceptZero",
  }).format(diffPoints);

  const items = [
    {
      name: "ResNet-18",
      value: resnetValue,
      barClass: "bg-accent-dark",
      textClass: "text-white",
    },
    {
      name: "MobileNetV2",
      value: mobilenetValue,
      barClass: "bg-white/45",
      textClass: "text-obsidian-muted",
    },
  ];

  return (
    <div className="rounded-2xl border border-obsidian-border bg-obsidian-surface/80 p-6 sm:p-8">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="text-[14px] font-medium text-white">
          Perbandingan skala penuh · {metricLabel}
        </p>
        <p className="font-mono text-[12px] tabular-nums text-obsidian-muted">
          Selisih ResNet-18 vs MobileNetV2: {formattedDiff} poin persentase
        </p>
      </div>

      {/* Honest 0% to 100% scale bars (never exaggerated) */}
      <div className="mt-6 space-y-5">
        {items.map((item) => {
          const clamped = Math.min(Math.max(item.value, 0), 1);
          return (
            <div key={item.name}>
              <div className="flex items-baseline justify-between gap-2 text-[14px]">
                <span className={`font-medium ${item.textClass}`}>{item.name}</span>
                <span className="font-mono text-[14px] tabular-nums text-white">
                  {formatMetricPercent(clamped)}
                </span>
              </div>
              <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-white/10">
                <div
                  style={{ transform: `scaleX(${clamped})` }}
                  className={`h-full w-full origin-left rounded-full transition-transform duration-500 ease-editorial ${item.barClass}`}
                />
              </div>
            </div>
          );
        })}
      </div>

      {/* Explicit 0-100% scale ticks */}
      <div
        aria-hidden="true"
        className="mt-4 flex justify-between border-t border-obsidian-border pt-2.5 font-mono text-[11px] tabular-nums text-obsidian-muted/75"
      >
        <span>0%</span>
        <span>25%</span>
        <span>50%</span>
        <span>75%</span>
        <span>100%</span>
      </div>
    </div>
  );
}

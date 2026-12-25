"use client";

import { useState } from "react";
import type { ChartAsset, HistoryRow, MetricsResponse, ModelName } from "@/lib/types";
import { formatMetricPercent } from "@/lib/eurosat";
import { Segmented } from "@/components/shared/Segmented";
import { OriginalChart } from "./OriginalChart";
import styles from "./evaluation.module.css";

const MODELS = [
  { key: "ResNet18", label: "ResNet-18" },
  { key: "MobileNetV2", label: "MobileNetV2" },
] as const satisfies ReadonlyArray<{ key: ModelName; label: string }>;

type MetricKey = "loss" | "accuracy" | "macro_f1";
const PLOTS: Array<{ key: MetricKey; label: string; min: number; max: number; ticks: number[] }> = [
  { key: "loss", label: "Loss", min: 0, max: 0.9, ticks: [0, 0.3, 0.6, 0.9] },
  { key: "accuracy", label: "Akurasi", min: 0.7, max: 1, ticks: [0.7, 0.8, 0.9, 1] },
  { key: "macro_f1", label: "Macro-F1", min: 0.7, max: 1, ticks: [0.7, 0.8, 0.9, 1] },
];

const W = 360;
const H = 214;
const LEFT = 38;
const RIGHT = 12;
const TOP = 12;
const BOTTOM = 30;
const decimals = new Intl.NumberFormat("id-ID", { minimumFractionDigits: 3, maximumFractionDigits: 3 });
const short = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 1 });

export function TrainingCurves({ metrics, charts }: { metrics: MetricsResponse; charts: ChartAsset[] }) {
  const [model, setModel] = useState<ModelName>("ResNet18");
  const rows = metrics.history[model] ?? [];
  const [picked, setPicked] = useState<number | null>(null);
  if (rows.length === 0) return <p className="text-slate">Riwayat pelatihan belum tersedia.</p>;

  const at = Math.min(picked ?? rows.length - 1, rows.length - 1);
  const split = rows.findIndex((r) => r.stage !== "head");
  const row = rows[at]!;

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <Segmented label="Model pada kurva" options={MODELS} value={model} onChange={setModel} />
        <OriginalChart chart={charts.find((c) => c.model === model)} />
      </div>
      <p className="mt-5 max-w-[62ch] text-[17px] leading-[1.55] text-slate">
        Tiga epoch pertama hanya melatih lapisan keluaran. Setelah garis tegak, sebagian lapisan akhir ikut dilatih dan
        skor validasi melonjak.
      </p>
      <p className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-1 text-[15px]" aria-live="polite">
        <span className="font-semibold">Epoch {at + 1}</span>
        <span className="inline-flex items-center gap-2">
          <span className={styles.keyVal} /> Validasi
        </span>
        <span className="inline-flex items-center gap-2">
          <span className={styles.keyTrain} /> Latih
        </span>
      </p>

      <div className="mt-6 grid gap-x-10 gap-y-9 md:grid-cols-3" key={model}>
        {PLOTS.map((plot) => (
          <Plot key={plot.key} plot={plot} rows={rows} at={at} split={split} row={row} onPick={setPicked} />
        ))}
      </div>
    </div>
  );
}

function Plot({
  plot,
  rows,
  at,
  split,
  row,
  onPick,
}: {
  plot: (typeof PLOTS)[number];
  rows: HistoryRow[];
  at: number;
  split: number;
  row: HistoryRow;
  onPick: (index: number | null) => void;
}) {
  const x = (i: number) => LEFT + (i * (W - LEFT - RIGHT)) / Math.max(1, rows.length - 1);
  const y = (v: number) => TOP + (1 - (v - plot.min) / (plot.max - plot.min)) * (H - TOP - BOTTOM);
  const format = plot.key === "loss" ? (v: number) => decimals.format(v) : formatMetricPercent;
  const tick = (v: number) => (plot.key === "loss" ? short.format(v) : `${Math.round(v * 100)}%`);
  const series = ["train", "val"] as const;
  const value = (r: HistoryRow, s: (typeof series)[number]) => r[`${s}_${plot.key}`];
  const pick = (event: React.PointerEvent<SVGSVGElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const px = ((event.clientX - box.left) / box.width) * W;
    onPick(Math.max(0, Math.min(rows.length - 1, Math.round(((px - LEFT) / (W - LEFT - RIGHT)) * (rows.length - 1)))));
  };

  return (
    <figure>
      <figcaption className="flex items-baseline justify-between gap-3">
        <span className="text-[17px] font-semibold">{plot.label}</span>
        <span className="text-[15px] tabular-nums">
          <strong className="font-semibold">{format(value(row, "val"))}</strong>
          <span className="ml-3 text-slate">{format(value(row, "train"))}</span>
        </span>
      </figcaption>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className={styles.plot}
        role="img"
        aria-label={`${plot.label} per epoch. Validasi akhir ${format(value(rows[rows.length - 1]!, "val"))}, latih akhir ${format(value(rows[rows.length - 1]!, "train"))}.`}
        onPointerMove={pick}
        onPointerDown={pick}
        onPointerLeave={() => onPick(null)}
      >
        {plot.ticks.map((t) => (
          <g key={t}>
            <line x1={LEFT} x2={W - RIGHT} y1={y(t)} y2={y(t)} className={styles.grid} />
            <text x={LEFT - 8} y={y(t) + 4} textAnchor="end">
              {tick(t)}
            </text>
          </g>
        ))}
        {rows.map((_, i) => (
          <text key={i} x={x(i)} y={H - 8} textAnchor="middle" data-on={i === at}>
            {i + 1}
          </text>
        ))}
        {split > 0 ? (
          <line x1={(x(split) + x(split - 1)) / 2} x2={(x(split) + x(split - 1)) / 2} y1={TOP} y2={H - BOTTOM} className={styles.divide} />
        ) : null}
        <line x1={x(at)} x2={x(at)} y1={TOP} y2={H - BOTTOM} className={styles.hair} />
        {series.map((s) => (
          <polyline
            key={s}
            pathLength={1}
            points={rows.map((r, i) => `${x(i)},${y(value(r, s))}`).join(" ")}
            className={s === "val" ? styles.lineVal : styles.lineTrain}
          />
        ))}
        {series.map((s) => (
          <circle key={s} cx={x(at)} cy={y(value(row, s))} r={4.5} className={s === "val" ? styles.dotVal : styles.dotTrain} />
        ))}
      </svg>
    </figure>
  );
}

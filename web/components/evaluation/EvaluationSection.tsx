"use client";

import { useState } from "react";
import type { MetricsResponse, ModelMetricRow, PredictionsFile, SampleItem } from "@/lib/types";
import { formatInteger, formatMetricPercent } from "@/lib/eurosat";
import { useTween } from "@/hooks/useTween";
import { Segmented } from "@/components/shared/Segmented";
import { ClassScores } from "./ClassScores";
import { ConfusionMatrix } from "./ConfusionMatrix";
import { ErrorAnalysis } from "./ErrorAnalysis";
import { PredictionMap } from "./PredictionMap";
import { Protocol } from "./Protocol";
import { TrainingCurves } from "./TrainingCurves";
import styles from "./evaluation.module.css";

const METRICS = [
  { key: "test_accuracy", label: "Akurasi", about: "Bagian citra uji yang ditebak benar." },
  { key: "test_macro_f1", label: "Macro-F1", about: "Rata-rata F1 sepuluh kelas, setiap kelas berbobot sama." },
  { key: "test_macro_precision", label: "Presisi", about: "Seberapa sering tebakan sebuah kelas memang benar, dirata-rata antarkelas." },
  { key: "test_macro_recall", label: "Recall", about: "Seberapa banyak anggota sebuah kelas berhasil ditemukan, dirata-rata antarkelas." },
] as const;
type MetricKey = (typeof METRICS)[number]["key"];

const TABS = [
  { key: "matriks", label: "Matriks kekeliruan" },
  { key: "kelas", label: "Skor per kelas" },
  { key: "kurva", label: "Kurva pelatihan" },
  { key: "protokol", label: "Data dan protokol" },
] as const;
type TabKey = (typeof TABS)[number]["key"];

const points = new Intl.NumberFormat("id-ID", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

interface EvaluationSectionProps {
  metrics: MetricsResponse | null;
  predictions: PredictionsFile | null;
  error: string | null;
  onTry: (sample: SampleItem) => void;
}

export function EvaluationSection({ metrics, predictions, error, onTry }: EvaluationSectionProps) {
  const [metric, setMetric] = useState<MetricKey>("test_accuracy");
  const [tab, setTab] = useState<TabKey>("matriks");
  const rn = metrics?.models.find((m) => m.model === "ResNet18");
  const mn = metrics?.models.find((m) => m.model === "MobileNetV2");
  const tests = metrics?.split_counts.test ?? 0;
  const correct = (row: ModelMetricRow) => Math.round(row.test_accuracy * tests);

  if (!metrics || !rn || !mn) {
    return (
      <section id="evaluasi" aria-labelledby="evaluasi-judul" className="min-h-[80vh] bg-paper" data-stop="Hasil uji">
        <div className="shell py-20 md:py-28">
          <h2 id="evaluasi-judul" className="title">
            Hasil uji
          </h2>
          <p role={error ? "alert" : undefined} className="mt-5 text-[18px] text-slate">
            {error ?? "Memuat hasil uji…"}
          </p>
        </div>
      </section>
    );
  }

  const gap = correct(rn) - correct(mn);
  const lead = gap >= 0 ? "ResNet-18" : "MobileNetV2";
  const chosen = METRICS.find((m) => m.key === metric)!;
  const difference = Math.abs(rn[metric] - mn[metric]) * 100;

  return (
    <section id="evaluasi" aria-labelledby="evaluasi-judul" className="bg-paper" data-stop="Hasil uji">
      <div className="shell py-20 md:py-28">
        <div className="max-w-[54rem]">
          <h2 id="evaluasi-judul" className="title">
            {lead} unggul {formatInteger(Math.abs(gap))} dari {formatInteger(tests)} citra
          </h2>
          <p className="mt-5 max-w-[40em] text-[18px] leading-[1.55] text-slate">
            Pada data uji yang sama, ResNet-18 menebak benar {formatInteger(correct(rn))} citra dan MobileNetV2{" "}
            {formatInteger(correct(mn))} citra. Selisihnya tipis, dan letak kesalahannya berbeda.
          </p>
        </div>

        <div className="mt-12 flex flex-wrap items-center justify-between gap-x-8 gap-y-4">
          <Segmented label="Metrik" options={METRICS} value={metric} onChange={setMetric} />
          <a href={metrics.csv_download_url} download="model_comparison.csv" className="link">
            Unduh CSV
          </a>
        </div>

        <div className="mt-8 grid gap-x-16 gap-y-10 md:grid-cols-2">
          <Score name="ResNet-18" value={rn[metric]} />
          <Score name="MobileNetV2" value={mn[metric]} hatched />
        </div>
        <p className="mt-7 max-w-[62ch] text-[17px] leading-[1.55] text-slate" aria-live="polite">
          {chosen.about} Selisih kedua model {points.format(difference)} poin persentase.
        </p>

        <div className="mt-20 md:mt-28">
          {predictions ? (
            <PredictionMap data={predictions} />
          ) : (
            <p className="text-slate">{error ?? "Memuat tebakan setiap citra uji…"}</p>
          )}
        </div>

        {predictions ? (
          <div className="mt-20 md:mt-28">
            <ErrorAnalysis data={predictions} onTry={onTry} />
          </div>
        ) : null}

        <div className="mt-20 md:mt-28">
          <Segmented label="Rincian evaluasi" options={TABS} value={tab} onChange={setTab} tabs="rincian" />
          <div
            key={tab}
            id={`rincian-${tab}`}
            role="tabpanel"
            aria-labelledby={`rincian-tab-${tab}`}
            className={`reveal ${styles.panel}`}
          >
            {tab === "matriks" ? (
              predictions ? (
                <ConfusionMatrix data={predictions} charts={metrics.charts.filter((c) => c.kind === "confusion_matrix")} />
              ) : null
            ) : null}
            {tab === "kelas" ? <ClassScores metrics={metrics} /> : null}
            {tab === "kurva" ? (
              <TrainingCurves metrics={metrics} charts={metrics.charts.filter((c) => c.kind === "training_curves")} />
            ) : null}
            {tab === "protokol" ? <Protocol metrics={metrics} /> : null}
          </div>
        </div>
      </div>
    </section>
  );
}

function Score({ name, value, hatched = false }: { name: string; value: number; hatched?: boolean }) {
  const shown = useTween(value);
  return (
    <div>
      <p className="text-[17px] font-semibold">{name}</p>
      <p className={styles.score}>{formatMetricPercent(shown)}</p>
      <div className={styles.bar} aria-hidden="true">
        <span data-hatched={hatched} style={{ transform: `scaleX(${shown})` }} />
      </div>
    </div>
  );
}

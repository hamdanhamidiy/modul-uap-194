"use client";

import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { ChevronDown, Download } from "lucide-react";
import type { ChartAsset, MetricsResponse } from "@/lib/types";
import { resolveApiUrl } from "@/lib/api";
import {
  formatInteger,
  formatMetricPercent,
  getClassGloss,
  MODEL_DISPLAY_NAME,
} from "@/lib/eurosat";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { ChartZoomDialog } from "@/components/ChartZoomDialog";
import {
  EVAL_METRICS,
  type EvalMetricKey,
  MetricSelector,
} from "./MetricSelector";
import { PerformanceChart } from "./PerformanceChart";
import { TrainingCurves } from "./TrainingCurves";
import { ConfusionMatrix } from "./ConfusionMatrix";

interface EvaluationSectionProps {
  metrics: MetricsResponse | null;
  error: string | null;
}

type EvalTabKey = "ringkasan" | "kurva" | "matrix" | "perkelas";

const EVAL_TABS: Array<{ key: EvalTabKey; label: string }> = [
  { key: "ringkasan", label: "Ringkasan" },
  { key: "kurva", label: "Kurva training" },
  { key: "matrix", label: "Confusion matrix" },
  { key: "perkelas", label: "Per kelas" },
];

export function EvaluationSection({ metrics, error }: EvaluationSectionProps) {
  const reducedMotion = useReducedMotion();
  const sectionRef = useRef<HTMLElement | null>(null);
  const numbersRef = useRef<HTMLDivElement | null>(null);
  const [selectedMetric, setSelectedMetric] = useState<EvalMetricKey>("test_accuracy");
  const [activeTab, setActiveTab] = useState<EvalTabKey>("ringkasan");
  const [zoomChart, setZoomChart] = useState<ChartAsset | null>(null);
  const zoomTriggerRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (reducedMotion || !sectionRef.current) return;
    gsap.registerPlugin(ScrollTrigger);
    const ctx = gsap.context(() => {
      gsap.from(sectionRef.current, {
        y: 18,
        duration: 0.6,
        ease: "power3.out",
        clearProps: "transform",
        scrollTrigger: {
          trigger: sectionRef.current,
          start: "top 86%",
          once: true,
        },
      });
    }, sectionRef);
    return () => ctx.revert();
  }, [reducedMotion]);

  // Subtle number update pulse on metric switch
  useEffect(() => {
    if (reducedMotion || !numbersRef.current) return;
    const ctx = gsap.context(() => {
      gsap.fromTo(
        "[data-eval-stat]",
        { y: 8, opacity: 0.45 },
        { y: 0, opacity: 1, duration: 0.35, stagger: 0.05, ease: "power3.out" },
      );
    }, numbersRef);
    return () => ctx.revert();
  }, [selectedMetric, reducedMotion]);

  const resnetRow = metrics?.models.find((m) => m.model === "ResNet18");
  const mobilenetRow = metrics?.models.find((m) => m.model === "MobileNetV2");
  const activeMetricOption =
    EVAL_METRICS.find((opt) => opt.key === selectedMetric) ?? EVAL_METRICS[0]!;

  const resnetVal = resnetRow ? resnetRow[selectedMetric] : 0;
  const mobilenetVal = mobilenetRow ? mobilenetRow[selectedMetric] : 0;

  const trainingCharts = metrics?.charts.filter((c) => c.kind === "training_curves") ?? [];
  const confusionCharts = metrics?.charts.filter((c) => c.kind === "confusion_matrix") ?? [];

  const resnetByClass = new Map(
    (metrics?.per_class.ResNet18 ?? []).map((r) => [r.class_name, r]),
  );
  const mobilenetByClass = new Map(
    (metrics?.per_class.MobileNetV2 ?? []).map((r) => [r.class_name, r]),
  );

  const openZoom = (chart: ChartAsset, trigger: HTMLButtonElement) => {
    zoomTriggerRef.current = trigger;
    setZoomChart(chart);
  };

  return (
    <section
      id="evaluasi"
      ref={sectionRef}
      aria-labelledby="evaluasi-heading"
      className="relative bg-obsidian py-20 text-white md:py-28 lg:py-32"
    >
      <div className="mx-auto max-w-editorial px-5 md:px-[5vw] lg:px-[6vw]">
        {/* Editorial header */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-end">
          <div className="lg:col-span-7">
            <h2
              id="evaluasi-heading"
              className="text-balance text-[clamp(36px,4.8vw,72px)] font-semibold leading-[1.03] tracking-[-0.05em] text-white"
            >
              Performa model.
            </h2>
            <p className="mt-4 max-w-[48ch] text-[17px] leading-[1.55] text-obsidian-muted sm:text-[19px]">
              {metrics
                ? `Perbandingan dua model pada ${formatInteger(metrics.split_counts.test)} citra uji EuroSAT.`
                : "Perbandingan dua model pada citra uji EuroSAT."}
            </p>
          </div>

          <div className="lg:col-span-5 lg:flex lg:justify-end">
            <p className="max-w-[38ch] text-[13px] leading-[1.55] text-obsidian-muted lg:text-right">
              Hasil evaluasi terpisah dari uji held-out dataset, berbeda dari skor keyakinan satu
              citra pada ruang klasifikasi.
            </p>
          </div>
        </div>

        {error && !metrics ? (
          <div
            role="alert"
            className="mt-10 rounded-2xl border border-amber-500/30 bg-amber-500/10 px-5 py-4 text-[14px] text-amber-200"
          >
            {error}
          </div>
        ) : null}

        {metrics && resnetRow && mobilenetRow ? (
          <>
            {/* Monumental side-by-side editorial numbers */}
            <div
              ref={numbersRef}
              className="mt-12 grid grid-cols-1 gap-8 border-y border-obsidian-border py-10 md:grid-cols-2 md:gap-12 md:py-14"
            >
              <div>
                <p className="text-[14px] font-medium text-obsidian-muted">ResNet-18</p>
                <p
                  data-eval-stat=""
                  className="mt-2 text-[clamp(52px,7vw,96px)] font-semibold leading-[1.0] tracking-[-0.055em] tabular-nums text-white"
                >
                  {formatMetricPercent(resnetVal)}
                </p>
                <p className="mt-3 text-[14px] text-obsidian-muted">
                  {activeMetricOption.label} ·{" "}
                  <span className="text-accent-dark">{activeMetricOption.description}</span>
                </p>
              </div>

              <div className="border-t border-obsidian-border pt-8 md:border-l md:border-t-0 md:pl-12 md:pt-0">
                <p className="text-[14px] font-medium text-obsidian-muted">MobileNetV2</p>
                <p
                  data-eval-stat=""
                  className="mt-2 text-[clamp(52px,7vw,96px)] font-semibold leading-[1.0] tracking-[-0.055em] tabular-nums text-white/90"
                >
                  {formatMetricPercent(mobilenetVal)}
                </p>
                <p className="mt-3 text-[14px] text-obsidian-muted">
                  {activeMetricOption.label} · Himpunan uji yang sama (
                  {formatInteger(metrics.split_counts.test)} citra)
                </p>
              </div>
            </div>

            {/* Metric selector + honest comparison bar chart */}
            <div className="mt-8 space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <MetricSelector selected={selectedMetric} onChange={setSelectedMetric} />

                <a
                  href={resolveApiUrl(metrics.csv_download_url)}
                  download="model_comparison.csv"
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-obsidian-border bg-obsidian-surface px-5 text-[14px] font-medium text-white transition-colors hover:bg-white/10 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-dark"
                >
                  <Download className="h-4 w-4 text-obsidian-muted" />
                  <span>Unduh CSV</span>
                </a>
              </div>

              <PerformanceChart
                metricLabel={activeMetricOption.label}
                resnetValue={resnetVal}
                mobilenetValue={mobilenetVal}
              />
            </div>

            {/* Interactive tabs: Ringkasan | Kurva training | Confusion matrix | Per kelas */}
            <div className="mt-12">
              <div
                role="tablist"
                aria-label="Detail evaluasi eksperimen"
                className="flex flex-wrap gap-2 border-b border-obsidian-border pb-3"
              >
                {EVAL_TABS.map((tab) => {
                  const active = activeTab === tab.key;
                  return (
                    <button
                      key={tab.key}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setActiveTab(tab.key)}
                      className={`relative min-h-[42px] rounded-full px-4 text-[14px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-dark ${
                        active
                          ? "bg-white/15 text-white"
                          : "text-obsidian-muted hover:text-white"
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              <div className="mt-7">
                {activeTab === "ringkasan" ? (
                  <div className="animate-soft-fade space-y-6">
                    <div className="overflow-x-auto rounded-2xl border border-obsidian-border bg-obsidian-surface">
                      <table className="w-full min-w-[540px] border-collapse text-left text-[15px]">
                        <thead>
                          <tr className="border-b border-obsidian-border text-[13px] text-obsidian-muted">
                            <th scope="col" className="px-6 py-4 font-medium">
                              Model
                            </th>
                            <th scope="col" className="px-5 py-4 text-right font-medium">
                              Accuracy
                            </th>
                            <th scope="col" className="px-5 py-4 text-right font-medium">
                              Macro-F1
                            </th>
                            <th scope="col" className="px-5 py-4 text-right font-medium">
                              Macro-Precision
                            </th>
                            <th scope="col" className="px-6 py-4 text-right font-medium">
                              Macro-Recall
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-obsidian-border">
                          {metrics.models.map((row) => (
                            <tr key={row.model} className="hover:bg-white/[0.03]">
                              <th scope="row" className="px-6 py-4 font-medium text-white">
                                {MODEL_DISPLAY_NAME[
                                  row.model as keyof typeof MODEL_DISPLAY_NAME
                                ] ?? row.model}
                              </th>
                              <td className="px-5 py-4 text-right font-mono tabular-nums text-white">
                                {formatMetricPercent(row.test_accuracy)}
                              </td>
                              <td className="px-5 py-4 text-right font-mono tabular-nums text-white">
                                {formatMetricPercent(row.test_macro_f1)}
                              </td>
                              <td className="px-5 py-4 text-right font-mono tabular-nums text-obsidian-muted">
                                {formatMetricPercent(row.test_macro_precision)}
                              </td>
                              <td className="px-6 py-4 text-right font-mono tabular-nums text-obsidian-muted">
                                {formatMetricPercent(row.test_macro_recall)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    {/* Expandable methodological details on demand */}
                    <details className="group rounded-2xl border border-obsidian-border bg-obsidian-surface/60">
                      <summary className="flex min-h-[52px] cursor-pointer list-none items-center justify-between gap-4 px-6 py-3.5 text-[14px] font-medium text-white focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-accent-dark">
                        <span>Detail dataset dan protokol eksperimen</span>
                        <ChevronDown className="h-4 w-4 text-obsidian-muted transition-transform duration-200 group-open:rotate-180" />
                      </summary>
                      <div className="grid grid-cols-1 gap-5 border-t border-obsidian-border px-6 py-5 text-[14px] sm:grid-cols-2 lg:grid-cols-4">
                        <div>
                          <p className="text-[12px] text-obsidian-muted">Dataset &amp; pembagian</p>
                          <p className="mt-1 font-mono text-[13px] tabular-nums text-white">
                            {formatInteger(metrics.dataset_count)} citra ·{" "}
                            {formatInteger(metrics.split_counts.train)} /{" "}
                            {formatInteger(metrics.split_counts.val)} /{" "}
                            {formatInteger(metrics.split_counts.test)}
                          </p>
                        </div>
                        <div>
                          <p className="text-[12px] text-obsidian-muted">Seed &amp; resolusi</p>
                          <p className="mt-1 font-mono text-[13px] tabular-nums text-white">
                            Seed {metrics.seed} · RGB {metrics.image_size} × {metrics.image_size} px
                          </p>
                        </div>
                        <div>
                          <p className="text-[12px] text-obsidian-muted">Pelatihan</p>
                          <p className="mt-1 text-[13px] text-white">
                            {metrics.protocol.pretraining ?? "ImageNet1K"} ·{" "}
                            {metrics.protocol.optimizer ?? "AdamW"} ·{" "}
                            {metrics.protocol.epochs_head ?? 3}+{metrics.protocol.epochs_fine ?? 5}{" "}
                            epoch
                          </p>
                        </div>
                        <div>
                          <p className="text-[12px] text-obsidian-muted">Catatan ilmiah</p>
                          <p className="mt-1 text-[13px] text-obsidian-muted">
                            Satu seed tanpa uji signifikansi statistik; khusus untuk domain EuroSAT
                            RGB.
                          </p>
                        </div>
                      </div>
                    </details>
                  </div>
                ) : null}

                {activeTab === "kurva" ? (
                  <TrainingCurves
                    charts={trainingCharts}
                    history={metrics.history}
                    onZoom={openZoom}
                  />
                ) : null}

                {activeTab === "matrix" ? (
                  <ConfusionMatrix charts={confusionCharts} onZoom={openZoom} />
                ) : null}

                {activeTab === "perkelas" ? (
                  <div className="animate-soft-fade overflow-x-auto rounded-2xl border border-obsidian-border bg-obsidian-surface">
                    <table className="w-full min-w-[660px] border-collapse text-left text-[14px]">
                      <thead>
                        <tr className="border-b border-obsidian-border text-[12px] text-obsidian-muted">
                          <th scope="col" className="px-6 py-4 font-medium">
                            Kelas
                          </th>
                          <th scope="col" className="px-4 py-4 text-right font-medium">
                            Support
                          </th>
                          <th scope="col" className="px-4 py-4 text-right font-medium">
                            ResNet-18 F1
                          </th>
                          <th scope="col" className="px-4 py-4 text-right font-medium">
                            ResNet-18 P / R
                          </th>
                          <th scope="col" className="px-4 py-4 text-right font-medium">
                            MobileNetV2 F1
                          </th>
                          <th scope="col" className="px-6 py-4 text-right font-medium">
                            MobileNetV2 P / R
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-obsidian-border">
                        {metrics.class_names.map((className) => {
                          const rn = resnetByClass.get(className);
                          const mn = mobilenetByClass.get(className);
                          return (
                            <tr key={className} className="hover:bg-white/[0.03]">
                              <th scope="row" className="px-6 py-3.5 font-medium text-white">
                                <span>{className}</span>
                                <span className="ml-2 text-[12px] font-normal text-obsidian-muted">
                                  {getClassGloss(className)}
                                </span>
                              </th>
                              <td className="px-4 py-3.5 text-right font-mono text-[13px] tabular-nums text-obsidian-muted">
                                {rn ? formatInteger(rn.support) : "—"}
                              </td>
                              <td className="px-4 py-3.5 text-right font-mono tabular-nums text-accent-dark">
                                {rn ? formatMetricPercent(rn.f1_score) : "—"}
                              </td>
                              <td className="px-4 py-3.5 text-right font-mono text-[12px] tabular-nums text-obsidian-muted">
                                {rn
                                  ? `${formatMetricPercent(rn.precision)} / ${formatMetricPercent(rn.recall)}`
                                  : "—"}
                              </td>
                              <td className="px-4 py-3.5 text-right font-mono tabular-nums text-white">
                                {mn ? formatMetricPercent(mn.f1_score) : "—"}
                              </td>
                              <td className="px-6 py-3.5 text-right font-mono text-[12px] tabular-nums text-obsidian-muted">
                                {mn
                                  ? `${formatMetricPercent(mn.precision)} / ${formatMetricPercent(mn.recall)}`
                                  : "—"}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                ) : null}
              </div>
            </div>
          </>
        ) : !error ? (
          <div className="mt-10 rounded-2xl border border-obsidian-border bg-obsidian-surface px-6 py-8 text-[14px] text-obsidian-muted">
            Memuat metrik evaluasi eksperimen…
          </div>
        ) : null}
      </div>

      <ChartZoomDialog
        chart={zoomChart}
        triggerRef={zoomTriggerRef}
        onClose={() => setZoomChart(null)}
      />
    </section>
  );
}

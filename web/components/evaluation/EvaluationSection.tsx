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
                  <ConfusionMatrix names={metrics.class_names} charts={confusionCharts} onZoom={openZoom} />
                ) : null}

                {activeTab === "perkelas" ? (
                  <div className="score-sheet animate-soft-fade overflow-x-auto rounded-2xl border border-obsidian-border bg-obsidian-surface">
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
                                {rn ? <>{formatMetricPercent(rn.f1_score)}<i className="f1-track"><i style={{width:rn.f1_score*100+"%",background:"#67e4c2"}}/></i></> : "—"}
                              </td>
                              <td className="px-4 py-3.5 text-right font-mono text-[12px] tabular-nums text-obsidian-muted">
                                {rn
                                  ? `${formatMetricPercent(rn.precision)} / ${formatMetricPercent(rn.recall)}`
                                  : "—"}
                              </td>
                              <td className="px-4 py-3.5 text-right font-mono tabular-nums text-white">
                                {mn ? <>{formatMetricPercent(mn.f1_score)}<i className="f1-track"><i style={{width:mn.f1_score*100+"%",background:"#ffc595"}}/></i></> : "—"}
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

      <style>{chartTheme}</style>
      <ChartZoomDialog
        chart={zoomChart}
        triggerRef={zoomTriggerRef}
        onClose={() => setZoomChart(null)}
      />
    </section>
  );
}

type PlotProps={charts:ChartAsset[],onZoom:(chart:ChartAsset,trigger:HTMLButtonElement)=>void};
const models=["ResNet18","MobileNetV2"] as const;
type Model=typeof models[number];
const display=(m:Model)=>m==="ResNet18"?"ResNet-18":m;
function Original({charts,onZoom,model}:PlotProps & {model:Model}){
 const asset=charts.find(c=>c.model===model);
 return asset?<button className="source-plot" onClick={e=>onZoom(asset,e.currentTarget)}>Grafik asli ↗</button>:null;
}
function TrainingCurves({history,...props}:PlotProps & {history:MetricsResponse["history"]}){
 const [model,set]=useState<Model>("ResNet18");
 const rows=history[model]??[];
 const [pos,select]=useState(7);
 const at=Math.min(pos,rows.length-1);
 const row=rows[at];
 if(!row)return <p>Riwayat pelatihan belum tersedia.</p>;
 const caption=(i:number)=>(rows[i]?.stage==="head"?"H":"F")+rows[i]?.epoch;
 return <div className="lab">
 <div className="lab-tools"><div>{models.map(m=><button key={m} aria-pressed={m===model} onClick={()=>set(m)}>{display(m)}</button>)}</div><Original {...props} model={model}/></div>
 <div className="plots" key={model}>{(["loss","accuracy","macro_f1"] as const).map((metric,i)=>{
 const loss=i===0;
 const format=(x:number)=>loss?x.toFixed(4).replace(".",","):formatMetricPercent(x);
 const x=(j:number)=>34+j*288/Math.max(1,rows.length-1);
 const y=(v:number)=>172-150*(loss?v:(v-.7)/.3);
 return <article key={metric}>
 <h3>{["Loss","Akurasi","Macro-F1"][i]}</h3>
 <div className="values">{(["train","val"] as const).map(k=><span key={k}>{k==="train"?"Latih":"Validasi"}<strong>{format(row[`${k}_${metric}`])}</strong></span>)}</div>
 <svg viewBox="0 0 350 205" role="img" aria-label={"Kurva "+metric+" "+display(model)} onPointerMove={e=>{const r=e.currentTarget.getBoundingClientRect();select(Math.max(0,Math.min(rows.length-1,Math.round(((e.clientX-r.left)/r.width*350-34)/288*(rows.length-1)))) )}}>
 {(loss?[0,.25,.5,.75,1]:[.7,.8,.9,1]).map(t=><g key={t}><path d={"M34 "+y(t)+"H322"} stroke="#ffffff20" strokeDasharray="3 4"/><text x="0" y={y(t)+4}>{loss?String(t).replace(".",","):Math.round(t*100)+"%"}</text></g>)}
 <path d={"M"+x(at)+" 15V177"} stroke="#bdded899"/>
 {rows.map((_,j)=><text key={j} x={x(j)} y="196" textAnchor="middle">{caption(j)}</text>)}
 {(["train","val"] as const).map((k,n)=>{const color=n?"#67e4c2":"#ffc595";const key=`${k}_${metric}` as const;
 return <g key={k}><polyline className="trace" pathLength="1" points={rows.map((v,j)=>x(j)+","+y(v[key])).join(" ")} fill="none" stroke={color} strokeWidth="2.6" strokeLinejoin="round"/>
 <circle cx={x(at)} cy={y(row[key])} r={n?4:6} fill={color} stroke="#102729" strokeWidth="1.4"/></g>})}
 </svg></article>})}</div>
 <div className="lab-tools"><div>{rows.map((_,j)=><button key={j} aria-pressed={at===j} onClick={()=>select(j)}>{caption(j)}</button>)}</div><span>H = pelatihan awal · F = fine-tuning</span></div></div>
}
// Counts aggregated from results/{model}_test_predictions.csv in classification report order.
const matrices:Record<Model,number[][]>={"ResNet18":[[422,1,1,3,1,0,20,0,0,2],[0,441,8,0,0,0,0,0,1,0],[0,2,441,2,0,3,1,0,1,0],[2,0,0,351,9,2,2,3,6,0],[0,0,0,0,361,0,0,14,0,0],[10,8,5,0,0,272,1,0,0,4],[3,0,10,2,4,0,356,0,0,0],[0,0,1,0,1,0,0,448,0,0],[4,1,0,8,0,1,0,0,357,4],[1,0,0,0,0,0,0,0,0,449]],"MobileNetV2":[[429,0,0,2,0,5,10,0,0,4],[0,440,5,0,0,3,0,0,0,2],[0,8,426,1,0,6,4,0,1,4],[0,0,5,355,3,1,3,2,6,0],[0,0,0,1,368,0,0,6,0,0],[5,7,3,1,0,279,4,0,0,1],[7,0,11,1,2,0,353,0,1,0],[0,1,2,0,1,0,3,443,0,0],[5,2,0,22,0,0,0,0,342,4],[0,0,1,0,0,1,0,0,0,448]]};
function ConfusionMatrix({names,...props}:PlotProps & {names:string[]}){
 const [mode,set]=useState<Model|"Keduanya">("Keduanya");
 const [rate,toggle]=useState(false);
 const [[a,b],setCell]=useState<[number,number]>([8,3]);
 const pending=useRef(0);
 useEffect(()=>()=>cancelAnimationFrame(pending.current),[]);
 function pick(pair:[number,number]){
   cancelAnimationFrame(pending.current);
   if(pair[0]!==a||pair[1]!==b)pending.current=requestAnimationFrame(()=>setCell(pair));
 }
 return <div className="lab"><div className="lab-tools"><div>{(["Keduanya",...models] as const).map(m=><button key={m} aria-pressed={mode===m} onClick={()=>set(m)}>{m==="Keduanya"?m:display(m)}</button>)}</div>
 <div>{["Jumlah","% per baris"].map((v,i)=><button key={v} aria-pressed={rate===!!i} onClick={()=>toggle(!!i)}>{v}</button>)}</div></div>
 <div className="heat-pair">{models.filter(m=>mode==="Keduanya"||m===mode).map(m=>{
 const mat=matrices[m],total=mat[a]!.reduce((s,n)=>s+n,0),count=mat[a]![b]!;
 return <article key={m}><div className="heat-heading"><h3>{display(m)}</h3><Original {...props} model={m}/></div>
 <p className="read-cell">{names[a]} → {names[b]} <strong>{count} / {total} · {formatMetricPercent(count/total)}</strong></p>
 <div className="heat-scroll"><div className="heat-grid">
 <span>Aktual ↓</span>{names.map((v,j)=><span key={v} title={v} className={j===b?"lit":""}>{j+1}</span>)}
 {mat.map((r,i)=>{const sum=r.reduce((s,n)=>s+n,0);return <div style={{display:"contents"}} key={i}><span className={i===a?"lit":""}>{i+1} {names[i]}</span>{r.map((n,j)=>{
 const label=names[i]+" → "+names[j]+": "+n+" / "+sum;
 return <button key={j} title={label} aria-label={label} aria-pressed={a===i&&b===j} onFocus={()=>pick([i,j])} onMouseEnter={()=>pick([i,j])} onClick={()=>pick([i,j])}
 style={{background:i===j?"rgba(103,228,194,"+n/sum+")":n?"rgba(255,153,89,"+(.13+.26*Math.sqrt(n/22))+")":"#ffffff08",color:i===j?"#062924":n?"#ffdfc6":"#8aa6a3"}}>{rate?(100*n/sum).toFixed(1).replace(".",","):n}</button>
 })}</div>})}</div></div>
 <p className="axis">Prediksi → Nomor kolom mengikuti urutan kelas di kiri.</p>
 </article>})}</div><p className="axis"><span style={{color:"#67e4c2"}}>● Benar</span>　<span style={{color:"#ffc595"}}>● Salah</span>　Pilih sel untuk membandingkan kedua model.</p></div>
}

const chartTheme=`
#evaluasi .bg-obsidian-surface,.lab article{background:#102c2d;border:1px solid #ffffff19}
#evaluasi .text-accent-dark{color:#67e4c2}
.lab{display:grid;grid-template-columns:minmax(0,1fr);gap:20px;min-width:0;font-variant-numeric:tabular-nums}
.lab-tools,.heat-heading,.values,.read-cell,.lab-tools>div{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}
.lab-tools,.axis,.source-plot,.values{color:#bbcfcc;font-size:13px}
.lab-tools>div{justify-content:flex-start;gap:3px;background:#061919;padding:4px;border-radius:24px}
.lab-tools button,.source-plot{padding:10px 14px;border-radius:24px;transition:background .2s,color .2s}
.lab-tools button:hover,.source-plot:hover{background:#ffffff14;color:white}
.lab-tools button[aria-pressed=true]{background:#baf4de;color:#102728;font-weight:600}
.lab button:focus-visible{outline:2px solid white;outline-offset:2px}
.plots,.heat-pair{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px}
.heat-pair{grid-template-columns:repeat(auto-fit,minmax(min(100%,475px),1fr))}
.lab article{min-width:0;border-radius:20px;padding:clamp(14px,1.45vw,26px)}
.lab h3{font-size:21px;letter-spacing:-.04em;font-weight:550;color:white}
.values{margin:18px 0 6px}
.values strong{display:block;font-weight:500;font-size:clamp(20px,2vw,32px);letter-spacing:-.05em;color:#ffc595}
.values span+span{text-align:right}.values span+span strong{color:#67e4c2}
.plots svg{width:100%;cursor:crosshair;fill:#bcd2cd;font-size:11px}
.read-cell{font-size:14px;color:#d7e8e5;margin:14px 0;min-height:44px}
.read-cell strong{color:#ffdeb9;font-weight:500}
.heat-scroll{overflow:auto;padding:3px}
.heat-grid{display:grid;grid-template-columns:135px repeat(10,minmax(31px,1fr));min-width:475px;gap:3px;align-items:center;font-size:12px}
.heat-grid span{color:#abc6c2;text-align:center;font-size:11px;padding:5px 0}
.heat-grid>span:first-child,.heat-grid div span{text-align:left;position:sticky;left:0;background:#102c2d;z-index:1}
.heat-grid span.lit{color:#fff;font-weight:650}
.heat-grid button{height:clamp(32px,2.7vw,48px);border-radius:5px;transition:background .16s,scale .16s}
.heat-grid button[aria-pressed=true]{outline:2px solid #fff;outline-offset:-2px;scale:1.025}
.lab .axis{margin-top:12px}
.f1-track,.f1-track i{display:block;height:3px;border-radius:4px;transform-origin:left}
.f1-track{background:#ffffff25;margin:6px 0 0}
#evaluasi table tr:hover{background:#ffffff09}
@media(max-width:920px){.plots{grid-template-columns:1fr}.plots svg{max-width:560px;display:block;margin:auto}.lab-tools button{padding:10px}}
@media(prefers-reduced-motion:no-preference){
.trace{stroke-dasharray:1;animation:drawMetric .85s ease-out}
.heat-grid,.lab article{animation:plotEnter .32s cubic-bezier(.22,1,.36,1) backwards}
.f1-track i{animation:extendBar .65s ease-out}
@keyframes drawMetric{from{stroke-dashoffset:1}to{stroke-dashoffset:0}}
@keyframes plotEnter{from{opacity:0;translate:0 6px}}
@keyframes extendBar{from{transform:scaleX(0)}}
}
`;

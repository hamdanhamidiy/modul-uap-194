"use client";

import type { MetricsResponse, PerClassMetric } from "@/lib/types";
import { classColor, formatInteger, formatMetricPercent, getClassGloss } from "@/lib/eurosat";
import styles from "./evaluation.module.css";

const FROM = 0.9;
const at = (v: number) => `${((Math.max(FROM, v) - FROM) / (1 - FROM)) * 100}%`;

export function ClassScores({ metrics }: { metrics: MetricsResponse }) {
  const find = (model: string, name: string) => metrics.per_class[model]?.find((r) => r.class_name === name);
  const rows = metrics.class_names
    .map((name) => ({ name, rn: find("ResNet18", name), mn: find("MobileNetV2", name) }))
    .filter((r): r is { name: string; rn: PerClassMetric; mn: PerClassMetric } => Boolean(r.rn && r.mn))
    .sort((a, b) => a.rn.f1_score + a.mn.f1_score - (b.rn.f1_score + b.mn.f1_score));

  const hardest = rows[0];

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-3">
        <p className="max-w-[68ch] text-[17px] leading-[1.55] text-slate">
          Skor F1 tiap kelas, dari yang paling sulit.{" "}
          {hardest ? `${getClassGloss(hardest.name)} menempati urutan pertama.` : null} Sumbu dimulai dari 90 persen
          supaya selisih kecil terlihat.
        </p>
        <p className="flex items-center gap-5 text-[15px]">
          <span className="inline-flex items-center gap-2">
            <span className={styles.markFull} /> ResNet-18
          </span>
          <span className="inline-flex items-center gap-2">
            <span className={styles.markOpen} /> MobileNetV2
          </span>
        </p>
      </div>

      <div className={styles.dumbbells}>
        <div className={styles.axis} aria-hidden="true">
          {[90, 92, 94, 96, 98, 100].map((v) => (
            <span key={v} style={{ left: at(v / 100) }}>
              <i>{v}%</i>
            </span>
          ))}
        </div>
        {rows.map(({ name, rn, mn }) => {
          const low = Math.min(rn.f1_score, mn.f1_score);
          const high = Math.max(rn.f1_score, mn.f1_score);
          return (
            <div key={name} className={styles.dumbbell} style={{ "--c": classColor(name) } as React.CSSProperties}>
              <span className={styles.dumbbellName}>{getClassGloss(name)}</span>
              <span className={styles.rail} aria-hidden="true">
                <span className={styles.span} style={{ left: at(low), width: `calc(${at(high)} - ${at(low)})` }} />
                <span className={styles.markOpen} style={{ left: at(mn.f1_score) }} />
                <span className={styles.markFull} style={{ left: at(rn.f1_score) }} />
              </span>
              <span className={styles.pairValue}>
                <span aria-label="ResNet-18">{formatMetricPercent(rn.f1_score)}</span>
                <span aria-label="MobileNetV2" className="text-slate">
                  {formatMetricPercent(mn.f1_score)}
                </span>
              </span>
            </div>
          );
        })}
      </div>

      <details className={styles.details}>
        <summary>Presisi, recall, dan jumlah citra tiap kelas</summary>
        <div className="scroll-x" tabIndex={0} role="region" aria-label="Tabel skor per kelas">
          <table className={styles.scores}>
            <thead>
              <tr>
                <th scope="col" rowSpan={2}>
                  Kelas
                </th>
                <th scope="col" rowSpan={2}>
                  Citra
                </th>
                <th scope="colgroup" colSpan={3}>
                  ResNet-18
                </th>
                <th scope="colgroup" colSpan={3}>
                  MobileNetV2
                </th>
              </tr>
              <tr>
                {["rn", "mn"].flatMap((m) =>
                  ["Presisi", "Recall", "F1"].map((h) => (
                    <th scope="col" key={m + h}>
                      {h}
                    </th>
                  )),
                )}
              </tr>
            </thead>
            <tbody>
              {rows.map(({ name, rn, mn }) => (
                <tr key={name}>
                  <th scope="row">
                    {getClassGloss(name)} <span className="font-normal text-slate">{name}</span>
                  </th>
                  <td>{formatInteger(rn.support)}</td>
                  {[rn, mn].flatMap((r, i) =>
                    [r.precision, r.recall, r.f1_score].map((v, k) => <td key={`${i}-${k}`}>{formatMetricPercent(v)}</td>),
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}

"use client";

import { useMemo, useState } from "react";
import type { PredictionResponse } from "@/lib/types";
import { buildAlignedClassComparison, classColor, type ComparisonSortKey, formatProbability } from "@/lib/eurosat";
import { Segmented } from "@/components/shared/Segmented";
import styles from "./classifier.module.css";

const SORTS = [
  { key: "resnet", label: "ResNet-18" },
  { key: "mobilenet", label: "MobileNetV2" },
  { key: "class", label: "Nama kelas" },
] as const satisfies ReadonlyArray<{ key: ComparisonSortKey; label: string }>;

export function AllClasses({ prediction }: { prediction: PredictionResponse }) {
  const [sort, setSort] = useState<ComparisonSortKey>("resnet");
  const rows = useMemo(
    () =>
      buildAlignedClassComparison(
        prediction.classes,
        prediction.models.ResNet18.probabilities,
        prediction.models.MobileNetV2.probabilities,
        sort,
      ),
    [prediction, sort],
  );

  return (
    <div id="semua-kelas" className="reveal mt-3 pb-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-[15px] text-slate">
          Batang penuh untuk ResNet-18, batang bergaris untuk MobileNetV2.
        </p>
        <Segmented label="Urutkan menurut" options={SORTS} value={sort} onChange={setSort} />
      </div>
      <table className={styles.table}>
        <thead className="sr-only">
          <tr>
            <th scope="col">Kelas</th>
            <th scope="col">Batang probabilitas</th>
            <th scope="col">ResNet-18</th>
            <th scope="col">MobileNetV2</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.className} style={{ "--c": classColor(row.className) } as React.CSSProperties}>
              <th scope="row">{row.gloss}</th>
              <td aria-hidden="true">
                <span className={styles.track}>
                  <span className={styles.fill} style={{ "--v": row.resnetProbability } as React.CSSProperties} />
                </span>
                <span className={styles.track}>
                  <span
                    className={`${styles.fill} ${styles.hatched}`}
                    style={{ "--v": row.mobilenetProbability } as React.CSSProperties}
                  />
                </span>
              </td>
              <td className="px">{formatProbability(row.resnetProbability)}</td>
              <td className="px">{formatProbability(row.mobilenetProbability)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

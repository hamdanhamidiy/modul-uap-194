"use client";

import { useMemo, useState } from "react";
import type { ChartAsset, ModelName, PredictionsFile } from "@/lib/types";
import { classColor, formatInteger, formatMetricPercent, getClassGloss, getShortGloss, MODEL_DISPLAY_NAME } from "@/lib/eurosat";
import { Segmented } from "@/components/shared/Segmented";
import { OriginalChart } from "./OriginalChart";
import styles from "./evaluation.module.css";

const MODELS: ModelName[] = ["ResNet18", "MobileNetV2"];
const UNITS = [
  { key: "count", label: "Jumlah" },
  { key: "rate", label: "Persen" },
] as const;
const SHOWN = [
  { key: "ResNet18", label: "ResNet-18" },
  { key: "MobileNetV2", label: "MobileNetV2" },
] as const;

function countMatrix(data: PredictionsFile, model: ModelName): number[][] {
  const matrix = data.classes.map(() => data.classes.map(() => 0));
  const { predicted } = data.models[model];
  for (let i = 0; i < data.ids.length; i++) matrix[Number(data.actual[i])]![Number(predicted[i])]! += 1;
  return matrix;
}

const oneDecimal = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 1 });

export function ConfusionMatrix({ data, charts }: { data: PredictionsFile; charts: ChartAsset[] }) {
  const { classes } = data;
  const matrices = useMemo(
    () => ({ ResNet18: countMatrix(data, "ResNet18"), MobileNetV2: countMatrix(data, "MobileNetV2") }),
    [data],
  );
  const [unit, setUnit] = useState<"count" | "rate">("count");
  const [phoneModel, setPhoneModel] = useState<ModelName>("ResNet18");
  // Mulai dari kebingungan yang menjadi judul halaman ini: sungai yang dibaca sebagai jalan raya.
  const [[row, col], setCell] = useState<[number, number]>(() => [classes.indexOf("River"), classes.indexOf("Highway")]);

  const total = matrices.ResNet18[row]!.reduce((a, b) => a + b, 0);
  const worst = Math.max(...MODELS.flatMap((m) => matrices[m].flatMap((r, i) => r.filter((_, j) => i !== j))));
  const same = row === col;
  const phrase = (m: ModelName) => {
    const n = matrices[m][row]![col]!;
    return (
      <strong className="font-semibold text-ink">
        {formatInteger(n)} kali ({formatMetricPercent(n / total)})
      </strong>
    );
  };

  return (
    <div>
      <div className="flex flex-wrap items-center gap-3">
        <Segmented label="Satuan" options={UNITS} value={unit} onChange={setUnit} />
        <div className="lg:hidden">
          <Segmented label="Model pada matriks" options={SHOWN} value={phoneModel} onChange={setPhoneModel} />
        </div>
      </div>

      <p className="mt-5 min-h-[5.6em] max-w-[62ch] text-[17px] leading-[1.55] text-slate sm:min-h-[3.2em]" aria-live="polite">
        Dari {formatInteger(total)} citra {getClassGloss(classes[row]!).toLowerCase()}, ResNet-18{" "}
        {same ? "menebak benar" : `menyebutnya ${getClassGloss(classes[col]!).toLowerCase()}`} {phrase("ResNet18")} dan
        MobileNetV2 {phrase("MobileNetV2")}.
      </p>

      <div className="mt-4 grid gap-x-12 gap-y-10 lg:grid-cols-2">
        {MODELS.map((m) => (
          <figure key={m} className={m === phoneModel ? "" : "hidden lg:block"}>
            <figcaption className="mb-3 flex items-baseline justify-between gap-4">
              <span className="text-[17px] font-semibold">{MODEL_DISPLAY_NAME[m]}</span>
              <OriginalChart chart={charts.find((c) => c.model === m)} />
            </figcaption>
            <div className={styles.matrix} role="grid" aria-label={`Confusion matrix ${MODEL_DISPLAY_NAME[m]}`}>
              <div role="row" className="contents">
                <span role="columnheader" className={styles.corner}>
                  Asli
                </span>
                {classes.map((name, j) => (
                  <span
                    key={name}
                    role="columnheader"
                    title={getClassGloss(name)}
                    className={styles.head}
                    data-on={j === col}
                  >
                    <span className="sr-only">Ditebak {getClassGloss(name)}</span>
                    <span className="swatch" style={{ "--c": classColor(name) } as React.CSSProperties} />
                  </span>
                ))}
              </div>
              {matrices[m].map((values, i) => {
                const sum = values.reduce((a, b) => a + b, 0);
                return (
                  <div role="row" className="contents" key={classes[i]}>
                    <span role="rowheader" className={styles.rowName} data-on={i === row}>
                      <span className="swatch" style={{ "--c": classColor(classes[i]!) } as React.CSSProperties} />
                      <span className="lg:hidden">{getShortGloss(classes[i]!)}</span>
                      <span className="hidden lg:inline">{getClassGloss(classes[i]!)}</span>
                    </span>
                    {values.map((n, j) => {
                      // Dibatasi 72 persen supaya angka tetap terbaca di atas warna yang paling pekat.
                      const strength = i === j ? 0.5 : n === 0 ? 0 : 0.3 + 0.42 * Math.sqrt(n / worst);
                      return (
                        <button
                          key={j}
                          type="button"
                          role="gridcell"
                          tabIndex={i === row && j === col ? 0 : -1}
                          aria-selected={i === row && j === col}
                          aria-label={`Asli ${getClassGloss(classes[i]!)}, ditebak ${getClassGloss(classes[j]!)}: ${n} dari ${sum}`}
                          className={styles.cell}
                          data-zero={n === 0}
                          style={{ "--c": classColor(classes[j]!), "--s": `${strength * 100}%` } as React.CSSProperties}
                          onPointerEnter={() => setCell([i, j])}
                          onFocus={() => setCell([i, j])}
                          onClick={() => setCell([i, j])}
                          onKeyDown={(event) => {
                            const move = { ArrowRight: [0, 1], ArrowLeft: [0, -1], ArrowDown: [1, 0], ArrowUp: [-1, 0] }[event.key];
                            if (!move) return;
                            event.preventDefault();
                            const next = (i + move[0]!) * classes.length + j + move[1]!;
                            const cells = event.currentTarget.closest('[role="grid"]')!.querySelectorAll<HTMLElement>('[role="gridcell"]');
                            if (j + move[1]! >= 0 && j + move[1]! < classes.length) cells[next]?.focus();
                          }}
                        >
                          {n === 0 ? "" : unit === "count" ? n : oneDecimal.format((100 * n) / sum)}
                        </button>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          </figure>
        ))}
      </div>
      <p className="mt-5 text-[15px] text-slate">
        Baris adalah label asli, kolom adalah tebakan dengan urutan kelas yang sama. Makin pekat warnanya, makin sering
        kekeliruan itu terjadi.
      </p>
    </div>
  );
}

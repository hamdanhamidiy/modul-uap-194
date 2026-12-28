"use client";

import { useMemo, useState } from "react";
import type { ModelName, PredictionsFile, SampleItem } from "@/lib/types";
import { analyseErrors, type Mistake, type Pair } from "@/lib/errors";
import { classColor, formatInteger, formatProbability, getClassGloss, MODEL_DISPLAY_NAME } from "@/lib/eurosat";
import styles from "./errors.module.css";

const MODELS: ModelName[] = ["ResNet18", "MobileNetV2"];
/** Jumlah yang tampil; citranya disiapkan tools/error_images.py. */
const PAIRS_SHOWN = 3;
const EXAMPLES_SHOWN = 4;

/** Dugaan penyebab, ditulis setelah melihat citra yang salah pada tiap pasangan. */
const REASONS: Record<string, string> = {
  "Highway-River": "sungai yang lurus dengan tepi terang tampak mirip jalan. Beberapa petak bahkan memuat keduanya.",
  "AnnualCrop-PermanentCrop":
    "keduanya berupa petak lahan bersudut tegas. Barisan pohon yang membedakannya nyaris tidak terlihat dari satelit.",
  "HerbaceousVegetation-PermanentCrop": "kebun di lahan kering tampak sebagai bintik tak beraturan, mirip semak liar.",
};

const lower = (name: string) => getClassGloss(name).toLowerCase();

const toSample = (m: Mistake): SampleItem => ({
  id: `salah-${m.file}`,
  label: getClassGloss(m.actual),
  class_name: m.actual,
  split: "test",
  accessible_name: `Citra uji ${m.file}, label asli ${lower(m.actual)}`,
  filename: m.file,
  url: `/salah/${m.file}`,
  width: 64,
  height: 64,
  size_bytes: 0,
  mime_type: "image/jpeg",
  reference: {
    ResNet18: { predicted_class: m.predicted.ResNet18, confidence: m.confidence.ResNet18 },
    MobileNetV2: { predicted_class: m.predicted.MobileNetV2, confidence: m.confidence.MobileNetV2 },
  },
});

export function ErrorAnalysis({ data, onTry }: { data: PredictionsFile; onTry: (sample: SampleItem) => void }) {
  const report = useMemo(() => analyseErrors(data), [data]);
  const pairs = report.pairs.slice(0, PAIRS_SHOWN);
  const [chosen, setChosen] = useState(pairs[0]!.key);
  const pair = pairs.find((p) => p.key === chosen)!;
  const most = Math.max(...pairs.flatMap((p) => MODELS.map((m) => p.count[m])));
  return (
    <section aria-labelledby="kesalahan-judul" id="analisis-kesalahan" className={styles.root}>
      <h3 id="kesalahan-judul" className="text-[clamp(26px,2.8vw,40px)]">
        Analisis kesalahan
      </h3>
      <p className={styles.lead}>
        {formatInteger(report.count)} dari {formatInteger(data.ids.length)} citra uji salah ditebak sedikitnya satu model.
        Ini tiga pasangan kelas yang paling sering tertukar.
      </p>

      <div className={styles.confused}>
        <div className={styles.pairs} role="group" aria-label="Pasangan kelas yang tertukar">
          <p className={styles.pairHead} aria-hidden="true">
            <span className={styles.key} data-part="rn" /> ResNet-18
            <span className={styles.key} data-part="mn" /> MobileNetV2
          </p>
          {pairs.map((p) => (
            <PairButton key={p.key} pair={p} most={most} on={p.key === chosen} onChoose={() => setChosen(p.key)} />
          ))}
        </div>
        <Examples key={pair.key} pair={pair} onTry={onTry} />
      </div>
    </section>
  );
}

function PairButton({ pair, most, on, onChoose }: { pair: Pair; most: number; on: boolean; onChoose: () => void }) {
  const [a, b] = pair.classes;
  return (
    <button type="button" aria-pressed={on} className={styles.pair} onClick={onChoose}>
      <span className={styles.pairName}>
        <span className={styles.pairClass}>
          <span className="swatch" style={{ "--c": classColor(a) } as React.CSSProperties} />
          {getClassGloss(a)}
        </span>
        <span className="text-slate" aria-label="tertukar dengan">
          ↔
        </span>
        <span className={styles.pairClass}>
          <span className="swatch" style={{ "--c": classColor(b) } as React.CSSProperties} />
          {getClassGloss(b)}
        </span>
      </span>
      {MODELS.map((m) => (
        <span key={m} className={styles.pairBar}>
          <span data-part={m === "ResNet18" ? "rn" : "mn"} style={{ transform: `scaleX(${pair.count[m] / most})` }} />
          <span>
            <span className="sr-only">{MODEL_DISPLAY_NAME[m]} </span>
            {pair.count[m]}
          </span>
        </span>
      ))}
    </button>
  );
}

function Examples({ pair, onTry }: { pair: Pair; onTry: (sample: SampleItem) => void }) {
  return (
    <div className={`reveal ${styles.examples}`}>
      <p className={styles.reason}>Dugaan penyebab: {REASONS[pair.key]}</p>
      <p className="mt-3 text-[15px] text-slate">Pilih citra untuk membedahnya dengan Grad-CAM.</p>
      <ul className={styles.gallery}>
        {pair.mistakes.slice(0, EXAMPLES_SHOWN).map((m) => (
          <li key={m.file}>
            <button type="button" onClick={() => onTry(toSample(m))} className={styles.card}>
              <img
                src={`/salah/${m.file}`}
                width={64}
                height={64}
                loading="lazy"
                decoding="async"
                className="patch"
                alt={`Citra uji ${lower(m.actual)}`}
              />
              <span className={styles.truth}>
                Asli <strong>{lower(m.actual)}</strong>
              </span>
              {MODELS.map((model) => (
                <span key={model} className={styles.guess} data-right={m.predicted[model] === m.actual}>
                  <span className="swatch" style={{ "--c": classColor(m.predicted[model]) } as React.CSSProperties} />
                  <span>
                    <span className={styles.who}>{MODEL_DISPLAY_NAME[model]}</span>
                    {m.predicted[model] === m.actual ? "benar" : lower(m.predicted[model])}{" "}
                    {formatProbability(m.confidence[model])}
                  </span>
                </span>
              ))}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

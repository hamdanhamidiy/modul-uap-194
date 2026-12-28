"use client";

import { useEffect, useRef, useState } from "react";
import type { ModelName, PredictionResponse, SelectedInput } from "@/lib/types";
import { getClassGloss, MODEL_DISPLAY_NAME } from "@/lib/eurosat";
import { CAM_GRADIENT, drawHeatmap, peakPosition } from "@/lib/grad-cam";
import { Segmented } from "@/components/shared/Segmented";
import styles from "./classifier.module.css";

const MODELS: ModelName[] = ["ResNet18", "MobileNetV2"];
const OWN = "jawaban";

/** Grad-CAM kedua model di atas citra yang sama. */
export function GradCam({ prediction, input }: { prediction: PredictionResponse; input: SelectedInput }) {
  const [target, setTarget] = useState(OWN);
  const [strength, setStrength] = useState(55);

  // Kelas lain hanya ditawarkan bila ada yang layak dibandingkan: jawaban model lain atau label asli.
  const classes = [
    ...new Set([...MODELS.map((m) => prediction.models[m].predicted_class), ...(input.className ? [input.className] : [])]),
  ];
  const options = [{ key: OWN, label: "Jawaban model" }, ...classes.map((c) => ({ key: c, label: getClassGloss(c) }))];
  const small = Math.max(prediction.image.width, prediction.image.height) <= 160;

  return (
    <section className={styles.cam} aria-labelledby="grad-cam-judul">
      <h4 id="grad-cam-judul" className="text-[clamp(20px,1.8vw,25px)] font-semibold">
        Bagian citra yang mendukung jawaban
      </h4>
      <p className="mt-2 max-w-[62ch] text-[15px] leading-[1.5] text-slate">
        Grad-CAM mewarnai area yang menaikkan skor sebuah kelas. Merah paling mendukung, biru paling sedikit.
      </p>
      {classes.length > 1 ? (
        <div className="mt-4">
          <Segmented label="Jelaskan untuk kelas" options={options} value={target} onChange={setTarget} />
        </div>
      ) : null}

      <div className={styles.camGrid}>
        {MODELS.map((model) => {
          const name = target === OWN ? prediction.models[model].predicted_class : target;
          const map = prediction.models[model].cam[name] ?? [];
          const peak = peakPosition(map);
          const gloss = getClassGloss(name).toLowerCase();
          return (
            <figure key={model} className="min-w-0">
              <div className={styles.camFrame}>
                <img src={input.objectUrl} alt="" className={small ? "patch" : ""} />
                <Heatmap
                  map={map}
                  opacity={strength / 100}
                  label={`Grad-CAM ${MODEL_DISPLAY_NAME[model]} untuk ${gloss}. ${peak ? `Dukungan terkuat di ${peak}.` : "Tidak ada area pendukung."}`}
                />
              </div>
              <figcaption className="mt-2 text-[14px] leading-[1.4] text-slate">
                <span className="block text-[15px] font-semibold text-ink">
                  {MODEL_DISPLAY_NAME[model]}, {gloss}
                </span>
                {peak ? `Terkuat di ${peak}` : "Tidak ada area yang mendukung kelas ini"}
              </figcaption>
            </figure>
          );
        })}
      </div>

      <div className={styles.camControls}>
        <label className="flex min-h-[44px] items-center gap-3 text-[15px]">
          Ketebalan warna
          <input
            type="range"
            min={0}
            max={100}
            step={5}
            value={strength}
            onChange={(event) => setStrength(Number(event.target.value))}
            aria-valuetext={`${strength} persen`}
          />
        </label>
        <p className="flex items-center gap-2 text-[14px] text-slate">
          Rendah
          <span className={styles.camScale} style={{ background: CAM_GRADIENT }} aria-hidden="true" />
          Tinggi
        </p>
      </div>
      <p className="mt-2 max-w-[62ch] text-[14px] leading-[1.5] text-slate">
        Peta aslinya 5 × 5 kotak lalu dihaluskan, jadi batasnya kasar. Warna diskalakan terpisah untuk setiap peta,
        sehingga tidak menunjukkan model mana yang lebih yakin.
      </p>
    </section>
  );
}

function Heatmap({ map, opacity, label }: { map: number[]; opacity: number; label: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (ref.current) drawHeatmap(ref.current, map);
  }, [map]);
  return <canvas ref={ref} width={160} height={160} role="img" aria-label={label} style={{ opacity }} />;
}

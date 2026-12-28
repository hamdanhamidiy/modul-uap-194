"use client";

import { useEffect, useRef, useState } from "react";
import type { ModelName, PredictionResponse, SelectedInput } from "@/lib/types";
import { getClassGloss, MODEL_DISPLAY_NAME } from "@/lib/eurosat";
import { clamp01, prefersReducedMotion } from "@/lib/animation";
import { CAM_GRADIENT, drawHeatmap, peakPoint, peakPosition } from "@/lib/grad-cam";
import { Segmented } from "@/components/shared/Segmented";
import styles from "./classifier.module.css";

const MODELS: ModelName[] = ["ResNet18", "MobileNetV2"];
const OWN = "jawaban";
const VIEWS = [
  { key: "lensa", label: "Lensa" },
  { key: "penuh", label: "Peta penuh" },
] as const;
const ARROWS: Record<string, [number, number]> = {
  ArrowLeft: [-0.08, 0],
  ArrowRight: [0.08, 0],
  ArrowUp: [0, -0.08],
  ArrowDown: [0, 0.08],
};

/** Grad-CAM kedua model di atas citra yang sama. */
export function GradCam({ prediction, input }: { prediction: PredictionResponse; input: SelectedInput }) {
  const [target, setTarget] = useState(OWN);
  const [strength, setStrength] = useState(55);
  const [view, setView] = useState<(typeof VIEWS)[number]["key"]>("lensa");
  const lens = useLens(prediction);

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
        Grad-CAM mewarnai area yang menaikkan skor sebuah kelas. Merah paling mendukung, biru paling sedikit. Geser
        lensa untuk membandingkan titik yang sama di kedua model.
      </p>
      <div className="mt-4 flex flex-wrap gap-x-4 gap-y-2">
        <Segmented label="Tampilan Grad-CAM" options={VIEWS} value={view} onChange={setView} />
        {classes.length > 1 ? (
          <Segmented label="Jelaskan untuk kelas" options={options} value={target} onChange={setTarget} />
        ) : null}
      </div>

      <div ref={lens.ref} className={styles.camGrid}>
        {MODELS.map((model) => {
          const name = target === OWN ? prediction.models[model].predicted_class : target;
          const map = prediction.models[model].cam[name] ?? [];
          const peak = peakPosition(map);
          const gloss = getClassGloss(name).toLowerCase();
          return (
            <figure key={model} className="min-w-0">
              <div className={styles.camFrame} data-lens={view === "lensa"} {...(view === "lensa" ? lens.handlers : null)}>
                <img src={input.objectUrl} alt="" className={small ? "patch" : ""} draggable={false} />
                <Heatmap
                  map={map}
                  opacity={strength / 100}
                  label={`Grad-CAM ${MODEL_DISPLAY_NAME[model]} untuk ${gloss}. ${peak ? `Dukungan terkuat di ${peak}.` : "Tidak ada area pendukung."}`}
                />
                {view === "lensa" ? (
                  <button
                    type="button"
                    className={styles.lens}
                    onKeyDown={lens.onKeyDown}
                    aria-label={`Lensa Grad-CAM ${MODEL_DISPLAY_NAME[model]}. Geser dengan tombol panah.`}
                  />
                ) : null}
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

/**
 * Posisi lensa bersama untuk kedua citra. Lensa meluncur ke titik terkuat ResNet-18 saat pertama terlihat,
 * lalu mengikuti kursor atau jari. Nilainya ditulis sebagai variabel CSS, jadi React tidak menggambar ulang.
 */
function useLens(prediction: PredictionResponse) {
  const ref = useRef<HTMLDivElement>(null);
  const motion = useRef({ at: [0.5, -0.4], aim: [0.5, 0.5], raf: 0, last: 0 });

  const run = useRef((now: number) => {
    const m = motion.current;
    const grid = ref.current;
    m.raf = 0;
    if (!grid) return;
    const dt = m.last ? Math.min(0.05, (now - m.last) / 1000) : 1 / 60;
    const ease = prefersReducedMotion() ? 1 : 1 - Math.exp(-dt * 11);
    m.last = now;
    m.at = m.at.map((v, i) => v + (m.aim[i]! - v) * ease);
    grid.style.setProperty("--lx", m.at[0]!.toFixed(4));
    grid.style.setProperty("--ly", m.at[1]!.toFixed(4));
    if (Math.max(...m.at.map((v, i) => Math.abs(m.aim[i]! - v))) > 0.001) m.raf = requestAnimationFrame(run.current);
    else m.last = 0;
  });

  const go = (x: number, y: number) => {
    const m = motion.current;
    m.aim = [clamp01(x), clamp01(y)];
    if (!m.raf) m.raf = requestAnimationFrame(run.current);
  };

  useEffect(() => {
    const grid = ref.current;
    const m = motion.current;
    if (!grid) return;
    grid.style.setProperty("--lx", String(m.at[0]));
    grid.style.setProperty("--ly", String(m.at[1]));
    const { predicted_class: name, cam } = prediction.models.ResNet18;
    const [x, y] = peakPoint(cam[name] ?? []) ?? [0.5, 0.5];
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        observer.disconnect();
        m.aim = [x, y];
        if (!m.raf) m.raf = requestAnimationFrame(run.current);
      },
      { threshold: 0.35 },
    );
    observer.observe(grid);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(m.raf);
      m.raf = 0;
    };
  }, [prediction]);

  const follow = (event: React.PointerEvent<HTMLElement>) => {
    const r = event.currentTarget.getBoundingClientRect();
    go((event.clientX - r.left) / r.width, (event.clientY - r.top) / r.height);
  };

  return {
    ref,
    handlers: {
      onPointerDown: (event: React.PointerEvent<HTMLElement>) => {
        event.currentTarget.setPointerCapture(event.pointerId);
        follow(event);
      },
      onPointerMove: (event: React.PointerEvent<HTMLElement>) => {
        if (event.pointerType === "mouse" || event.buttons > 0) follow(event);
      },
    },
    onKeyDown: (event: React.KeyboardEvent) => {
      const by = ARROWS[event.key];
      if (!by) return;
      event.preventDefault();
      go(motion.current.aim[0]! + by[0], motion.current.aim[1]! + by[1]);
    },
  };
}

function Heatmap({ map, opacity, label }: { map: number[]; opacity: number; label: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (ref.current) drawHeatmap(ref.current, map);
  }, [map]);
  return <canvas ref={ref} width={160} height={160} role="img" aria-label={label} style={{ opacity }} />;
}

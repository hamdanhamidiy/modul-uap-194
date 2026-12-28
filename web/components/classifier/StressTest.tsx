"use client";

import { useEffect, useRef, useState } from "react";
import { RotateCw } from "lucide-react";
import type { ModelName, PredictionResponse, SelectedInput } from "@/lib/types";
import { postPredict } from "@/lib/api";
import { classColor, formatProbability, getClassGloss, MODEL_DISPLAY_NAME } from "@/lib/eurosat";
import { CALM, drawStress, stressSide, type Stress } from "@/lib/stress";
import styles from "./stress.module.css";

const MODELS: ModelName[] = ["ResNet18", "MobileNetV2"];
const WAIT_MS = 220;

interface Assets {
  image: HTMLImageElement;
  cloud: ImageData | null;
}

const loadImage = (src: string) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = reject;
    image.src = src;
  });

async function loadCloud(): Promise<ImageData | null> {
  const image = await loadImage("/orbit/awan.webp");
  const canvas = document.createElement("canvas");
  canvas.width = image.naturalWidth;
  canvas.height = image.naturalHeight;
  const ctx = canvas.getContext("2d");
  ctx?.drawImage(image, 0, 0);
  return ctx?.getImageData(0, 0, canvas.width, canvas.height) ?? null;
}

/** Ganggu citra yang sama lalu tanyakan lagi ke kedua model: jawaban mana yang bertahan? */
export function StressTest({ prediction, input }: { prediction: PredictionResponse; input: SelectedInput }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const assetsRef = useRef<Assets | null>(null);
  const [ready, setReady] = useState(false);
  const [stress, setStress] = useState<Stress>(CALM);
  const [result, setResult] = useState<PredictionResponse | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const calm = stress.cloud === 0 && stress.coarse === 1 && stress.light === 0 && stress.turn === 0;

  useEffect(() => {
    let alive = true;
    Promise.all([loadImage(input.objectUrl), loadCloud().catch(() => null)])
      .then(([image, cloud]) => {
        if (!alive) return;
        assetsRef.current = { image, cloud };
        setReady(true);
      })
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, [input.objectUrl]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const assets = assetsRef.current;
    if (!canvas || !assets || !ready) return;
    const { image, cloud } = assets;
    drawStress(canvas, image, cloud, stressSide(image.naturalWidth, image.naturalHeight), stress);
    if (calm) {
      setResult(null);
      setBusy(false);
      return;
    }

    // Tunggu gesernya berhenti sebentar; hasil dari posisi lama dibatalkan.
    const controller = new AbortController();
    setBusy(true);
    const timer = window.setTimeout(async () => {
      try {
        const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
        if (!blob) throw new Error("Citra uji tidak dapat dibuat.");
        const next = await postPredict(new File([blob], "uji.png", { type: "image/png" }), controller.signal);
        if (controller.signal.aborted) return;
        setResult(next);
        setFailed(false);
        setBusy(false);
      } catch {
        if (controller.signal.aborted) return;
        setFailed(true);
        setBusy(false);
      }
    }, WAIT_MS);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [stress, ready, calm]);

  const set = (part: Partial<Stress>) => setStress((now) => ({ ...now, ...part }));
  const shown = result ?? prediction;
  const step = Math.log2(stress.coarse);

  return (
    <section className={styles.stress} aria-labelledby="ketahanan-judul">
      <h4 id="ketahanan-judul" className="text-[clamp(20px,1.8vw,25px)] font-semibold">
        Seberapa tahan jawabannya?
      </h4>
      <p className="mt-2 max-w-[62ch] text-[15px] leading-[1.5] text-slate">
        Tambahkan awan, kaburkan, gelapkan, atau putar citranya. Kedua model langsung menebak ulang di perangkat Anda.
      </p>

      <div className={styles.grid}>
        <div className={styles.stage}>
          <canvas ref={canvasRef} className="patch" role="img" aria-label="Citra yang sudah diberi gangguan" />
        </div>

        <div className={styles.controls}>
          <Range label="Awan" text={`${stress.cloud}%`} min={0} max={100} step={5} value={stress.cloud} onChange={(cloud) => set({ cloud })} />
          <Range
            label="Resolusi"
            text={stress.coarse === 1 ? "asli" : `${stress.coarse}× lebih kasar`}
            min={0}
            max={3}
            step={1}
            value={step}
            onChange={(v) => set({ coarse: 2 ** v })}
          />
          <Range
            label="Cahaya"
            text={stress.light === 0 ? "asli" : `${stress.light > 0 ? "+" : "−"}${Math.abs(stress.light)}%`}
            min={-60}
            max={60}
            step={5}
            value={stress.light}
            onChange={(light) => set({ light })}
          />
          <div className="flex flex-wrap items-center gap-x-6 gap-y-1">
            <button type="button" className="link" onClick={() => set({ turn: (stress.turn + 1) % 4 })}>
              <RotateCw className="h-[18px] w-[18px]" aria-hidden="true" />
              Putar 90°
            </button>
            <button type="button" className="link" disabled={calm} onClick={() => setStress(CALM)}>
              Kembalikan
            </button>
          </div>
        </div>
      </div>

      <dl className={styles.answers} data-busy={busy} aria-live="polite">
        {MODELS.map((model) => {
          const before = prediction.models[model].predicted_class;
          const { predicted_class: after, confidence, probabilities } = shown.models[model];
          const kept = before === after;
          return (
            <div key={model}>
              <dt>{MODEL_DISPLAY_NAME[model]}</dt>
              <dd>
                <span className={styles.verdict}>
                  {result === null
                    ? getClassGloss(before)
                    : kept
                      ? `Bertahan: ${getClassGloss(after).toLowerCase()}`
                      : `Berubah: ${getClassGloss(after).toLowerCase()}`}
                </span>
                <span className="px text-[21px]">{formatProbability(confidence)}</span>
              </dd>
              {/* Bilah selalu menunjukkan dukungan untuk jawaban semula. */}
              <span className={styles.bar} aria-hidden="true">
                <span
                  style={{ "--v": probabilities[before] ?? 0, background: classColor(before) } as React.CSSProperties}
                />
              </span>
              <span className={styles.note}>
                Dukungan untuk {getClassGloss(before).toLowerCase()}: {formatProbability(probabilities[before] ?? 0)}
              </span>
            </div>
          );
        })}
      </dl>
      {failed ? (
        <p role="alert" className="mt-3 text-[15px]">
          Citra ini tidak dapat diuji ulang. Ubah pengaturannya untuk mencoba lagi.
        </p>
      ) : null}
    </section>
  );
}

function Range({
  label,
  text,
  onChange,
  ...input
}: {
  label: string;
  text: string;
  min: number;
  max: number;
  step: number;
  value: number;
  onChange: (value: number) => void;
}) {
  return (
    <label className={styles.range}>
      <span>
        {label} <span className="text-slate">{text}</span>
      </span>
      <input type="range" {...input} aria-valuetext={text} onChange={(event) => onChange(Number(event.target.value))} />
    </label>
  );
}

"use client";

import { useState } from "react";
import { Check, ChevronDown, Download, X } from "lucide-react";
import type { DownloadProgress } from "@/hooks/useClassification";
import type { DemoStatus, ModelName, PredictionResponse, SelectedInput } from "@/lib/types";
import {
  classColor,
  classTile,
  formatInteger,
  formatProbability,
  getClassGloss,
  getTopEntries,
  MODEL_DISPLAY_NAME,
} from "@/lib/eurosat";
import { AllClasses } from "./AllClasses";
import { GradCam } from "./GradCam";
import { StressTest } from "./StressTest";
import styles from "./classifier.module.css";

const MODELS: ModelName[] = ["ResNet18", "MobileNetV2"];

const ABOUT: Record<ModelName, string> = {
  ResNet18: "18 lapis dengan jalan pintas residual. Bobotnya sekitar 45 MB.",
  MobileNetV2: "Dirancang ringan untuk perangkat seluler. Bobotnya sekitar 9 MB.",
};

const megabytes = new Intl.NumberFormat("id-ID", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const mb = (bytes: number) => megabytes.format(bytes / 1_000_000);

interface ResultsProps {
  status: DemoStatus;
  input: SelectedInput | null;
  prediction: PredictionResponse | null;
  resultVersion: number;
  download: DownloadProgress;
  onDownloadJson: () => void;
}

export function Results({ status, input, prediction, resultVersion, download, onDownloadJson }: ResultsProps) {
  const [showAll, setShowAll] = useState(false);
  const busy = status === "loading";
  // Selama analisis ulang, hasil lama tetap terbaca sampai hasil baru siap.
  const result = prediction && (status === "success" || busy) ? prediction : null;

  return (
    <div className={styles.results} data-busy={busy} data-tone="light">
      <Headline status={status} input={input} result={result} download={download} />

      <div className={styles.models}>
        {MODELS.map((model, i) => (
          <article key={model} className={styles.model} aria-label={MODEL_DISPLAY_NAME[model]}>
            <h4 className="text-[17px] font-semibold">{MODEL_DISPLAY_NAME[model]}</h4>
            {result ? (
              <Answer
                key={`${resultVersion}-${model}`}
                model={model}
                result={result}
                actual={input?.className}
                delay={i * 0.1}
              />
            ) : (
              <Waiting model={model} busy={busy} step={download[model]} />
            )}
          </article>
        ))}
      </div>

      {result && input ? <GradCam key={resultVersion} prediction={result} input={input} /> : null}
      {result && input ? <StressTest key={`uji-${resultVersion}`} prediction={result} input={input} /> : null}

      {result ? (
        <div className="mt-auto pt-7">
          <div className="flex flex-wrap items-center gap-x-6 gap-y-1">
            <button
              type="button"
              className="link"
              aria-expanded={showAll}
              aria-controls="semua-kelas"
              onClick={() => setShowAll((v) => !v)}
            >
              {showAll ? "Tutup semua kelas" : "Lihat semua kelas"}
              <ChevronDown
                className={`h-5 w-5 transition-transform duration-300 ease-glide ${showAll ? "rotate-180" : ""}`}
                aria-hidden="true"
              />
            </button>
            <button type="button" className="link" onClick={onDownloadJson}>
              Unduh hasil JSON
              <Download className="h-[18px] w-[18px]" aria-hidden="true" />
            </button>
          </div>
          {showAll ? <AllClasses prediction={result} /> : null}
          <p className="mt-3 max-w-[62ch] text-[15px] leading-[1.5] text-slate">
            Persentase adalah keluaran softmax, bukan jaminan benar. Foto yang bukan citra satelit tetap akan dipaksa
            masuk ke salah satu dari sepuluh kelas.
          </p>
        </div>
      ) : null}
    </div>
  );
}

function Headline({
  status,
  input,
  result,
  download,
}: {
  status: DemoStatus;
  input: SelectedInput | null;
  result: PredictionResponse | null;
  download: DownloadProgress;
}) {
  let title = "Pilih petak untuk mulai";
  let text = "Kedua model akan menebak kelas dari citra yang sama, lalu jawabannya tampil berdampingan di sini.";

  if (result) {
    const rn = getClassGloss(result.models.ResNet18.predicted_class);
    const mn = getClassGloss(result.models.MobileNetV2.predicted_class);
    title = result.agreement ? `Kedua model sepakat: ${rn.toLowerCase()}` : "Kedua model berbeda pendapat";
    text = result.agreement
      ? `Dihitung di perangkat Anda dalam ${formatInteger(result.inference_ms)} milidetik.`
      : `ResNet-18 menjawab ${rn.toLowerCase()}, MobileNetV2 menjawab ${mn.toLowerCase()}. Persentase yang lebih tinggi belum tentu yang benar.`;
  } else if (status === "loading") {
    const steps = Object.values(download);
    const pending = steps.length < 2 || steps.some((s) => s.loaded < s.total);
    title = pending ? "Menyiapkan model" : "Membaca citra";
    text = pending
      ? "Bobot model diunduh sekali, sekitar 54 MB. Analisis berikutnya langsung berjalan."
      : "Kedua model sedang membaca citra yang sama.";
  } else if (input) {
    title = "Citra siap diuji";
    text = "Analisis pertama mengunduh bobot kedua model, sekitar 54 MB. Setelah itu setiap sampel langsung dianalisis.";
  }

  return (
    <header key={title} className="reveal">
      <h3 className="text-[clamp(24px,2.3vw,32px)]">{title}</h3>
      <p className="mt-2 max-w-[54ch] text-[16px] leading-[1.5] text-slate">{text}</p>
    </header>
  );
}

function Waiting({
  model,
  busy,
  step,
}: {
  model: ModelName;
  busy: boolean;
  step: DownloadProgress[ModelName];
}) {
  const share = step ? step.loaded / step.total : 0;
  return (
    <>
      {/* Tempat blok jawaban akan mendarat; garisnya mengikuti tapak blok pada gambar. */}
      <svg viewBox="0 0 480 374" className={styles.slot} data-busy={busy} aria-hidden="true">
        <path d="M22 169 L280 58 Q292 53 302 62 L458 192 Q468 201 455 207 L203 312 Q191 317 181 308 L22 180 Q14 173 22 169 Z" />
      </svg>
      {busy ? (
        <div className="mt-2">
          <div
            className={styles.cells}
            role="progressbar"
            aria-label={`Unduhan ${MODEL_DISPLAY_NAME[model]}`}
            aria-valuenow={Math.round(share * 100)}
          >
            {Array.from({ length: 32 }, (_, i) => (
              <span key={i} data-on={i < Math.floor(share * 32)} />
            ))}
          </div>
          <p className="px mt-3 text-[22px]">
            {step === undefined ? "Menghubungi…" : share < 1 ? `${mb(step.loaded)} / ${mb(step.total)} MB` : "Siap"}
          </p>
        </div>
      ) : (
        <p className="mt-2 text-[15px] leading-[1.5] text-slate">{ABOUT[model]}</p>
      )}
    </>
  );
}

function Answer({
  model,
  result,
  actual,
  delay,
}: {
  model: ModelName;
  result: PredictionResponse;
  actual?: string;
  delay: number;
}) {
  const { predicted_class: name, probabilities } = result.models[model];
  const top = getTopEntries(probabilities, 3);
  const correct = actual === undefined ? null : actual === name;

  return (
    <>
      <img
        src={classTile(name)}
        srcSet={`${classTile(name)} 480w, ${classTile(name, 960)} 960w`}
        sizes="300px"
        alt=""
        width={480}
        height={374}
        className={`drop-in ${styles.answerTile}`}
        style={{ "--delay": `${delay}s` } as React.CSSProperties}
      />
      <p className={`px ${styles.answerName}`}>{name}</p>
      <p className="mt-1 text-[17px] font-semibold">{getClassGloss(name)}</p>
      {correct !== null ? (
        <p className="mt-1 flex items-center gap-1.5 text-[15px] text-slate">
          {correct ? (
            <>
              <Check className="h-[18px] w-[18px]" strokeWidth={3} aria-hidden="true" /> Sesuai label asli
            </>
          ) : (
            <>
              <X className="h-[18px] w-[18px]" strokeWidth={3} aria-hidden="true" /> Label aslinya{" "}
              {getClassGloss(actual!).toLowerCase()}
            </>
          )}
        </p>
      ) : null}

      <ol className="mt-5 space-y-3" aria-label="Tiga kelas teratas">
        {top.map((entry, i) => (
          <li key={entry.className}>
            <div className="flex flex-wrap items-baseline justify-between gap-x-2 text-[14px] sm:text-[15px]">
              <span className="leading-[1.25]">{getClassGloss(entry.className)}</span>
              <span className="px text-[19px] sm:text-[21px]">{formatProbability(entry.probability)}</span>
            </div>
            <div className={styles.track} aria-hidden="true">
              <span
                className={styles.fill}
                style={
                  {
                    "--v": Math.max(entry.probability, 0.004),
                    "--c": classColor(entry.className),
                    "--delay": `${delay + 0.18 + i * 0.07}s`,
                  } as React.CSSProperties
                }
              />
            </div>
          </li>
        ))}
      </ol>
    </>
  );
}

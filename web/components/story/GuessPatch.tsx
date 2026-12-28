"use client";

import { useState } from "react";
import { Check, X } from "lucide-react";
import type { ModelName, SampleItem } from "@/lib/types";
import { classTile, formatProbability, getClassGloss, MODEL_DISPLAY_NAME } from "@/lib/eurosat";
import { Duel } from "./Duel";
import { Roll } from "@/components/shared/Roll";
import styles from "./guess.module.css";

const MODELS: ModelName[] = ["ResNet18", "MobileNetV2"];

interface GuessPatchProps {
  samples: SampleItem[];
  onTry: (sample: SampleItem) => void;
}

/** Kalimat dari jawaban model yang tersimpan, bukan teks tetap, supaya ikut berubah bila hasil uji diperbarui. */
function describeMistakes(pair: SampleItem[]): string {
  const lower = (name?: string) => getClassGloss(name ?? "").toLowerCase();
  const mistakes = pair.flatMap((sample) =>
    MODELS.filter((m) => sample.reference && sample.reference[m].predicted_class !== sample.class_name).map(
      (m) => `${MODEL_DISPLAY_NAME[m]} mengira ${lower(sample.class_name)} ini ${lower(sample.reference![m].predicted_class)}`,
    ),
  );
  if (mistakes.length === 0) return "Kedua model menjawab keduanya dengan benar.";
  return `Model pun terkecoh: ${mistakes.join(", sedangkan ")}.`;
}

export function GuessPatch({ samples, onTry }: GuessPatchProps) {
  const [picked, setPicked] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);
  const pair = samples.filter((s) => s.group === "sulit").reverse();
  if (pair.length < 2) return null;

  const choice = pair.find((s) => s.id === picked);
  const answered = choice !== undefined;
  const right = choice?.class_name === "River";
  const river = pair.find((s) => s.class_name === "River")!;

  if (playing) return <Duel samples={samples} onClose={() => setPlaying(false)} />;

  return (
    <section id="tebak" aria-labelledby="tebak-judul" className="bg-ink text-paper" data-tone="dark" data-stop="Tebak petak">
      <div className="shell grid gap-x-16 gap-y-10 py-20 md:py-28 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-center">
        <div>
          <h2 id="tebak-judul" className="title">
            {answered ? (right ? "Benar, itu sungainya." : "Bukan, itu jalan raya.") : "Satu dari dua petak ini sungai."}
          </h2>
          <p aria-live="polite" className="mt-5 max-w-[34em] text-[18px] leading-[1.55] text-fog">
            {answered
              ? describeMistakes(pair)
              : "Keduanya citra asli dari data uji EuroSAT. Pilih petak yang menurut Anda sungai."}
          </p>
          {answered ? (
            <div className="reveal mt-8 flex flex-wrap items-center gap-x-6 gap-y-3">
              <button type="button" className="btn btn-light" onClick={() => setPlaying(true)}>
                <Roll>Adu tebak 8 petak</Roll>
              </button>
              <button type="button" className="link" onClick={() => onTry(river)}>
                Uji petak ini sendiri
              </button>
            </div>
          ) : null}
        </div>

        <div className={styles.pair} data-answered={answered}>
          {pair.map((sample, i) => (
            <div key={sample.id} className={styles.item}>
              <button
                type="button"
                className={styles.patch}
                data-picked={picked === sample.id}
                disabled={answered}
                onClick={() => setPicked(sample.id)}
                aria-label={answered ? undefined : `Pilih petak ${i === 0 ? "kiri" : "kanan"} sebagai sungai`}
              >
                <img
                  src={sample.url}
                  className="patch"
                  width={64}
                  height={64}
                  alt={
                    answered
                      ? `Citra satelit asli, ${getClassGloss(sample.class_name ?? "").toLowerCase()}`
                      : `Citra satelit dengan satu pita memanjang di tengah lahan hijau, petak ${i === 0 ? "kiri" : "kanan"}`
                  }
                />
              </button>
              {answered && sample.class_name ? (
                <>
                  <img
                    src={classTile(sample.class_name)}
                    alt=""
                    width={480}
                    height={374}
                    className={`drop-in ${styles.tile}`}
                    style={{ "--delay": `${i * 0.12}s` } as React.CSSProperties}
                  />
                  <dl className={`reveal ${styles.answers}`}>
                    <div>
                      <dt>Label asli</dt>
                      <dd>{sample.label}</dd>
                    </div>
                    {sample.reference
                      ? MODELS.map((m) => {
                          const answer = sample.reference![m];
                          const ok = answer.predicted_class === sample.class_name;
                          return (
                            <div key={m}>
                              <dt>{MODEL_DISPLAY_NAME[m]}</dt>
                              <dd className="px">
                                {answer.predicted_class} {formatProbability(answer.confidence)}
                                {ok ? (
                                  <Check className={styles.mark} aria-label="benar" />
                                ) : (
                                  <X className={styles.mark} aria-label="salah" />
                                )}
                              </dd>
                            </div>
                          );
                        })
                      : null}
                  </dl>
                </>
              ) : null}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

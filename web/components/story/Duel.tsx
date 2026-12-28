"use client";

import { useEffect, useRef, useState } from "react";
import { Check, X } from "lucide-react";
import type { SampleItem } from "@/lib/types";
import { getClassGloss, LAND_CLASSES, MODEL_DISPLAY_NAME } from "@/lib/eurosat";
import { Roll } from "@/components/shared/Roll";
import styles from "./duel.module.css";

const ROUNDS = 8;

interface Round {
  sample: SampleItem;
  options: string[];
}

function shuffle<T>(items: T[]): T[] {
  const list = [...items];
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [list[i], list[j]] = [list[j]!, list[i]!];
  }
  return list;
}

/** Dua petak yang mengecoh salah satu model selalu ikut, sisanya diambil acak dari contoh tiap kelas. */
function deal(samples: SampleItem[]): Round[] {
  const usable = samples.filter((s) => s.class_name && s.reference);
  const hard = usable.filter((s) => s.group === "sulit");
  const rest = shuffle(usable.filter((s) => s.group !== "sulit")).slice(0, ROUNDS - hard.length);
  return shuffle([...hard, ...rest]).map((sample) => {
    const others = shuffle(LAND_CLASSES.map((c) => c.id).filter((id) => id !== sample.class_name)).slice(0, 3);
    return { sample, options: shuffle([sample.class_name!, ...others]) };
  });
}

/** Adu tebak: pengunjung melawan jawaban kedua model yang tersimpan dari pengujian. */
export function Duel({ samples, onClose }: { samples: SampleItem[]; onClose: () => void }) {
  const [rounds, setRounds] = useState<Round[]>([]);
  const [answers, setAnswers] = useState<string[]>([]);
  const [turn, setTurn] = useState(0);
  const titleRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    setRounds(deal(samples));
    titleRef.current?.focus({ preventScroll: true });
    // Kocokan awal cukup sekali; sampel tidak berubah selama permainan.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const restart = () => {
    setRounds(deal(samples));
    setAnswers([]);
    setTurn(0);
  };

  const done = rounds.length > 0 && turn >= rounds.length;
  const round = rounds[Math.min(turn, rounds.length - 1)];
  const answer = answers[turn];
  const truth = round?.sample.class_name;

  const players = [
    { name: "Anda", marks: answers.map((a, i) => a === rounds[i]?.sample.class_name) },
    ...(["ResNet18", "MobileNetV2"] as const).map((model) => ({
      name: MODEL_DISPLAY_NAME[model],
      marks: answers.map((_, i) => {
        const sample = rounds[i]!.sample;
        return sample.reference![model].predicted_class === sample.class_name;
      }),
    })),
  ];
  const score = players.map((p) => p.marks.filter(Boolean).length);
  const best = Math.max(score[1]!, score[2]!);

  let title = "Kelas apa ini?";
  if (done) title = score[0]! > best ? "Anda mengalahkan kedua model." : score[0] === best ? "Seri dengan model terbaik." : "Kali ini model lebih jeli.";
  else if (answer) title = answer === truth ? "Benar." : `Bukan. Ini ${getClassGloss(truth!).toLowerCase()}.`;

  return (
    <section id="tebak" aria-labelledby="adu-judul" className="bg-ink text-paper" data-tone="dark" data-stop="Adu tebak">
      <div className={`shell ${styles.board}`}>
        <div className={styles.view}>
          {round ? (
            <img
              key={done ? "selesai" : turn}
              src={round.sample.url}
              width={64}
              height={64}
              className={`patch ${styles.patch}`}
              alt={answer ? `Citra satelit, ${getClassGloss(truth!).toLowerCase()}` : `Petak ${turn + 1} dari ${ROUNDS}`}
            />
          ) : null}
        </div>

        <div className={styles.side}>
          <h2 id="adu-judul" ref={titleRef} tabIndex={-1} className={styles.title} aria-live="polite">
            {title}
          </h2>

          {done ? (
            <>
              <p className={styles.text}>
                Benar {score[0]} dari {rounds.length} petak. ResNet-18 benar {score[1]}, MobileNetV2 benar {score[2]}.
              </p>
              <div className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-3">
                <button type="button" className="btn btn-light" onClick={restart}>
                  <Roll>Main lagi</Roll>
                </button>
                <button type="button" className="link" onClick={onClose}>
                  Selesai
                </button>
              </div>
            </>
          ) : (
            <>
              <div className={styles.options}>
                {round?.options.map((id) => (
                  <button
                    key={`${turn}-${id}`}
                    type="button"
                    className={styles.option}
                    disabled={answer !== undefined}
                    data-state={answer === undefined ? "open" : id === truth ? "right" : id === answer ? "wrong" : "rest"}
                    onClick={() => setAnswers((list) => [...list, id])}
                  >
                    {getClassGloss(id)}
                    {answer !== undefined && id === truth ? <Check aria-label="jawaban benar" /> : null}
                    {answer === id && id !== truth ? <X aria-label="jawaban Anda" /> : null}
                  </button>
                ))}
              </div>
              <div className={styles.next}>
                {answer !== undefined ? (
                  <button type="button" className="btn btn-light reveal" onClick={() => setTurn((t) => t + 1)}>
                    <Roll>{turn + 1 < rounds.length ? "Petak berikutnya" : "Lihat hasil"}</Roll>
                  </button>
                ) : (
                  <button type="button" className="link" onClick={onClose}>
                    Keluar
                  </button>
                )}
              </div>
            </>
          )}

          <dl className={styles.scores}>
            {players.map((player, p) => (
              <div key={player.name}>
                <dt>{player.name}</dt>
                <dd>
                  <span className={styles.cells} aria-hidden="true">
                    {Array.from({ length: ROUNDS }, (_, i) => (
                      <span key={i} data-mark={player.marks[i] === undefined ? "none" : player.marks[i] ? "right" : "wrong"} />
                    ))}
                  </span>
                  <span className={`px ${styles.points}`}>{score[p]}</span>
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </section>
  );
}

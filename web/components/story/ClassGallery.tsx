"use client";

import type { SampleItem } from "@/lib/types";
import { classTile, LAND_CLASSES } from "@/lib/eurosat";
import styles from "./gallery.module.css";

interface ClassGalleryProps {
  samples: SampleItem[];
  onSelect: (sample: SampleItem) => void;
}

export function ClassGallery({ samples, onSelect }: ClassGalleryProps) {
  return (
    <section id="kelas" aria-labelledby="kelas-judul" className="bg-paper">
      <div className="shell py-20 md:py-28">
        <div className="max-w-[56rem]">
          <h2 id="kelas-judul" className="title">
            Model hanya mengenal sepuluh jawaban
          </h2>
          <p className="mt-5 max-w-[38em] text-[18px] leading-[1.55] text-slate">
            Setiap blok menggambarkan satu kelas dari dekat. Petak kecil di sudutnya adalah citra satelit asli dari
            kelas yang sama. Pilih satu untuk mengujinya.
          </p>
        </div>

        <ul className={styles.grid}>
          {LAND_CLASSES.map((item) => {
            const sample = samples.find((s) => s.class_name === item.id && s.group !== "sulit");
            return (
              <li key={item.id}>
                <button
                  type="button"
                  className={styles.cell}
                  disabled={!sample}
                  onClick={() => sample && onSelect(sample)}
                >
                  <span className={styles.view}>
                    <img
                      src={classTile(item.id)}
                      srcSet={`${classTile(item.id)} 480w, ${classTile(item.id, 960)} 960w`}
                      sizes="(min-width: 1360px) 236px, (min-width: 900px) 18vw, (min-width: 600px) 30vw, 44vw"
                      alt=""
                      width={480}
                      height={374}
                      loading="lazy"
                      className={styles.tile}
                    />
                    {sample ? (
                      <img src={sample.url} alt="" width={64} height={64} loading="lazy" className={`patch ${styles.patch}`} />
                    ) : null}
                  </span>
                  <span className={styles.name}>
                    <span className="sr-only">Uji sampel </span>
                    {item.label}
                  </span>
                  <span className={styles.cue}>{item.cue}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

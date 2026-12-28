"use client";

import { useEffect, useRef } from "react";
import type { SampleItem } from "@/lib/types";
import { LAND_CLASSES } from "@/lib/eurosat";
import { clamp01, prefersReducedMotion, progress, scrollToTarget } from "@/lib/animation";
import { drawTiles } from "@/lib/tiles";
import styles from "./gallery.module.css";

// Harus sama dengan syarat adegan melekat di gallery.module.css.
const PINNED = "(min-width: 1000px) and (min-height: 600px) and (prefers-reduced-motion: no-preference)";
const PAN_END = 0.66;
// Bagian berikutnya masuk di 0,8: (370 - 100 - 55) / (370 - 100). Saat itu bagian bawah layar sudah tertutup petak.
const WIPE_END = 0.83;

interface ClassGalleryProps {
  samples: SampleItem[];
  onSelect: (sample: SampleItem) => void;
}

/**
 * Jalur terbang di atas sepuluh kelas. Kamera menjauh dari foto udara, garis pindai menurunkannya menjadi
 * piksel 10 meter, lalu petak EuroSAT asli dari kelas yang sama menggantikannya.
 */
export function ClassGallery({ samples, onSelect }: ClassGalleryProps) {
  const sectionRef = useRef<HTMLElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const wipeRef = useRef<HTMLCanvasElement>(null);
  const seamRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const section = sectionRef.current;
    const track = trackRef.current;
    const list = listRef.current;
    const wipe = wipeRef.current;
    const seam = seamRef.current;
    if (!section || !track || !list || !wipe || !seam || prefersReducedMotion()) return;
    const pinned = window.matchMedia(PINNED);
    let raf = 0;
    let width = 0;
    let height = 0;
    let travel = 0;
    let centers: number[] = [];
    let drawn = -1;

    const measure = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      travel = Math.max(0, track.offsetWidth - document.documentElement.clientWidth);
      centers = cards().map((card) => card.offsetLeft + card.offsetWidth / 2);
      if (!pinned.matches) track.style.transform = "";
      drawn = -1;
      wake();
    };
    const cards = () => [...list.children] as HTMLElement[];

    const paint = (canvas: HTMLCanvasElement, share: number) => {
      if (share === drawn) return;
      drawn = share;
      const { clientWidth: w, clientHeight: h } = canvas;
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      const ctx = canvas.getContext("2d");
      if (ctx) drawTiles(ctx, w, h, share, "#d3e1ea");
    };

    const update = () => {
      raf = 0;
      const rect = section.getBoundingClientRect();
      if (rect.bottom < -height || rect.top > height * 1.5) return;
      let shift: number;
      if (pinned.matches) {
        const q = clamp01(-rect.top / Math.max(1, rect.height - height));
        shift = travel * progress(q, 0, PAN_END);
        track.style.transform = `translate3d(${-shift}px, 0, 0)`;
        paint(wipe, progress(q, PAN_END + 0.01, WIPE_END));
      } else {
        shift = list.scrollLeft;
        paint(seam, progress(seam.getBoundingClientRect().top, height, height * 0.2));
      }
      // Kartu mulai dipindai di tepi kanan layar dan selesai sebelum mencapai tengah.
      cards().forEach((card, i) => {
        const at = (centers[i]! - shift) / width;
        card.style.setProperty("--scan", (1 - progress(at, 0.5, 0.86)).toFixed(4));
      });
    };
    const wake = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };

    const resizer = new ResizeObserver(measure);
    resizer.observe(track);
    resizer.observe(document.documentElement);
    window.addEventListener("scroll", wake, { passive: true });
    list.addEventListener("scroll", wake, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      resizer.disconnect();
      window.removeEventListener("scroll", wake);
      list.removeEventListener("scroll", wake);
    };
  }, []);

  /** Tab ke kartu di luar layar menggulir halaman sampai kartunya terlihat. */
  const reveal = (event: React.FocusEvent<HTMLButtonElement>) => {
    const section = sectionRef.current;
    const track = trackRef.current;
    const button = event.currentTarget;
    if (!section || !track || !window.matchMedia(PINNED).matches || !button.matches(":focus-visible")) return;
    const card = button.parentElement!;
    const view = document.documentElement.clientWidth;
    const share = clamp01((card.offsetLeft + card.offsetWidth / 2 - view * 0.48) / Math.max(1, track.offsetWidth - view));
    const range = section.offsetHeight - window.innerHeight;
    scrollToTarget(section.offsetTop + range * share * PAN_END);
  };

  return (
    <section id="kelas" ref={sectionRef} aria-labelledby="kelas-judul" className={styles.section} data-stop="Sepuluh kelas">
      <div className={styles.stage}>
        <div ref={trackRef} className={styles.track}>
          <div className={styles.intro}>
            <h2 id="kelas-judul" className="title">
              Model hanya mengenal sepuluh jawaban
            </h2>
            <p className="mt-5 max-w-[34em] text-[18px] leading-[1.55] text-slate">
              Setiap foto udara mencakup 640 × 640 meter, sama luasnya dengan satu petak EuroSAT. Garis pindai
              menurunkannya menjadi piksel 10 meter, lalu menampilkan petak EuroSAT dari kelas yang sama. Foto dan petaknya berasal dari tempat yang
              berbeda.
            </p>
          </div>

          <ul ref={listRef} className={styles.list}>
            {LAND_CLASSES.map((item) => {
              const sample = samples.find((s) => s.class_name === item.id && s.group !== "sulit");
              return (
                <li key={item.id} className={styles.card}>
                  <button
                    type="button"
                    className={styles.cell}
                    disabled={!sample}
                    onFocus={reveal}
                    onClick={() => sample && onSelect(sample)}
                  >
                    <span className={styles.view}>
                      <img
                        src={`/foto/${item.id}-480.webp`}
                        srcSet={`/foto/${item.id}-480.webp 480w, /foto/${item.id}-960.webp 960w`}
                        sizes="(min-width: 1000px) 58vh, 80vw"
                        alt=""
                        width={960}
                        height={960}
                        loading="lazy"
                        decoding="async"
                        className={styles.photo}
                      />
                      <span className={styles.coarse}>
                        <img src={`/foto/${item.id}-64.webp`} alt="" width={64} height={64} loading="lazy" className="patch" />
                      </span>
                      {sample ? (
                        <span className={styles.seen}>
                          <img src={sample.url} alt="" width={64} height={64} loading="lazy" className="patch" />
                        </span>
                      ) : null}
                      <span className={styles.beam} />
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
        <canvas ref={wipeRef} className={styles.wipe} aria-hidden="true" />
      </div>
      <canvas ref={seamRef} className={styles.seam} aria-hidden="true" />
    </section>
  );
}

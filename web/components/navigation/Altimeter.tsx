"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowDown, ArrowUp } from "lucide-react";
import { altitudeKm, diveAt, formatAltitude, openingProgress } from "@/lib/altitude";
import { clamp01, scrollToTarget } from "@/lib/animation";
import styles from "./altimeter.module.css";

const HOLD_MS = 550;
const IDLE_MS = 1600;

interface Stop {
  element: HTMLElement;
  label: string;
}

const readStops = (): Stop[] =>
  [...document.querySelectorAll<HTMLElement>("[data-stop]")]
    // Penanda di adegan pembuka hilang pada versi diam.
    .filter((element) => element.getClientRects().length > 0)
    .map((element) => ({ element, label: element.dataset.stop! }));

const topOf = (stop: Stop) => stop.element.getBoundingClientRect().top;

/** Tombol gulir naik dan turun yang sekaligus menunjukkan ketinggian: dari orbit sampai mendarat di akhir halaman. */
export function Altimeter() {
  const rootRef = useRef<HTMLDivElement>(null);
  const readoutRef = useRef<HTMLSpanElement>(null);
  const steppingRef = useRef(false);
  const holdRef = useRef({ timer: 0, fired: false });
  const [stops, setStops] = useState<{ up: string | null; down: string | null }>({ up: null, down: "Permukaan" });
  const [away, setAway] = useState(false);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    let raf = 0;
    let idle = 0;
    let previous = window.scrollY;

    const update = () => {
      raf = 0;
      const y = window.scrollY;
      const height = window.innerHeight;
      const end = Math.max(1, document.documentElement.scrollHeight - height);
      root.style.setProperty("--at", clamp01(y / end).toFixed(4));

      // Di adegan pembuka angkanya sama dengan kamera; setelah itu turun merata dari 300 m sampai 0 m.
      const landing = document.getElementById("tebak")?.offsetTop ?? 0;
      const opening = document.getElementById("beranda");
      const stage = opening?.querySelector<HTMLElement>("[data-stage]");
      const p = opening && stage ? openingProgress(opening, stage) : 1;
      const range = Math.max(1, landing - height);
      const km = p < 1 ? altitudeKm(diveAt(p)) : altitudeKm(1) * (1 - clamp01((y - range) / Math.max(1, end - range)));
      if (readoutRef.current) readoutRef.current.textContent = formatAltitude(km);

      const list = readStops();
      const up = list.filter((s) => topOf(s) < -8).at(-1)?.label ?? null;
      const down = list.find((s) => topOf(s) > 8 && y < end - 8)?.label ?? (y < end - 8 ? "Akhir halaman" : null);
      setStops((now) => (now.up === up && now.down === down ? now : { up, down }));

      if (Math.abs(y - previous) > 6) {
        // Hanya berlaku di layar sempit, lihat CSS: menepi saat membaca, kembali saat menggulir naik atau tombolnya dipakai.
        const reading = y > range && y < end - 8;
        setAway(y > previous && reading && !steppingRef.current);
        window.clearTimeout(idle);
        idle = window.setTimeout(() => {
          steppingRef.current = false;
          setAway(reading);
        }, IDLE_MS);
        previous = y;
      }
    };
    const wake = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", wake, { passive: true });
    const resizer = new ResizeObserver(wake);
    resizer.observe(document.body);
    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(idle);
      window.removeEventListener("scroll", wake);
      resizer.disconnect();
    };
  }, []);

  const step = (direction: 1 | -1) => {
    steppingRef.current = true;
    if (holdRef.current.fired) {
      holdRef.current.fired = false;
      return;
    }
    const list = readStops();
    const next = direction > 0 ? list.find((s) => topOf(s) > 8) : list.filter((s) => topOf(s) < -8).at(-1);
    scrollToTarget(next?.element ?? (direction > 0 ? document.documentElement.scrollHeight - window.innerHeight : 0));
  };

  const cancel = () => window.clearTimeout(holdRef.current.timer);
  const hold = (direction: 1 | -1) => ({
    onPointerDown: () => {
      holdRef.current.fired = false;
      cancel();
      holdRef.current.timer = window.setTimeout(() => {
        holdRef.current.fired = true;
        scrollToTarget(direction > 0 ? document.documentElement.scrollHeight - window.innerHeight : 0);
      }, HOLD_MS);
    },
    onPointerUp: cancel,
    onPointerLeave: cancel,
    onPointerCancel: cancel,
    onContextMenu: (event: React.MouseEvent) => event.preventDefault(),
    onClick: () => step(direction),
  });

  return (
    <div ref={rootRef} className={styles.box} data-away={away} data-tone="dark" role="group" aria-label="Navigasi gulir">
      <button
        type="button"
        className={styles.button}
        aria-disabled={stops.up === null}
        aria-label={stops.up ? `Naik ke ${stops.up}` : "Sudah di puncak"}
        title={stops.up ? "Naik. Tahan untuk ke puncak." : undefined}
        {...hold(-1)}
      >
        <ArrowUp aria-hidden="true" />
      </button>
      <div className={styles.gauge} aria-hidden="true">
        <span className={styles.ticks} />
        <span className={styles.line}>
          <span className={styles.fill} />
        </span>
        <span className={styles.travel}>
          <span className={styles.dot} />
        </span>
      </div>
      <span ref={readoutRef} className={`px ${styles.readout}`} aria-hidden="true">
        {formatAltitude(altitudeKm(0))}
      </span>
      <button
        type="button"
        className={`${styles.button} ${styles.down}`}
        aria-disabled={stops.down === null}
        aria-label={stops.down ? `Turun ke ${stops.down}` : "Sudah di akhir halaman"}
        title={stops.down ? "Turun. Tahan untuk ke akhir halaman." : undefined}
        {...hold(1)}
      >
        <ArrowDown aria-hidden="true" />
      </button>
    </div>
  );
}

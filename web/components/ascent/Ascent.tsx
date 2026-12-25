"use client";

import { useEffect, useRef, useState } from "react";
import { classColor, getClassGloss } from "@/lib/eurosat";
import { clamp01, prefersReducedMotion, progress, scrollToTarget } from "@/lib/animation";
import type { LandWorld, WorldData } from "./world";
import styles from "./ascent.module.css";

type Mode = "loading" | "live" | "static";
type Phase = 0 | 1 | 2 | 3 | 4;

/** Keterangan tiap tahap. Selama naik, angka di atasnya adalah ketinggian kamera. */
const STORY: Record<1 | 2 | 3 | 4, { figure?: string; text: string }> = {
  1: { text: "Dari dekat, bedanya jelas. Sungai mengalir, jalan raya penuh kendaraan." },
  2: { text: "Makin tinggi, petunjuk kecil hilang satu per satu. Satelit Sentinel-2 mengorbit di 786 km." },
  3: {
    figure: "10 m per piksel",
    text: "Sensornya merekam baris demi baris. Satu piksel mewakili 10 × 10 meter, jadi mobil dan perahu melebur ke latarnya.",
  },
  4: {
    figure: "64 × 64 piksel",
    text: "Sebesar itulah satu petak EuroSAT. Semua tebakan model berangkat dari gambar sekecil ini.",
  },
};

// Dari permukaan sampai orbit Sentinel-2.
const GROUND_KM = 0.3;
const ORBIT_KM = 786;
const whole = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 0 });

function altitude(ascent: number): string {
  const km = GROUND_KM * Math.pow(ORBIT_KM / GROUND_KM, ascent);
  return km < 1 ? `${whole.format(Math.round(km * 100) * 10)} m` : `${whole.format(km)} km`;
}

const loadBitmap = async (url: string, signal: AbortSignal) => {
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error(url);
  return createImageBitmap(await response.blob(), { premultiplyAlpha: "none", colorSpaceConversion: "none" });
};

/** Warna halaman di belakang diorama: kabut pagi di bawah, biru tua di orbit. */
const HAZE = [211, 225, 234] as const;
const INK = [12, 43, 69] as const;

export function Ascent() {
  const wrapRef = useRef<HTMLElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const heroRef = useRef<HTMLDivElement>(null);
  const actionsRef = useRef<HTMLDivElement>(null);
  const altitudeRef = useRef<HTMLSpanElement>(null);
  const scanRef = useRef<HTMLDivElement>(null);
  const labelRef = useRef<HTMLDivElement>(null);
  const [mode, setMode] = useState<Mode>("loading");
  const [phase, setPhase] = useState<Phase>(0);
  const [hovered, setHovered] = useState<string | null>(null);

  useEffect(() => {
    const wrap = wrapRef.current;
    const stage = stageRef.current;
    const canvas = canvasRef.current;
    if (!wrap || !stage || !canvas) return;
    if (prefersReducedMotion() || !document.createElement("canvas").getContext("webgl2")) {
      setMode("static");
      return;
    }

    const controller = new AbortController();
    const { signal } = controller;
    let world: LandWorld | null = null;
    let raf = 0;
    let visible = true;
    let last = 0;
    let quality = 1;
    let slow = 0;
    let currentPhase: Phase = 0;
    let hoveredTile = -1;
    let releaseTimer = 0;

    const layout = () => {
      if (!world) return;
      const css = getComputedStyle(stage);
      const read = (name: string) => parseFloat(css.getPropertyValue(name));
      const { clientWidth: w, clientHeight: h } = stage;
      const budget = w < 768 ? 1_250_000 : 2_300_000;
      const dpr = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(budget / (w * h))) * quality;
      world.resize(w, h, dpr, { x: read("--fx"), y: read("--fy"), span: read("--span") });
    };

    const hover = (tile: number) => {
      if (tile === hoveredTile || !world) return;
      hoveredTile = tile;
      world.setHovered(tile);
      setHovered(tile < 0 ? null : world.tileClass(tile));
    };

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      if (!world) return;
      const dt = last ? (now - last) / 1000 : 1 / 60;
      last = now;

      // Turunkan resolusi bila perangkat tidak sanggup menjaga laju gambar.
      slow = dt > 0.03 && dt < 0.2 ? slow + 1 : Math.max(0, slow - 0.5);
      if (slow > 40 && quality > 0.5) {
        quality *= 0.8;
        slow = 0;
        layout();
      }

      const range = wrap.offsetHeight - stage.offsetHeight;
      const p = clamp01(-wrap.getBoundingClientRect().top / Math.max(1, range));
      const ascent = progress(p, 0.03, 0.5);
      const scan = progress(p, 0.55, 0.86);

      const dark = progress(ascent, 0.25, 0.95);
      const page = HAZE.map((v, i) => Math.round(v + (INK[i]! - v) * dark));
      stage.style.backgroundColor = `rgb(${page.join(" ")})`;
      world.setPageColor(page[0]! / 255, page[1]! / 255, page[2]! / 255);
      world.setStory(ascent, scan);
      world.render(dt);

      const out = progress(p, 0.02, 0.1);
      const hero = heroRef.current;
      if (hero) {
        hero.style.opacity = String(1 - out);
        hero.style.transform = `translate3d(0, ${-46 * out}px, 0)`;
        // Judul tetap ada bagi pembaca layar; hanya tombolnya yang dilepas dari urutan fokus.
        hero.style.pointerEvents = out > 0.5 ? "none" : "auto";
        if (actionsRef.current) actionsRef.current.style.visibility = out >= 1 ? "hidden" : "visible";
      }
      if (altitudeRef.current) altitudeRef.current.textContent = altitude(ascent);
      if (scanRef.current) {
        const on = scan > 0 && scan < 1;
        scanRef.current.style.opacity = on ? "1" : "0";
        scanRef.current.style.transform = `translate3d(0, ${scan * stage.clientHeight}px, 0)`;
      }
      const next: Phase = p < 0.11 ? 0 : p < 0.31 ? 1 : p < 0.54 ? 2 : p < 0.86 ? 3 : 4;
      if (next !== currentPhase) {
        currentPhase = next;
        setPhase(next);
      }
      if (ascent > 0.12) hover(-1);
      if (hoveredTile >= 0 && labelRef.current) {
        const at = world.project(hoveredTile);
        labelRef.current.style.transform = `translate3d(${at.x}px, ${at.y}px, 0) translate(-50%, -100%)`;
      }
    };

    const sync = () => {
      cancelAnimationFrame(raf);
      last = 0;
      if (world && visible && !document.hidden) raf = requestAnimationFrame(frame);
    };

    const point = (event: PointerEvent) => {
      if (!world) return;
      const rect = stage.getBoundingClientRect();
      const x = event.clientX - rect.left;
      const y = event.clientY - rect.top;
      const overText = (event.target as Element).closest("a, button, h1, p") !== null;
      if (event.pointerType === "mouse") {
        world.setPointer((x / rect.width) * 2 - 1, (y / rect.height) * 2 - 1);
        hover(overText ? -1 : world.pick(x, y));
      } else if (event.type === "pointerdown" && !overText) {
        hover(world.pick(x, y));
        window.clearTimeout(releaseTimer);
        releaseTimer = window.setTimeout(() => hover(-1), 2400);
      }
    };
    const leave = () => {
      world?.setPointer(0, 0);
      hover(-1);
    };

    const observer = new IntersectionObserver((entries) => {
      visible = entries[entries.length - 1]?.isIntersecting ?? true;
      sync();
    });
    const resizer = new ResizeObserver(layout);

    (async () => {
      const small = window.innerWidth < 768;
      const [{ LandWorld: World }, data, ground, light] = await Promise.all([
        import("./world"),
        fetch("/diorama/world.json", { signal }).then((r) => r.json() as Promise<WorldData>),
        loadBitmap(small ? "/diorama/ground-sm.webp" : "/diorama/ground.webp", signal),
        loadBitmap("/diorama/light.webp", signal),
      ]);
      if (signal.aborted) return;
      world = new World(canvas, data, { ground, light });
      if (window.scrollY > stage.clientHeight * 0.5) world.skipIntro();
      layout();
      resizer.observe(stage);
      observer.observe(wrap);
      stage.addEventListener("pointermove", point);
      stage.addEventListener("pointerdown", point);
      stage.addEventListener("pointerleave", leave);
      document.addEventListener("visibilitychange", sync);
      canvas.addEventListener("webglcontextlost", () => setMode("static"), { once: true });
      setMode("live");
      sync();
    })().catch(() => {
      if (!signal.aborted) setMode("static");
    });

    return () => {
      controller.abort();
      cancelAnimationFrame(raf);
      window.clearTimeout(releaseTimer);
      observer.disconnect();
      resizer.disconnect();
      stage.removeEventListener("pointermove", point);
      stage.removeEventListener("pointerdown", point);
      stage.removeEventListener("pointerleave", leave);
      document.removeEventListener("visibilitychange", sync);
      world?.dispose();
    };
  }, []);

  const story = STORY[phase === 0 ? 1 : phase];

  return (
    <section id="beranda" ref={wrapRef} className={styles.wrap} data-mode={mode} aria-labelledby="judul">
      <div ref={stageRef} className={styles.stage}>
        <img className={styles.poster} src="/diorama/poster.webp" alt="" width={1600} height={1200} loading="lazy" />
        <canvas ref={canvasRef} className={styles.canvas} aria-hidden="true" />

        <div ref={heroRef} className={styles.hero}>
          <div className="shell">
            <h1 id="judul" className={styles.title}>
              Sungai atau <span className="whitespace-nowrap">jalan raya?</span>
            </h1>
            <p className={styles.lead}>
              Dari orbit, keduanya tinggal pita di petak 64 × 64 piksel. Uji bagaimana ResNet-18 dan MobileNetV2
              membedakannya, bersama delapan tutupan lahan lain.
            </p>
            <div ref={actionsRef} className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-3">
              <button type="button" className="btn" onClick={() => scrollToTarget("#klasifikasi")}>
                Coba klasifikasi
              </button>
              <button type="button" className="link" onClick={() => scrollToTarget("#evaluasi")}>
                Lihat hasil uji
              </button>
            </div>
          </div>
        </div>

        <div ref={scanRef} className={styles.scan} aria-hidden="true" />

        <div ref={labelRef} className={styles.label} data-on={hovered !== null} aria-hidden="true">
          {hovered ? (
            <span className={styles.chip} style={{ "--c": classColor(hovered) } as React.CSSProperties}>
              <span className="swatch" />
              {getClassGloss(hovered)}
            </span>
          ) : null}
        </div>

        <div className={styles.panel} data-on={phase > 0} aria-hidden={phase === 0}>
          <p className={`px ${styles.readout}`}>
            {story.figure ?? <span ref={altitudeRef}>300 m</span>}
          </p>
          <p key={phase} className={`reveal ${styles.caption}`}>
            {story.text}
          </p>
        </div>

        <p className={styles.note}>Diorama ilustrasi, bukan data EuroSAT</p>
      </div>

      {/* Versi diam untuk pengunjung yang mematikan animasi atau perangkat tanpa WebGL. */}
      <div className={styles.still}>
        <div className="shell">
          <figure>
            <img
              className="patch"
              src="/diorama/orbit.webp"
              alt="Diorama yang sama dilihat tegak lurus dari atas pada 10 meter per piksel; sungai dan jalan raya tampak sebagai dua pita serupa"
              width={326}
              height={194}
              loading="lazy"
            />
            <figcaption>
              <span className={`px ${styles.readout}`}>{STORY[3].figure}</span>
              <span className={styles.caption}>
                Diorama yang sama dari orbit Sentinel-2, 786 km di atas permukaan. {STORY[4].text}
              </span>
            </figcaption>
          </figure>
        </div>
      </div>
    </section>
  );
}

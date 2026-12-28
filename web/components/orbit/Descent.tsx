"use client";

import { useEffect, useRef, useState } from "react";
import { altitudeKm, diveAt, formatAltitude, openingProgress } from "@/lib/altitude";
import { prefersReducedMotion, progress, scrollToTarget } from "@/lib/animation";
import { tileSize } from "@/lib/tiles";
import { Roll } from "@/components/shared/Roll";
import { OrbitScene, TRAIL } from "./scene";
import styles from "./descent.module.css";

type Mode = "loading" | "live" | "static";
type Phase = 0 | 1 | 2 | 3 | 4 | 5 | 6;

/** Keterangan tiap tahap. Selama turun, angka di atasnya adalah ketinggian kamera. */
const STORY: Record<1 | 2 | 3 | 4 | 5, { figure?: string; text: string }> = {
  1: { text: "Dari setinggi ini, sungai dan jalan raya belum bisa dibedakan." },
  2: { text: "Turun menembus awan. Bentuk di permukaan mulai muncul satu per satu." },
  3: { text: "Dari dekat, jawabannya jelas. Ini jalan raya, penuh kendaraan." },
  4: {
    figure: "10 m per piksel",
    text: "Satelit tidak melihat sedekat itu. Satu pikselnya mewakili 10 × 10 meter, jadi mobil melebur ke aspalnya.",
  },
  5: {
    figure: "64 × 64 piksel",
    text: "Sebesar itulah satu petak EuroSAT. Semua tebakan model berangkat dari gambar sekecil ini.",
  },
};

const phaseAt = (p: number): Phase =>
  p < 0.1 ? 0 : p < 0.24 ? 1 : p < 0.42 ? 2 : p < 0.57 ? 3 : p < 0.76 ? 4 : p < 0.885 ? 5 : 6;

const loadBitmap = async (url: string, signal: AbortSignal) => {
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error(url);
  return createImageBitmap(await response.blob());
};

export function Descent() {
  const wrapRef = useRef<HTMLElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const heroRef = useRef<HTMLDivElement>(null);
  const actionsRef = useRef<HTMLDivElement>(null);
  const altitudeRef = useRef<HTMLSpanElement>(null);
  const [mode, setMode] = useState<Mode>("loading");
  const [phase, setPhase] = useState<Phase>(0);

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
    const pointer: [number, number] = [0, 0];
    const aim: [number, number] = [0, 0];
    let scene: OrbitScene | null = null;
    let raf = 0;
    let visible = true;
    let last = 0;
    let time = 0;
    let previous = -1;
    let quality = 1;
    let slow = 0;
    let sharp = false;
    // Bingkai pindai melintas sendiri di jalur orbit, dan mengikuti kursor selama kursor bergerak.
    const trail = new Float32Array(TRAIL * 2);
    const cursor = { x: 0, y: 0, until: 0 };
    let laid = 0;

    const layout = () => {
      const { clientWidth: w, clientHeight: h } = stage;
      // Lapisan awan berat digambar, jadi ketajaman penuh baru dipakai setelah kamera melewatinya.
      const budget = (w < 768 ? 1_100_000 : 2_100_000) * (sharp ? 2 : 1);
      const dpr = Math.min(window.devicePixelRatio || 1, sharp ? 3 : 2, Math.sqrt(budget / (w * h))) * quality;
      scene?.resize(w, h, dpr, tileSize(w));
      previous = -1;
    };

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      if (!scene) return;
      const p = openingProgress(wrap, stage);
      // Setelah layar tertutup, panggung cukup berupa warna polos dan kanvasnya tidak perlu digambar.
      stage.toggleAttribute("data-closed", p >= 1);
      stage.toggleAttribute("data-closing", p > 0.88);
      const moving = p !== previous || Math.abs(aim[0] - pointer[0]) + Math.abs(aim[1] - pointer[1]) > 0.01;
      // Saat halaman diam hanya awan yang bergerak, jadi 30 gambar per detik sudah cukup.
      if (!moving && last && now - last < 30) return;
      const dt = last ? (now - last) / 1000 : 1 / 60;
      last = now;
      time += Math.min(dt, 0.1);

      // Turunkan resolusi bila perangkat tidak sanggup menjaga laju gambar.
      if (moving) slow = dt > 0.03 && dt < 0.2 ? slow + 1 : Math.max(0, slow - 0.5);
      if (slow > 30 && quality > 0.5) {
        quality *= 0.8;
        slow = 0;
        layout();
      }

      const follow = 1 - Math.exp(-dt * 5);
      pointer[0] += (aim[0] - pointer[0]) * follow;
      pointer[1] += (aim[1] - pointer[1]) * follow;
      const dive = diveAt(p);
      if (dive >= 0.8 !== sharp) {
        sharp = !sharp;
        layout();
      }
      const swath = (1 - progress(p, 0.015, 0.06)) * progress(time, 0.6, 1.4);
      if (swath > 0) sweep(now, dt);
      scene.render({
        swath,
        trail,
        time,
        dive,
        scan: progress(p, 0.57, 0.75),
        patch: progress(p, 0.76, 0.81),
        wipe: progress(p, 0.88, 0.995),
        pointer,
      });
      if (p === previous) return;
      previous = p;

      const out = progress(p, 0.02, 0.1);
      const hero = heroRef.current;
      if (hero) {
        hero.style.opacity = String(1 - out);
        hero.style.transform = `translate3d(0, ${-90 * out}px, 0) scale(${1 + 0.08 * out})`;
        // Judul tetap ada bagi pembaca layar; hanya tombolnya yang dilepas dari urutan fokus.
        hero.style.pointerEvents = out > 0.5 ? "none" : "auto";
        if (actionsRef.current) actionsRef.current.style.visibility = out >= 1 ? "hidden" : "visible";
      }
      if (altitudeRef.current) altitudeRef.current.textContent = formatAltitude(altitudeKm(dive));
      setPhase(phaseAt(p));
    };

    const sweep = (now: number, dt: number) => {
      const { clientWidth: w, clientHeight: h } = stage;
      const own = now < cursor.until;
      const t = (time * 0.045) % 1;
      const wide = w >= 768;
      const x = own ? cursor.x : w * (wide ? 0.5 + 0.46 * t : 0.1 + 0.85 * t);
      const y = own ? cursor.y : h * (wide ? 0.98 - 0.72 * t : 0.4 - 0.22 * t);
      const fresh = laid === 0 || (!own && Math.hypot(trail[0]! - x, trail[1]! - y) > w * 0.6);
      if (fresh) for (let i = 0; i < TRAIL; i++) trail.set([x, y], i * 2);
      const ease = 1 - Math.exp(-dt * (own ? 6 : 2.5));
      trail[0]! += (x - trail[0]!) * ease;
      trail[1]! += (y - trail[1]!) * ease;
      if (time - laid > 0.11) {
        trail.copyWithin(2, 0, (TRAIL - 1) * 2);
        laid = time;
      }
    };

    const sync = () => {
      cancelAnimationFrame(raf);
      last = 0;
      if (scene && visible && !document.hidden) raf = requestAnimationFrame(frame);
    };

    const point = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      aim[0] = (event.clientX / window.innerWidth) * 2 - 1;
      aim[1] = (event.clientY / window.innerHeight) * 2 - 1;
      cursor.x = event.clientX;
      cursor.y = event.clientY - stage.getBoundingClientRect().top;
      cursor.until = performance.now() + 2600;
    };

    const observer = new IntersectionObserver((entries) => {
      visible = entries[entries.length - 1]?.isIntersecting ?? true;
      sync();
    });
    const resizer = new ResizeObserver(layout);

    (async () => {
      // Sama dengan syarat <source> pada poster, jadi berkas yang sama tidak diunduh dua kali.
      const size = window.matchMedia("(max-width: 767px)").matches ? "-sm" : "";
      const [earth, road, cloud] = await Promise.all([
        loadBitmap(`/orbit/bumi${size}.webp`, signal),
        loadBitmap(`/orbit/jalan${size}.webp`, signal),
        loadBitmap("/orbit/awan.webp", signal),
      ]);
      if (signal.aborted) return;
      scene = new OrbitScene(canvas, { earth, road, cloud });
      layout();
      resizer.observe(stage);
      observer.observe(wrap);
      stage.addEventListener("pointermove", point);
      document.addEventListener("visibilitychange", sync);
      canvas.addEventListener("webglcontextlost", () => setMode("static"), { once: true, signal });
      setMode("live");
      sync();
      if ((navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData) return;
      // Versi tajam menyusul setelah adegan berjalan. Bila gagal, foto yang sudah ada tetap dipakai.
      const crisp = await loadBitmap(`/orbit/jalan${size}-hd.webp`, signal).catch(() => null);
      if (crisp && !signal.aborted) {
        scene.sharpenRoad(crisp);
        crisp.close();
        previous = -1;
      }
    })().catch(() => {
      if (!signal.aborted) setMode("static");
    });

    return () => {
      controller.abort();
      cancelAnimationFrame(raf);
      observer.disconnect();
      resizer.disconnect();
      stage.removeEventListener("pointermove", point);
      document.removeEventListener("visibilitychange", sync);
      scene?.dispose();
    };
  }, []);

  const shown = phase === 0 ? 1 : phase === 6 ? 5 : phase;
  const story = STORY[shown];
  const telling = phase > 0 && phase < 6;

  return (
    <section
      id="beranda"
      ref={wrapRef}
      className={styles.wrap}
      data-mode={mode}
      data-tone="dark"
      data-stop="Orbit"
      aria-labelledby="judul"
    >
      <span className={styles.stop} style={{ "--p": 0.545 } as React.CSSProperties} data-stop="Permukaan" />
      <span className={styles.stop} style={{ "--p": 0.84 } as React.CSSProperties} data-stop="Satu petak EuroSAT" />

      <div ref={stageRef} className={styles.stage} data-stage>
        <picture>
          <source media="(max-width: 767px)" srcSet="/orbit/bumi-sm.webp" />
          <img
            className={styles.poster}
            src="/orbit/bumi.webp"
            alt=""
            width={1920}
            height={1200}
            fetchPriority="high"
          />
        </picture>
        <canvas ref={canvasRef} className={styles.canvas} aria-hidden="true" />

        <div ref={heroRef} className={styles.hero}>
          <div className="shell">
            <h1 id="judul" className={styles.title}>
              Sungai atau <span className="whitespace-nowrap">jalan raya?</span>
            </h1>
            <p className={styles.lead}>
              Dari orbit, keduanya tinggal pita di petak 64 × 64 piksel. Uji bagaimana ResNet-18 dan MobileNetV2
              membedakannya, bersama delapan tutupan lahan lain.
            </p>
            <div ref={actionsRef} className={`${styles.actions} flex flex-wrap items-center`}>
              <button type="button" className="btn btn-light" onClick={() => scrollToTarget("#klasifikasi")}>
                <Roll>Coba klasifikasi</Roll>
              </button>
              <button type="button" className="link" onClick={() => scrollToTarget("#evaluasi")}>
                Lihat hasil uji
              </button>
            </div>
          </div>
        </div>

        <div className={styles.panel} data-on={telling} aria-hidden={!telling}>
          <p className={`px ${styles.readout}`}>
            {story.figure ?? <span ref={altitudeRef}>{formatAltitude(altitudeKm(0))}</span>}
          </p>
          <p key={shown} className={`reveal ${styles.caption}`}>
            {story.text}
          </p>
        </div>

        <p className={styles.note} data-on={phase < 6}>
          Foto ilustrasi, bukan data EuroSAT
        </p>
      </div>

      {/* Versi diam untuk pengunjung yang mematikan animasi atau perangkat tanpa WebGL. */}
      <div className={styles.still}>
        <div className="shell">
          <figure>
            <img
              className="patch"
              src="/orbit/jalan-64.png"
              alt="Foto udara simpang jalan raya yang diperkecil menjadi 64 × 64 piksel; jalannya tinggal pita kelabu"
              width={64}
              height={64}
              loading="lazy"
            />
            <figcaption>
              <span className={`px ${styles.readout}`}>{STORY[5].figure}</span>
              <span className={styles.caption}>
                Simpang jalan raya dalam resolusi yang sama dengan satu petak EuroSAT. {STORY[4].text}
              </span>
            </figcaption>
          </figure>
        </div>
      </div>
    </section>
  );
}

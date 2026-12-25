"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { ModelName, PredictionsFile } from "@/lib/types";
import { clamp01, prefersReducedMotion } from "@/lib/animation";
import { classColor, formatInteger, formatProbability, getClassGloss, MODEL_DISPLAY_NAME } from "@/lib/eurosat";
import { Segmented } from "@/components/shared/Segmented";
import styles from "./map.module.css";

const COLUMNS = 75;
const MODEL_OPTIONS = [
  { key: "ResNet18", label: "ResNet-18" },
  { key: "MobileNetV2", label: "MobileNetV2" },
] as const satisfies ReadonlyArray<{ key: ModelName; label: string }>;

interface Tip {
  index: number;
  x: number;
  y: number;
  flip: boolean;
}

/** Urutan citra dalam satu kelas: apa adanya, atau yang salah dikumpulkan di ujung kanan. */
function arrange(data: PredictionsFile, members: number[][], model: ModelName, gathered: boolean): number[][] {
  if (!gathered) return members;
  const predicted = data.models[model].predicted;
  return members.map((list, cls) => {
    const wrong = list.filter((i) => Number(predicted[i]) !== cls);
    const tally = new Map<string, number>();
    for (const i of wrong) tally.set(predicted[i]!, (tally.get(predicted[i]!) ?? 0) + 1);
    wrong.sort((a, b) => tally.get(predicted[b]!)! - tally.get(predicted[a]!)! || Number(predicted[a]) - Number(predicted[b]));
    const right = list.filter((i) => Number(predicted[i]) === cls);
    // Isi kolom demi kolom supaya kelompok yang salah membentuk blok utuh di kanan.
    const rows = Math.ceil(list.length / COLUMNS);
    const sorted = [...right, ...wrong];
    const slots = new Array<number>(list.length);
    let k = 0;
    for (let col = 0; col < COLUMNS; col++) {
      for (let row = 0; row < rows; row++) {
        const slot = row * COLUMNS + col;
        if (slot < list.length) slots[slot] = sorted[k++]!;
      }
    }
    return slots;
  });
}

export function PredictionMap({ data }: { data: PredictionsFile }) {
  const [model, setModel] = useState<ModelName>("ResNet18");
  const [gathered, setGathered] = useState(false);
  const [tip, setTip] = useState<Tip | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engine = useRef<Engine | null>(null);

  const members = useMemo(() => {
    const list = data.classes.map(() => [] as number[]);
    [...data.actual].forEach((digit, i) => list[Number(digit)]!.push(i));
    return list;
  }, [data]);

  const mistakes = useMemo(() => {
    const count = (m: ModelName) =>
      members.map((list, cls) => list.filter((i) => Number(data.models[m].predicted[i]) !== cls).length);
    return { ResNet18: count("ResNet18"), MobileNetV2: count("MobileNetV2") };
  }, [data, members]);

  useEffect(() => {
    const root = rootRef.current;
    const canvas = canvasRef.current;
    if (!root || !canvas) return;
    const e = new Engine(root, canvas, data);
    engine.current = e;
    const resizer = new ResizeObserver(() => e.layout());
    resizer.observe(root);
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((x) => x.isIntersecting)) {
          e.sweep();
          observer.disconnect();
        }
      },
      { rootMargin: "0px 0px -12% 0px" },
    );
    observer.observe(root);
    return () => {
      resizer.disconnect();
      observer.disconnect();
      e.stop();
      engine.current = null;
    };
  }, [data]);

  const order = useMemo(() => arrange(data, members, model, gathered), [data, members, model, gathered]);
  useEffect(() => {
    engine.current?.show(order, model);
    setTip(null);
  }, [order, model]);

  const point = (event: React.PointerEvent) => {
    const hit = engine.current?.locate(event.clientX, event.clientY) ?? null;
    engine.current?.highlight(hit?.index ?? -1);
    setTip(hit);
  };
  const leave = () => {
    engine.current?.highlight(-1);
    setTip(null);
  };

  const total = mistakes[model].reduce((a, b) => a + b, 0);

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-5">
        <div className="max-w-[44rem]">
          <h3 className="text-[clamp(26px,2.8vw,40px)]">Peta {formatInteger(data.ids.length)} tebakan</h3>
          <p className="mt-3 text-[17px] leading-[1.55] text-slate">
            Setiap kotak adalah satu citra uji. Barisnya menurut label asli, warnanya menurut tebakan model, jadi kotak
            yang warnanya menyimpang berarti salah tebak.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
          <Segmented label="Model pada peta" options={MODEL_OPTIONS} value={model} onChange={setModel} />
          <button type="button" className="btn btn-small" aria-pressed={gathered} onClick={() => setGathered((v) => !v)}>
            {gathered ? "Sebar kembali" : "Kumpulkan yang salah"}
          </button>
        </div>
      </div>

      <div
        ref={rootRef}
        className={styles.map}
        role="img"
        aria-label={`${MODEL_DISPLAY_NAME[model]} salah menebak ${formatInteger(total)} dari ${formatInteger(data.ids.length)} citra uji. Rincian per pasangan kelas ada di matriks di bawah.`}
        onPointerMove={point}
        onPointerDown={point}
        onPointerLeave={leave}
      >
        {data.classes.map((name, cls) => {
          const count = members[cls]!.length;
          return (
            <div key={name} className={styles.row} aria-hidden="true">
              <span className={styles.label} style={{ "--c": classColor(name) } as React.CSSProperties}>
                <span className="swatch" />
                {getClassGloss(name)}
              </span>
              <span data-strip="" className={styles.strip} style={{ aspectRatio: `${COLUMNS} / ${Math.ceil(count / COLUMNS)}` }} />
              <span className={styles.count}>{formatInteger(mistakes[model][cls]!)} salah</span>
            </div>
          );
        })}
        <canvas ref={canvasRef} className={styles.canvas} aria-hidden="true" />
        {tip ? <Tooltip data={data} tip={tip} /> : null}
      </div>
    </div>
  );
}

function Tooltip({ data, tip }: { data: PredictionsFile; tip: Tip }) {
  const actual = data.classes[Number(data.actual[tip.index])]!;
  return (
    <div className={styles.tip} data-flip={tip.flip} style={{ left: tip.x, top: tip.y }}>
      <p className="px text-[21px]">
        {actual}_{data.ids[tip.index]}
      </p>
      {MODEL_OPTIONS.map(({ key, label }) => {
        const answer = data.classes[Number(data.models[key].predicted[tip.index])]!;
        return (
          <p key={key} className={styles.tipRow}>
            <span className="swatch" style={{ "--c": classColor(answer) } as React.CSSProperties} />
            <span>
              <strong>{getClassGloss(answer)}</strong> {formatProbability(data.models[key].confidence[tip.index]! / 1000)}
            </span>
            <span className={styles.tipModel}>{label}</span>
          </p>
        );
      })}
    </div>
  );
}

/** Menggambar 4.050 kotak di satu kanvas; tata letaknya dibaca dari elemen baris di DOM. */
class Engine {
  private g: CanvasRenderingContext2D;
  private strips: Array<{ x: number; y: number; cell: number; rows: number }> = [];
  private slotOf: Int32Array;
  private from: Float32Array;
  private at: Float32Array;
  private shown: Int8Array;
  private next: Int8Array;
  private actual: Int8Array;
  private order: number[][] = [];
  private colors: string[];
  private pale: string[];
  private ink: string;
  private blank: string;
  private raf = 0;
  private started = 0;
  private swept = 0;
  private sweepStart = 0;
  private marked = -1;
  private dpr = 1;
  private readonly calm = prefersReducedMotion();

  constructor(
    private root: HTMLElement,
    private canvas: HTMLCanvasElement,
    data: PredictionsFile,
  ) {
    this.g = canvas.getContext("2d")!;
    const n = data.ids.length;
    this.slotOf = new Int32Array(n);
    this.from = new Float32Array(n * 2);
    this.at = new Float32Array(n * 2);
    this.shown = new Int8Array(n).fill(-1);
    this.next = new Int8Array(n);
    this.actual = Int8Array.from(data.actual, Number);
    this.predictions = data.models;
    const css = getComputedStyle(document.documentElement);
    this.colors = data.classes.map((c) => css.getPropertyValue(`--c-${c}`).trim());
    this.pale = this.colors.map((c) => mixWithWhite(c, 0.5));
    this.ink = css.getPropertyValue("--ink").trim();
    this.blank = css.getPropertyValue("--haze").trim();
    if (this.calm) this.swept = 1;
  }

  private predictions: PredictionsFile["models"];

  layout(): void {
    const box = this.root.getBoundingClientRect();
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.canvas.width = Math.round(box.width * this.dpr);
    this.canvas.height = Math.round(box.height * this.dpr);
    this.strips = [...this.root.querySelectorAll<HTMLElement>("[data-strip]")].map((el) => {
      const r = el.getBoundingClientRect();
      const cell = r.width / COLUMNS;
      return { x: r.left - box.left, y: r.top - box.top, cell, rows: Math.round(r.height / cell) };
    });
    this.wake();
  }

  show(order: number[][], model: ModelName): void {
    const first = this.order.length === 0;
    this.order = order;
    const predicted = this.predictions[model].predicted;
    this.from.set(this.at);
    for (const list of order) {
      list.forEach((i, slot) => {
        this.slotOf[i] = slot;
        this.next[i] = Number(predicted[i]);
        if (first) {
          this.from[i * 2] = this.at[i * 2] = slot % COLUMNS;
          this.from[i * 2 + 1] = this.at[i * 2 + 1] = Math.floor(slot / COLUMNS);
          this.shown[i] = this.next[i]!;
        }
      });
    }
    this.started = first || this.calm ? -1e9 : performance.now();
    this.wake();
  }

  /** Buka peta baris demi baris, seperti satelit merekam jalurnya. */
  sweep(): void {
    if (this.swept >= 1) return;
    this.sweepStart = performance.now();
    this.wake();
  }

  highlight(index: number): void {
    if (index === this.marked) return;
    this.marked = index;
    this.wake();
  }

  locate(clientX: number, clientY: number): Tip | null {
    const box = this.root.getBoundingClientRect();
    const x = clientX - box.left;
    const y = clientY - box.top;
    for (let cls = 0; cls < this.strips.length; cls++) {
      const s = this.strips[cls]!;
      const col = Math.floor((x - s.x) / s.cell);
      const row = Math.floor((y - s.y) / s.cell);
      if (col < 0 || row < 0 || col >= COLUMNS || row >= s.rows) continue;
      const index = this.order[cls]?.[row * COLUMNS + col];
      if (index === undefined) return null;
      const cx = s.x + (col + 0.5) * s.cell;
      return { index, x: Math.min(Math.max(cx, 126), box.width - 126), y: s.y + row * s.cell, flip: s.y + row * s.cell < 130 };
    }
    return null;
  }

  stop(): void {
    cancelAnimationFrame(this.raf);
  }

  private wake(): void {
    cancelAnimationFrame(this.raf);
    this.raf = requestAnimationFrame(this.draw);
  }

  private draw = (now: number): void => {
    const { g, dpr } = this;
    const height = this.canvas.height / dpr;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, this.canvas.width / dpr, height);

    if (this.sweepStart && this.swept < 1) this.swept = clamp01((now - this.sweepStart) / 1700);
    const line = this.swept > 0 ? this.swept * height : -1;
    const t = (now - this.started) / 1000;
    let busy = this.swept > 0 && this.swept < 1;

    this.order.forEach((list, cls) => {
      const strip = this.strips[cls];
      if (!strip) return;
      const { cell } = strip;
      const gap = cell >= 6 ? 1 : cell >= 4 ? 0.5 : 0;
      for (const i of list) {
        const slot = this.slotOf[i]!;
        const tx = slot % COLUMNS;
        const ty = Math.floor(slot / COLUMNS);
        const local = clamp01((t - (tx / COLUMNS) * 0.35) / 0.75);
        const k = 1 - Math.pow(1 - local, 3);
        const x = this.from[i * 2]! + (tx - this.from[i * 2]!) * k;
        const y = this.from[i * 2 + 1]! + (ty - this.from[i * 2 + 1]!) * k;
        this.at[i * 2] = x;
        this.at[i * 2 + 1] = y;
        if (local < 1) busy = true;

        // Kotak yang jawabannya berubah mengecil, berganti warna, lalu membesar lagi.
        let size = 1;
        if (this.shown[i] !== this.next[i]) {
          size = Math.abs(1 - local * 2);
          if (local >= 1) this.shown[i] = this.next[i]!;
        }
        const color = local > 0.5 ? this.next[i]! : this.shown[i]!;
        const top = strip.y + y * cell;
        if (top > line) {
          // Belum terekam: petak kosong, supaya baris tidak tampak hilang sebelum peta dibuka.
          g.fillStyle = this.blank;
          g.fillRect(strip.x + x * cell, top, cell - gap, cell - gap);
          continue;
        }
        const wrong = color !== this.actual[i];
        const side = (cell - gap) * size;
        const px = strip.x + x * cell + (cell - gap - side) / 2;
        const py = top + (cell - gap - side) / 2;
        g.fillStyle = wrong ? this.colors[color]! : this.pale[color]!;
        g.fillRect(px, py, side, side);
        if (wrong && cell >= 6) {
          g.strokeStyle = this.ink;
          g.lineWidth = 1.25;
          g.strokeRect(px + 0.6, py + 0.6, side - 1.2, side - 1.2);
        }
        if (i === this.marked) {
          g.strokeStyle = this.ink;
          g.lineWidth = 2.5;
          g.strokeRect(px - 1.5, py - 1.5, side + 3, side + 3);
        }
      }
    });

    if (this.swept > 0 && this.swept < 1 && this.strips[0]) {
      const s = this.strips[0];
      g.fillStyle = this.ink;
      g.fillRect(s.x, line, s.cell * COLUMNS, 2);
    }
    if (busy) this.raf = requestAnimationFrame(this.draw);
  };
}

function mixWithWhite(hex: string, amount: number): string {
  const n = parseInt(hex.slice(1), 16);
  const mix = (v: number) => Math.round(v + (255 - v) * amount);
  return `rgb(${mix((n >> 16) & 255)} ${mix((n >> 8) & 255)} ${mix(n & 255)})`;
}

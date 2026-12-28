"use client";

import { useEffect, useRef, useState } from "react";
import type { ModelName } from "@/lib/types";
import { classColor, formatProbability, getClassGloss, MODEL_DISPLAY_NAME } from "@/lib/eurosat";
import { Roll } from "@/components/shared/Roll";
import { Segmented } from "@/components/shared/Segmented";
import styles from "./explore.module.css";

const MODELS: ModelName[] = ["ResNet18", "MobileNetV2"];
const PATCH = 64;
const YEARS = [
  { key: "2026", label: "2026", date: "18 Juli 2026" },
  { key: "2021", label: "2021", date: "24 Juli 2021" },
] as const;
type Year = (typeof YEARS)[number]["key"];
const mapOf = (year: Year) => `/malang/${year}.webp`;
const otherYear = (year: Year): Year => (year === "2026" ? "2021" : "2026");
const LAYERS = [
  { key: "citra", label: "Citra" },
  { key: "ResNet18", label: "ResNet-18" },
  { key: "MobileNetV2", label: "MobileNetV2" },
  { key: "beda", label: "Beda" },
] as const;
type Layer = (typeof LAYERS)[number]["key"];

interface Survey {
  columns: number;
  rows: number;
  northwest: [lon: number, lat: number];
  southeast: [lon: number, lat: number];
  classes: string[];
  models: Record<ModelName, Array<[classIndex: number, confidence: number]>>;
}

const degrees = new Intl.NumberFormat("id-ID", { minimumFractionDigits: 3, maximumFractionDigits: 3 });
const percent = new Intl.NumberFormat("id-ID", { style: "percent", maximumFractionDigits: 0 });

/** Wilayah utara Malang dari Sentinel-2 pada dua tahun, sudah dibaca kedua model petak demi petak. */
export function ExploreMalang({ onTry }: { onTry: (file: File) => void }) {
  const sectionRef = useRef<HTMLElement>(null);
  const scrollerRef = useRef<HTMLDivElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);
  const [surveys, setSurveys] = useState<Record<Year, Survey> | null>(null);
  const [year, setYear] = useState<Year>("2026");
  const [turned, setTurned] = useState(false);
  const [failed, setFailed] = useState(false);
  const [layer, setLayer] = useState<Layer>("citra");
  const [cell, setCell] = useState<[column: number, row: number]>([14, 11]);
  const [hover, setHover] = useState<[column: number, row: number] | null>(null);
  const [focus, setFocus] = useState<string | null>(null);

  // Jawaban diunduh saat bagian ini mendekat, bukan bersama halaman.
  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return;
    const controller = new AbortController();
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        observer.disconnect();
        const load = (y: Year) =>
          fetch(`/malang/${y}.json`, { signal: controller.signal }).then((r) =>
            r.ok ? (r.json() as Promise<Survey>) : Promise.reject(new Error("malang")),
          );
        Promise.all([load("2026"), load("2021")])
          .then(([now, before]) => setSurveys({ "2026": now, "2021": before }))
          .catch(() => {
            if (!controller.signal.aborted) setFailed(true);
          });
      },
      { rootMargin: "800px 0px" },
    );
    observer.observe(section);
    return () => {
      observer.disconnect();
      controller.abort();
    };
  }, []);

  const survey = surveys?.[year] ?? null;
  const past = surveys?.[otherYear(year)] ?? null;
  const date = YEARS.find((y) => y.key === year)!.date;
  const columns = survey?.columns ?? 24;
  const rows = survey?.rows ?? 16;
  const answer = (model: ModelName, [x, y]: [number, number], from = survey!) => {
    const [index, confidence] = from.models[model][y * columns + x]!;
    return { name: from.classes[index]!, confidence };
  };

  // Di layar sempit peta lebih lebar dari layar, jadi petak terpilih selalu dibawa ke tempat yang terlihat.
  useEffect(() => {
    const scroller = scrollerRef.current;
    if (!scroller || scroller.scrollWidth <= scroller.clientWidth) return;
    const size = scroller.scrollWidth / columns;
    const left = cell[0] * size;
    if (left >= scroller.scrollLeft + 8 && left + size <= scroller.scrollLeft + scroller.clientWidth - 8) return;
    scroller.scrollLeft = left + size / 2 - scroller.clientWidth / 2;
  }, [cell, columns]);

  const cellAt = (event: React.PointerEvent | React.MouseEvent): [number, number] => {
    const r = event.currentTarget.getBoundingClientRect();
    const at = (v: number, size: number, n: number) => Math.min(n - 1, Math.max(0, Math.floor((v / size) * n)));
    return [at(event.clientX - r.left, r.width, columns), at(event.clientY - r.top, r.height, rows)];
  };

  const move = (event: React.KeyboardEvent) => {
    const step: Record<string, [number, number]> = {
      ArrowLeft: [-1, 0],
      ArrowRight: [1, 0],
      ArrowUp: [0, -1],
      ArrowDown: [0, 1],
    };
    const by = step[event.key];
    if (!by) return;
    event.preventDefault();
    setCell(([x, y]) => [Math.min(columns - 1, Math.max(0, x + by[0])), Math.min(rows - 1, Math.max(0, y + by[1]))]);
  };

  const cut = () => {
    const image = imageRef.current;
    if (!image?.complete) return;
    const canvas = document.createElement("canvas");
    canvas.width = PATCH;
    canvas.height = PATCH;
    canvas.getContext("2d")?.drawImage(image, cell[0] * PATCH, cell[1] * PATCH, PATCH, PATCH, 0, 0, PATCH, PATCH);
    canvas.toBlob((blob) => {
      if (blob) onTry(new File([blob], `Malang_${year}_${cell[0] + 1}_${cell[1] + 1}.png`, { type: "image/png" }));
    }, "image/png");
  };

  const lon = survey ? survey.northwest[0] + ((cell[0] + 0.5) / columns) * (survey.southeast[0] - survey.northwest[0]) : 0;
  const lat = survey ? survey.northwest[1] + ((cell[1] + 0.5) / rows) * (survey.southeast[1] - survey.northwest[1]) : 0;
  const tagModel: ModelName = layer === "MobileNetV2" ? "MobileNetV2" : "ResNet18";
  const place = ([x, y]: [number, number]) => ({ "--x": x, "--y": y }) as React.CSSProperties;

  return (
    <section
      id="jelajah"
      ref={sectionRef}
      aria-labelledby="jelajah-judul"
      className={styles.section}
      data-tone="dark"
      data-stop="Peta Malang"
    >
      <div className="shell">
        <div className={styles.head}>
          <h2 id="jelajah-judul" className="title">
            Sekarang coba di Malang
          </h2>
          <p className="mt-5 max-w-[38em] text-[18px] leading-[1.55] text-fog">
            Citra satelit Sentinel-2 asli wilayah utara Malang, {date}, dipotong menjadi 384 petak sebesar petak
            EuroSAT. Kedua model sudah menebak semuanya. Pilih lapisan untuk melihat jawabannya, atau mundur ke 2021
            untuk melihat perubahannya.
          </p>
        </div>

        <div className={styles.layers}>
          <Segmented
            label="Tahun citra"
            options={YEARS}
            value={year}
            onChange={(next) => {
              setYear(next);
              setTurned(true);
            }}
          />
          <Segmented label="Lapisan peta" options={LAYERS} value={layer} onChange={setLayer} />
        </div>

        <div className={styles.body}>
          <div ref={scrollerRef} className={styles.scroller}>
            <div
              className={styles.map}
              style={{ "--cols": columns, "--rows": rows } as React.CSSProperties}
              onPointerMove={(event) => {
                if (event.pointerType !== "mouse" || !survey) return;
                const next = cellAt(event);
                if (!hover || hover[0] !== next[0] || hover[1] !== next[1]) setHover(next);
              }}
              onPointerLeave={() => setHover(null)}
              onClick={(event) => setCell(cellAt(event))}
            >
              {/* Tahun yang tidak dipilih tetap di bawah, jadi garis pindai menggantinya tanpa jeda kosong. */}
              {[otherYear(year), year].map((y) => (
                <img
                  key={y === year ? `${y}-atas` : `${y}-bawah`}
                  ref={y === year ? imageRef : undefined}
                  src={surveys || y === "2026" ? mapOf(y) : undefined}
                  width={columns * PATCH}
                  height={rows * PATCH}
                  loading="lazy"
                  decoding={turned ? "sync" : "async"}
                  className={y === year && turned ? styles.fresh : undefined}
                  alt={
                    y === year
                      ? `Citra satelit wilayah utara Malang, ${date}: permukiman padat di selatan, lahan pertanian di utara, jalan tol di timur`
                      : ""
                  }
                />
              ))}
              {survey && layer !== "citra" ? (
                <Overlay key={layer + year} survey={survey} layer={layer} focus={focus} />
              ) : null}
              {turned || layer !== "citra" ? <span key={`sinar-${layer}-${year}`} className={styles.beam} aria-hidden="true" /> : null}
              {hover && survey && layer !== "citra" ? (
                <span className={styles.hover} style={place(hover)} aria-hidden="true">
                  <span className={styles.tag} data-left={hover[0] > columns * 0.7} data-below={hover[1] < 2}>
                    {layer === "beda"
                      ? [...new Set(MODELS.map((model) => getClassGloss(answer(model, hover).name)))].join(" atau ").toLowerCase()
                      : getClassGloss(answer(tagModel, hover).name)}
                  </span>
                </span>
              ) : null}
              <button
                type="button"
                className={styles.frame}
                style={place(cell)}
                onKeyDown={move}
                onClick={(event) => event.stopPropagation()}
                aria-label={`Petak terpilih, kolom ${cell[0] + 1} baris ${cell[1] + 1}. Geser dengan tombol panah.`}
              >
                <span />
              </button>
            </div>
          </div>

          <div className={styles.panel}>
            <div className={styles.pick}>
              <div
                className={`patch ${styles.zoom}`}
                role="img"
                aria-label="Petak terpilih, diperbesar"
                style={{
                  backgroundImage: `url(${mapOf(year)})`,
                  backgroundSize: `${columns * 100}% ${rows * 100}%`,
                  backgroundPosition: `${(cell[0] / (columns - 1)) * 100}% ${(cell[1] / (rows - 1)) * 100}%`,
                }}
              />
              <p className={`px ${styles.place}`}>
                {survey ? (
                  <>
                    {degrees.format(Math.abs(lat))}° LS <br />
                    {degrees.format(lon)}° BT
                  </>
                ) : (
                  "…"
                )}
              </p>
            </div>

            <dl className={styles.answers} aria-live="polite">
              {MODELS.map((model) => {
                const a = survey ? answer(model, cell) : null;
                const b = past ? answer(model, cell, past) : null;
                return (
                  <div key={model}>
                    <dt>{MODEL_DISPLAY_NAME[model]}</dt>
                    <dd>
                      <span className={styles.name}>
                        <span className={styles.swatch} style={{ background: a ? classColor(a.name) : "transparent" }} />
                        {a ? getClassGloss(a.name) : failed ? "Tidak dapat dimuat" : "Memuat…"}
                      </span>
                      <span className="px text-[22px]">{a ? formatProbability(a.confidence) : ""}</span>
                    </dd>
                    <dd className={styles.before}>
                      {a && b
                        ? a.name === b.name
                          ? `Sama dengan ${otherYear(year)}`
                          : `Tahun ${otherYear(year)}: ${getClassGloss(b.name).toLowerCase()}`
                        : ""}
                    </dd>
                  </div>
                );
              })}
            </dl>
            <button type="button" className="btn btn-light mt-5 w-full" onClick={cut} disabled={!survey}>
              <Roll>Bedah petak ini</Roll>
            </button>
          </div>
        </div>

        {survey && past ? <Composition survey={survey} past={past} year={year} layer={layer} focus={focus} onFocus={setFocus} /> : null}

        <p className={styles.caveat}>
          Kedua model belajar dari citra Eropa, dan petak Malang ini tidak punya label asli. Anggap petanya sebagai uji
          seberapa jauh model bisa dibawa, bukan peta tutupan lahan yang sah. Contohnya, banyak petak di utara yang
          tampak sebagai lahan pertanian dijawab permukiman. Jawaban yang berubah antartahun juga bisa disebabkan cahaya
          atau masa tanam, bukan hanya perubahan lahan. Warna citranya disesuaikan agar mendekati EuroSAT.
        </p>
      </div>
    </section>
  );
}

/** Satu piksel kanvas mewakili satu petak; garis pindai menyingkapnya dari atas. */
function Overlay({ survey, layer, focus }: { survey: Survey; layer: Exclude<Layer, "citra">; focus: string | null }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const style = getComputedStyle(canvas);
    const { columns, classes, models } = survey;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (let i = 0; i < columns * survey.rows; i++) {
      const rn = classes[models.ResNet18[i]![0]]!;
      const mn = classes[models.MobileNetV2[i]![0]]!;
      if (layer === "beda") {
        // Petak yang disepakati digelapkan, jadi yang tersisa terang adalah perbedaannya.
        ctx.globalAlpha = rn === mn ? 0.82 : 0;
        ctx.fillStyle = "#071e33";
      } else {
        const name = layer === "ResNet18" ? rn : mn;
        const dim = focus !== null && focus !== name;
        ctx.globalAlpha = dim ? 0.78 : focus ? 0.35 : 0.62;
        ctx.fillStyle = dim ? "#071e33" : style.getPropertyValue(`--c-${name}`);
      }
      ctx.fillRect(i % columns, Math.floor(i / columns), 1, 1);
    }
  }, [survey, layer, focus]);

  return (
    <canvas ref={ref} width={survey.columns} height={survey.rows} className={styles.overlay} aria-hidden="true" />
  );
}

function Composition({
  survey,
  past,
  year,
  layer,
  focus,
  onFocus,
}: {
  survey: Survey;
  past: Survey;
  year: Year;
  layer: Layer;
  focus: string | null;
  onFocus: (name: string | null) => void;
}) {
  const total = survey.columns * survey.rows;
  if (layer === "beda" || layer === "citra") {
    const same = survey.models.ResNet18.filter(([i], k) => i === survey.models.MobileNetV2[k]![0]).length;
    return (
      <p className={styles.summary}>
        <span className="px">{percent.format(same / total)}</span> petak dijawab sama oleh kedua model, {total - same} dari{" "}
        {total} petak dijawab berbeda.
      </p>
    );
  }

  const count = new Map<string, number>();
  for (const [index] of survey.models[layer]) {
    const name = survey.classes[index]!;
    count.set(name, (count.get(name) ?? 0) + 1);
  }
  const moved = survey.models[layer].filter(([i], k) => i !== past.models[layer][k]![0]).length;
  const shares = [...count].sort((a, b) => b[1] - a[1]);
  return (
    <div className={styles.composition}>
      <div className={styles.stack} aria-hidden="true">
        {shares.map(([name, n]) => (
          <span key={name} style={{ flexGrow: n, background: classColor(name) }} data-dim={focus !== null && focus !== name} />
        ))}
      </div>
      <ul className={styles.legend} aria-label={`Jawaban ${MODEL_DISPLAY_NAME[layer]} menurut kelas`}>
        {shares.map(([name, n]) => (
          <li key={name}>
            <button
              type="button"
              aria-pressed={focus === name}
              onClick={() => onFocus(focus === name ? null : name)}
              title={focus === name ? "Tampilkan semua kelas" : "Sorot kelas ini di peta"}
            >
              <span className={styles.swatch} style={{ background: classColor(name) }} />
              {getClassGloss(name)} <span className="px text-[19px]">{n}</span>
            </button>
          </li>
        ))}
      </ul>
      <p className={styles.moved}>
        {moved} dari {total} petak dijawab berbeda dibanding {otherYear(year)}.
      </p>
    </div>
  );
}

import type { ModelName, SampleItem } from "./types";

export const REPO_URL = "https://github.com/hamdanhamidiy/modul-uap-194";

export const MODEL_DISPLAY_NAME: Record<ModelName, string> = {
  ResNet18: "ResNet-18",
  MobileNetV2: "MobileNetV2",
};

export interface LandClass {
  /** Nama kelas persis seperti keluaran model. */
  id: string;
  label: string;
  /** Nama pendek untuk ruang sempit seperti matriks di layar ponsel. */
  short: string;
  /** Ciri yang bisa dikenali mata dari orbit. */
  cue: string;
}

export const LAND_CLASSES: LandClass[] = [
  { id: "AnnualCrop", label: "Pertanian semusim", short: "Semusim", cue: "Petak bersudut tegas, warnanya berganti tiap musim tanam." },
  { id: "Forest", label: "Hutan", short: "Hutan", cue: "Hijau gelap merata, nyaris tanpa garis lurus." },
  { id: "HerbaceousVegetation", label: "Vegetasi herba", short: "Herba", cue: "Semak dan rumput liar dengan tekstur tak beraturan." },
  { id: "Highway", label: "Jalan raya", short: "Jalan", cue: "Pita terang yang lebarnya tetap dari ujung ke ujung." },
  { id: "Industrial", label: "Kawasan industri", short: "Industri", cue: "Atap besar dan terang yang berjajar rapat." },
  { id: "Pasture", label: "Padang rumput", short: "Rumput", cue: "Hijau rata yang disekat pagar tanaman." },
  { id: "PermanentCrop", label: "Pertanian tahunan", short: "Tahunan", cue: "Kebun buah dan anggur di atas tanah terbuka." },
  { id: "Residential", label: "Permukiman", short: "Mukim", cue: "Bintik atap kecil di sela jaringan jalan." },
  { id: "River", label: "Sungai", short: "Sungai", cue: "Pita gelap berkelok yang lebarnya berubah." },
  { id: "SeaLake", label: "Laut / danau", short: "Laut", cue: "Satu warna air yang hampir polos." },
];

export const CLASS_LABELS_ID: Record<string, string> = Object.fromEntries(
  LAND_CLASSES.map(({ id, label }) => [id, label]),
);

const SHORT_LABELS: Record<string, string> = Object.fromEntries(LAND_CLASSES.map(({ id, short }) => [id, short]));

export function getShortGloss(className: string): string {
  return SHORT_LABELS[className] ?? className;
}

/** Warna kelas didefinisikan sekali di globals.css. */
export function classColor(className: string): string {
  return `var(--c-${className}, var(--slate))`;
}

/** Blok diorama untuk satu kelas. */
export function classTile(className: string, width: 480 | 960 = 480): string {
  return `/tiles/${className}-${width}.webp`;
}

/**
 * Daftar awal sampel supaya halaman langsung terisi sebelum samples.json selesai dimuat.
 * Sumber utamanya tetap SAMPLES di tools/export_browser.py.
 */
const INITIAL_SAMPLES: Array<[id: string, filename: string, bytes: number, group: "kelas" | "sulit"]> = [
  ["annualcrop", "AnnualCrop_1401.jpg", 3309, "kelas"],
  ["forest", "Forest_529.jpg", 2845, "kelas"],
  ["herbaceousvegetation", "HerbaceousVegetation_691.jpg", 3204, "kelas"],
  ["highway", "Highway_777.jpg", 3947, "kelas"],
  ["industrial", "Industrial_2042.jpg", 4752, "kelas"],
  ["pasture", "Pasture_1772.jpg", 2686, "kelas"],
  ["permanentcrop", "PermanentCrop_2430.jpg", 4131, "kelas"],
  ["residential", "Residential_1764.jpg", 4948, "kelas"],
  ["river", "River_1710.jpg", 3648, "kelas"],
  ["sealake", "SeaLake_2767.jpg", 1805, "kelas"],
  ["river-sulit", "River_1763.jpg", 3318, "sulit"],
  ["highway-sulit", "Highway_92.jpg", 3555, "sulit"],
];

export const FALLBACK_SAMPLES: SampleItem[] = INITIAL_SAMPLES.map(([id, filename, size_bytes, group]) => {
  const class_name = filename.split("_")[0]!;
  const label = CLASS_LABELS_ID[class_name] ?? class_name;
  return {
    id,
    label,
    class_name,
    group,
    split: "test",
    accessible_name: `Contoh EuroSAT: ${label}`,
    filename,
    url: `/eurosat/${filename}`,
    width: 64,
    height: 64,
    size_bytes,
    mime_type: "image/jpeg",
  };
});

const percentFormatter = new Intl.NumberFormat("id-ID", {
  style: "percent",
  minimumFractionDigits: 1,
  maximumFractionDigits: 2,
});

const percentTwoDecimalFormatter = new Intl.NumberFormat("id-ID", {
  style: "percent",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const integerFormatter = new Intl.NumberFormat("id-ID", {
  maximumFractionDigits: 0,
});

const decimalOneFormatter = new Intl.NumberFormat("id-ID", {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

export function formatProbability(proportion: number): string {
  const clamped = Number.isFinite(proportion) ? Math.min(Math.max(proportion, 0), 1) : 0;
  return percentFormatter.format(clamped);
}

export function formatMetricPercent(proportion: number): string {
  const clamped = Number.isFinite(proportion) ? Math.min(Math.max(proportion, 0), 1) : 0;
  return percentTwoDecimalFormatter.format(clamped);
}

export function formatInteger(value: number): string {
  return integerFormatter.format(value);
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${integerFormatter.format(bytes)} B`;
  if (bytes < 1024 * 1024) return `${decimalOneFormatter.format(bytes / 1024)} KiB`;
  return `${decimalOneFormatter.format(bytes / (1024 * 1024))} MiB`;
}

export function sanitizeFilename(rawName: string): string {
  const base = rawName.split(/[\\/]/).pop() ?? "citra";
  const cleaned = base.replace(/[\u0000-\u001f\u007f<>:"|?*]/g, "").trim();
  if (!cleaned) return "citra.jpg";
  return cleaned.length > 64 ? `${cleaned.slice(0, 48)}...${cleaned.slice(-12)}` : cleaned;
}

export function getClassGloss(className: string): string {
  return CLASS_LABELS_ID[className] ?? className;
}

export interface TopEntry {
  className: string;
  probability: number;
}

export function getTopEntries(probabilities: Record<string, number>, limit = 3): TopEntry[] {
  return Object.entries(probabilities)
    .map(([className, probability]) => ({
      className,
      probability: Number(probability),
    }))
    .sort((a, b) => b.probability - a.probability)
    .slice(0, limit);
}

export type ComparisonSortKey = "resnet" | "mobilenet" | "class";

export interface AlignedClassRow {
  className: string;
  gloss: string;
  resnetProbability: number;
  mobilenetProbability: number;
}

/**
 * Aligns all 10 classes strictly by original class name (never by rank index)
 * and never averages the two models.
 */
export function buildAlignedClassComparison(
  classes: string[],
  resnetProbs: Record<string, number>,
  mobilenetProbs: Record<string, number>,
  sortBy: ComparisonSortKey = "resnet",
): AlignedClassRow[] {
  const rows: AlignedClassRow[] = classes.map((className) => ({
    className,
    gloss: getClassGloss(className),
    resnetProbability: Number(resnetProbs[className] ?? 0),
    mobilenetProbability: Number(mobilenetProbs[className] ?? 0),
  }));

  if (sortBy === "class") {
    return rows.sort((a, b) => a.className.localeCompare(b.className, "en"));
  }
  if (sortBy === "mobilenet") {
    return rows.sort((a, b) => b.mobilenetProbability - a.mobilenetProbability);
  }
  return rows.sort((a, b) => b.resnetProbability - a.resnetProbability);
}

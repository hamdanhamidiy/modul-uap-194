import type { ModelName, SampleItem } from "./types";

export const REPO_URL = "https://github.com/hamdanhamidiy/modul-uap-194";

export const MODEL_DISPLAY_NAME: Record<ModelName, string> = {
  ResNet18: "ResNet-18",
  MobileNetV2: "MobileNetV2",
};

export const CLASS_LABELS_ID: Record<string, string> = {
  AnnualCrop: "Pertanian semusim",
  Forest: "Hutan",
  HerbaceousVegetation: "Vegetasi herba",
  Highway: "Jalan raya",
  Industrial: "Kawasan industri",
  Pasture: "Padang rumput",
  PermanentCrop: "Pertanian tahunan",
  Residential: "Permukiman",
  River: "Sungai",
  SeaLake: "Laut / danau",
};

export const FALLBACK_SAMPLES: SampleItem[] = [
  {
    id: "forest",
    label: "Hutan",
    accessible_name: "Contoh EuroSAT: Hutan",
    filename: "Forest_241.jpg",
    url: "/api/samples/forest/image",
    width: 64,
    height: 64,
    size_bytes: 2527,
    mime_type: "image/jpeg",
  },
  {
    id: "residential",
    label: "Permukiman",
    accessible_name: "Contoh EuroSAT: Permukiman",
    filename: "Residential_2870.jpg",
    url: "/api/samples/residential/image",
    width: 64,
    height: 64,
    size_bytes: 3988,
    mime_type: "image/jpeg",
  },
  {
    id: "sealake",
    label: "Laut / danau",
    accessible_name: "Contoh EuroSAT: Laut / danau",
    filename: "SeaLake_95.jpg",
    url: "/api/samples/sealake/image",
    width: 64,
    height: 64,
    size_bytes: 1534,
    mime_type: "image/jpeg",
  },
];

export const SAMPLE_ACCENTS: Record<string, { border: string; badgeBg: string; badgeText: string }> = {
  forest: {
    border: "border-[#1F5C3F]/30",
    badgeBg: "bg-[#E9F3ED]",
    badgeText: "text-[#1F5C3F]",
  },
  residential: {
    border: "border-[#8C5332]/30",
    badgeBg: "bg-[#F6EDE7]",
    badgeText: "text-[#8C5332]",
  },
  sealake: {
    border: "border-[#1B5E78]/30",
    badgeBg: "bg-[#E7F1F5]",
    badgeText: "text-[#1B5E78]",
  },
};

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

import type { ModelName, PredictionsFile } from "./types";

export interface Mistake {
  /** Nama berkas asli di EuroSAT, misalnya River_426.jpg. */
  file: string;
  actual: string;
  predicted: Record<ModelName, string>;
  confidence: Record<ModelName, number>;
}

export interface Pair {
  key: string;
  classes: [string, string];
  count: Record<ModelName, number>;
  mistakes: Mistake[];
}

const MODELS: ModelName[] = ["ResNet18", "MobileNetV2"];

/** Citra uji yang salah ditebak sedikitnya satu model, dikelompokkan menurut pasangan kelas yang tertukar. */
export function analyseErrors(data: PredictionsFile): { count: number; pairs: Pair[] } {
  const { classes, models } = data;
  const at = (digits: string, i: number) => classes[Number(digits[i])]!;
  const wrong = (m: Mistake, model: ModelName) => m.predicted[model] !== m.actual;
  const pairs = new Map<string, Pair>();
  let count = 0;

  for (let i = 0; i < data.ids.length; i++) {
    const actual = at(data.actual, i);
    const m: Mistake = {
      file: `${actual}_${data.ids[i]}.jpg`,
      actual,
      predicted: { ResNet18: at(models.ResNet18.predicted, i), MobileNetV2: at(models.MobileNetV2.predicted, i) },
      confidence: { ResNet18: models.ResNet18.confidence[i]! / 1000, MobileNetV2: models.MobileNetV2.confidence[i]! / 1000 },
    };
    const missed = MODELS.filter((model) => wrong(m, model));
    if (missed.length === 0) continue;
    count += 1;
    for (const model of missed) {
      const names = [m.actual, m.predicted[model]].sort() as [string, string];
      const key = names.join("-");
      const pair = pairs.get(key) ?? { key, classes: names, count: { ResNet18: 0, MobileNetV2: 0 }, mistakes: [] };
      pair.count[model] += 1;
      if (!pair.mistakes.includes(m)) pair.mistakes.push(m);
      pairs.set(key, pair);
    }
  }

  // Yang mengecoh kedua model lebih dulu, lalu yang paling yakin. Urutan ini juga dipakai tools/error_images.py.
  const weight = (m: Mistake) => MODELS.reduce((sum, model) => sum + (wrong(m, model) ? 1 + m.confidence[model] : 0), 0);
  const sorted = [...pairs.values()].sort(
    (a, b) => b.count.ResNet18 + b.count.MobileNetV2 - (a.count.ResNet18 + a.count.MobileNetV2),
  );
  for (const p of sorted) p.mistakes.sort((a, b) => weight(b) - weight(a));
  return { count, pairs: sorted };
}

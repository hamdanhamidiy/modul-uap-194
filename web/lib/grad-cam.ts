type Rgb = readonly [number, number, number];

// Biru ke merah dengan urutan terang yang lazim pada visualisasi Grad-CAM.
const STOPS: Rgb[] = [
  [70, 107, 227],
  [40, 187, 236],
  [49, 242, 153],
  [162, 252, 60],
  [237, 208, 58],
  [251, 128, 34],
  [210, 49, 5],
];

export const CAM_GRADIENT = `linear-gradient(90deg, ${STOPS.map((c) => `rgb(${c.join(" ")})`).join(", ")})`;

function color(value: number): Rgb {
  const at = Math.min(Math.max(value, 0), 1) * (STOPS.length - 1);
  const i = Math.min(Math.floor(at), STOPS.length - 2);
  const a = STOPS[i]!;
  const b = STOPS[i + 1]!;
  const t = at - i;
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

/** ReLU lalu skala ke 0..1. Mengembalikan null bila tidak ada bukti positif untuk kelas itu. */
export function normalizeCam(map: number[]): number[] | null {
  const max = Math.max(0, ...map);
  return max > 0 ? map.map((v) => Math.max(0, v) / max) : null;
}

/** Perbesar peta secara bilinear (align_corners=False) dan warnai ke kanvas. */
export function drawHeatmap(canvas: HTMLCanvasElement, map: number[]) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const { width, height } = canvas;
  ctx.clearRect(0, 0, width, height);
  const values = normalizeCam(map);
  if (!values) return;

  const side = Math.sqrt(values.length);
  const axis = (i: number, size: number) => {
    const at = Math.min(Math.max(((i + 0.5) * side) / size - 0.5, 0), side - 1);
    const low = Math.floor(at);
    return { low, high: Math.min(low + 1, side - 1), t: at - low };
  };
  const image = ctx.createImageData(width, height);
  for (let y = 0; y < height; y++) {
    const v = axis(y, height);
    for (let x = 0; x < width; x++) {
      const h = axis(x, width);
      const top = values[v.low * side + h.low]! * (1 - h.t) + values[v.low * side + h.high]! * h.t;
      const bottom = values[v.high * side + h.low]! * (1 - h.t) + values[v.high * side + h.high]! * h.t;
      image.data.set([...color(top * (1 - v.t) + bottom * v.t), 255], (y * width + x) * 4);
    }
  }
  ctx.putImageData(image, 0, 0);
}

/** Titik dukungan terkuat dalam koordinat 0..1 citra. */
export function peakPoint(map: number[]): [number, number] | null {
  const values = normalizeCam(map);
  if (!values) return null;
  const side = Math.sqrt(values.length);
  const at = values.indexOf(1);
  return [((at % side) + 0.5) / side, (Math.floor(at / side) + 0.5) / side];
}

/** Letak dukungan terkuat dalam kata, untuk keterangan dan pembaca layar. */
export function peakPosition(map: number[]): string | null {
  const values = normalizeCam(map);
  if (!values) return null;
  const side = Math.sqrt(values.length);
  const at = values.indexOf(1);
  const third = (i: number) => Math.min(2, Math.floor(((i + 0.5) / side) * 3));
  const column = ["kiri", "tengah", "kanan"][third(at % side)]!;
  const row = ["atas", "tengah", "bawah"][third(Math.floor(at / side))]!;
  if (row === "tengah") return column === "tengah" ? "tengah" : `sisi ${column}`;
  return column === "tengah" ? `sisi ${row}` : `${column} ${row}`;
}

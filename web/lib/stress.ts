import { clamp01 } from "./animation";

export interface Stress {
  /** Tutupan awan, 0..100 persen. */
  cloud: number;
  /** Berapa kali satu piksel diperbesar: 1, 2, 4, atau 8. */
  coarse: number;
  /** Perubahan cahaya, -60..60 persen. */
  light: number;
  /** Putaran searah jarum jam dalam seperempat putaran. */
  turn: number;
}

export const CALM: Stress = { cloud: 0, coarse: 1, light: 0, turn: 0 };

/** Sisi citra uji. Petak EuroSAT tetap 64 piksel; unggahan besar diperkecil supaya hitungannya ringan. */
export const stressSide = (width: number, height: number): number => Math.min(256, Math.max(width, height));

/** Gambar citra dengan gangguan pada kanvas. cloud adalah tekstur abu-abu yang bisa diulang. */
export function drawStress(
  canvas: HTMLCanvasElement,
  image: CanvasImageSource,
  cloud: ImageData | null,
  side: number,
  { cloud: cover, coarse, light, turn }: Stress,
): void {
  canvas.width = side;
  canvas.height = side;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return;
  const small = Math.max(4, Math.round(side / coarse));

  ctx.translate(side / 2, side / 2);
  ctx.rotate((turn * Math.PI) / 2);
  ctx.translate(-side / 2, -side / 2);
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(image, 0, 0, side, side);
  ctx.setTransform(1, 0, 0, 1, 0, 0);

  const pixels = ctx.getImageData(0, 0, side, side);
  const { data } = pixels;
  if (coarse > 1) average(data, side, small);
  const gain = 1 + light / 100;
  const threshold = 1 - cover / 100;
  for (let y = 0; y < side; y++) {
    for (let x = 0; x < side; x++) {
      const i = (y * side + x) * 4;
      let veil = 0;
      if (cloud && cover > 0) {
        const u = Math.floor((x / side) * 300 + 40) % cloud.width;
        const v = Math.floor((y / side) * 300 + 90) % cloud.height;
        veil = clamp01((cloud.data[(v * cloud.width + u) * 4]! / 255 - threshold) / 0.22 + 0.25 * (cover / 100)) * 0.94;
      }
      for (let c = 0; c < 3; c++) {
        const lit = Math.min(255, data[i + c]! * gain);
        data[i + c] = lit + (244 - lit) * veil;
      }
    }
  }
  ctx.putImageData(pixels, 0, 0);
}

/** Rata-ratakan warna per blok, seperti sensor dengan piksel yang lebih besar. */
function average(data: Uint8ClampedArray, side: number, blocks: number): void {
  const edge = (i: number) => Math.round((i * side) / blocks);
  for (let by = 0; by < blocks; by++) {
    for (let bx = 0; bx < blocks; bx++) {
      const sum = [0, 0, 0];
      const count = (edge(by + 1) - edge(by)) * (edge(bx + 1) - edge(bx));
      const each = (visit: (i: number) => void) => {
        for (let y = edge(by); y < edge(by + 1); y++) {
          for (let x = edge(bx); x < edge(bx + 1); x++) visit((y * side + x) * 4);
        }
      };
      each((i) => sum.forEach((_, c) => (sum[c]! += data[i + c]!)));
      each((i) => sum.forEach((total, c) => (data[i + c] = total / count)));
    }
  }
}

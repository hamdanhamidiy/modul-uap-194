import { clamp01 } from "./animation";

/** Lebar satu petak transisi dalam piksel CSS. Shader pembuka memakai rumus yang sama. */
export const tileSize = (width: number): number => Math.max(56, Math.ceil(width / 12));

/** Satu petak terdiri atas 4 × 4 piksel yang menyala menurut urutan Bayer, sehingga selalu tersebar rata. */
const SUB = 4;
const bayer = (x: number, y: number): number => {
  const mixed = x ^ y;
  return (((mixed & 1) << 3) | ((y & 1) << 2) | (mixed & 2) | ((y & 2) >> 1)) / 16;
};

/**
 * Gambar petak yang terisi piksel demi piksel, diagonal dari kiri bawah, atau dari kanan atas bila reverse.
 * progress 0 berarti kosong dan 1 berarti layar tertutup penuh. Dengan shrink, pikselnya justru menghilang.
 */
export function drawTiles(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  progress: number,
  color: string,
  { reverse = false, shrink = false } = {},
): void {
  const size = tileSize(width);
  const cols = Math.ceil(width / size);
  const rows = Math.ceil(height / size);
  const soft = 5;
  const front = progress * (cols + rows - 2 + soft);
  const edge = (i: number) => Math.round((i * size) / SUB);
  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = color;
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const step = reverse ? cols - 1 - x + y : x + (rows - 1 - y);
      const grown = clamp01((front - step) / soft);
      const share = shrink ? 1 - grown : grown;
      if (share <= 0) continue;
      if (share >= 1) {
        ctx.fillRect(x * size, y * size, size, size);
        continue;
      }
      for (let j = 0; j < SUB; j++) {
        for (let i = 0; i < SUB; i++) {
          if (bayer(i, j) >= share) continue;
          ctx.fillRect(x * size + edge(i), y * size + edge(j), edge(i + 1) - edge(i), edge(j + 1) - edge(j));
        }
      }
    }
  }
}

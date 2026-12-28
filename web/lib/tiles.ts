import { clamp01 } from "./animation";

/** Lebar satu petak transisi dalam piksel CSS. Shader pembuka memakai rumus yang sama. */
export const tileSize = (width: number): number => Math.max(56, Math.ceil(width / 12));

/**
 * Gambar petak yang tumbuh diagonal dari kiri bawah, atau dari kanan atas bila reverse.
 * progress 0 berarti kosong dan 1 berarti layar tertutup penuh. Dengan shrink, petak justru menyusut.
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
  const soft = 4;
  const front = progress * (cols + rows - 2 + soft);
  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = color;
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const step = reverse ? cols - 1 - x + y : x + (rows - 1 - y);
      const grown = clamp01((front - step) / soft);
      const share = shrink ? 1 - grown : grown;
      if (share <= 0) continue;
      // Tepi petak dibulatkan ke piksel supaya tidak ada garis tipis di antaranya.
      const gap = Math.round((size * (1 - share)) / 2);
      ctx.fillRect(x * size + gap, y * size + gap, size - 2 * gap, size - 2 * gap);
    }
  }
}

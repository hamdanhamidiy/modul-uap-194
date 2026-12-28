"use client";

import { useEffect, useRef } from "react";
import { clamp01, easeInOut, prefersReducedMotion, registerWipe } from "@/lib/animation";
import { drawTiles } from "@/lib/tiles";

const COVER_MS = 400;
const REVEAL_MS = 460;

/** Petak satelit yang menutup layar saat pengunjung melompat jauh, lalu membuka di bagian tujuan. */
export function TileWipe() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx || prefersReducedMotion()) return;
    let raf = 0;
    let pending: (() => void) | null = null;

    registerWipe((color, upward, onCovered) => {
      const running = pending !== null;
      pending = onCovered;
      // Klik kedua sebelum layar tertutup cukup mengganti tujuannya.
      if (running) return;

      cancelAnimationFrame(raf);
      const width = (canvas.width = window.innerWidth);
      const height = (canvas.height = window.innerHeight);
      canvas.style.visibility = "visible";
      let start = 0;
      let landed = 0;

      const tick = (now: number) => {
        start ||= now;
        if (pending) {
          const t = clamp01((now - start) / COVER_MS);
          drawTiles(ctx, width, height, easeInOut(t), color, { reverse: upward });
          if (t === 1) {
            pending();
            pending = null;
          }
        } else if (landed < 2) {
          // Beri bagian tujuan dua frame untuk digambar sebelum petaknya dibuka.
          landed += 1;
          start = now;
        } else {
          const t = clamp01((now - start) / REVEAL_MS);
          drawTiles(ctx, width, height, easeInOut(t), color, { reverse: upward, shrink: true });
          if (t === 1) {
            canvas.style.visibility = "hidden";
            return;
          }
        }
        raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    });

    return () => {
      cancelAnimationFrame(raf);
      registerWipe(null);
    };
  }, []);

  return (
    <canvas
      ref={ref}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[70] h-full w-full"
      style={{ visibility: "hidden" }}
    />
  );
}

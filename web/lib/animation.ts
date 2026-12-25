import type Lenis from "lenis";

let lenisInstance: Lenis | null = null;

export function registerLenis(instance: Lenis | null): void {
  lenisInstance = instance;
}

export function prefersReducedMotion(): boolean {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function scrollToTarget(target: string | number | HTMLElement, offset = 0): void {
  if (typeof window === "undefined") return;
  const reduced = prefersReducedMotion();
  const element = typeof target === "string" ? document.querySelector<HTMLElement>(target) : target;
  if (element === null) return;

  if (lenisInstance && !reduced) {
    // Jarak jauh tidak dibuat ikut lama, supaya adegan pembuka tidak terasa menahan pengguna.
    lenisInstance.scrollTo(element, { offset, duration: 1.15, easing: (t) => 1 - Math.pow(1 - t, 4) });
    return;
  }

  const top = typeof element === "number" ? element : element.getBoundingClientRect().top + window.scrollY + offset;
  window.scrollTo({ top, behavior: reduced ? "auto" : "smooth" });
}

export const clamp01 = (value: number): number => Math.min(1, Math.max(0, value));

/** Posisi value di antara from dan to, dijepit ke 0..1. */
export const progress = (value: number, from: number, to: number): number => clamp01((value - from) / (to - from));

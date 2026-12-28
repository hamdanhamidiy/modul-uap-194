import type Lenis from "lenis";

/** Menutup layar dengan petak, memanggil onCovered saat tertutup, lalu membukanya lagi. */
type Wipe = (color: string, upward: boolean, onCovered: () => void) => void;

let lenisInstance: Lenis | null = null;
let wipe: Wipe | null = null;

export function registerLenis(instance: Lenis | null): void {
  lenisInstance = instance;
}

export function registerWipe(run: Wipe | null): void {
  wipe = run;
}

export function prefersReducedMotion(): boolean {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** Pelan, cepat, pelan. */
export const easeInOut = (t: number): number => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(2 - 2 * t, 3) / 2);

// Lebih jauh dari ini, isi halaman hanya akan lewat sebagai kelebatan, jadi layar ditutup petak satelit.
const FAR = 3;

export function scrollToTarget(target: string | number | HTMLElement, offset = 0): void {
  if (typeof window === "undefined") return;
  const element = typeof target === "string" ? document.querySelector<HTMLElement>(target) : target;
  if (element === null) return;
  const position = () =>
    typeof element === "number" ? element : element.getBoundingClientRect().top + window.scrollY + offset;
  const top = position();

  if (!lenisInstance || prefersReducedMotion()) {
    window.scrollTo({ top, behavior: "auto" });
    return;
  }

  const lenis = lenisInstance;
  const screens = Math.abs(top - window.scrollY) / window.innerHeight;
  if (screens > FAR && wipe) {
    const section = typeof element === "number" ? null : element.closest("section");
    const color = section ? getComputedStyle(section).backgroundColor : "#071e33";
    wipe(color, top < window.scrollY, () => lenis.scrollTo(position(), { immediate: true, force: true }));
    return;
  }

  // Durasi mengikuti jarak: 0,9 detik untuk yang dekat sampai 1,8 detik untuk yang jauh.
  lenis.scrollTo(top, { duration: Math.min(1.8, 0.9 + 0.36 * screens), easing: easeInOut });
}

export const clamp01 = (value: number): number => Math.min(1, Math.max(0, value));

/** Posisi value di antara from dan to, dijepit ke 0..1. */
export const progress = (value: number, from: number, to: number): number => clamp01((value - from) / (to - from));

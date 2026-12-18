import type Lenis from "lenis";

export const EDITORIAL_EASE = "cubic-bezier(0.22, 1, 0.36, 1)";

let lenisInstance: Lenis | null = null;

export function registerLenis(instance: Lenis | null): void {
  lenisInstance = instance;
}

export function scrollToTarget(target: string | number | HTMLElement, offset = -72): void {
  if (typeof window === "undefined") return;
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  if (lenisInstance && !reduced) {
    lenisInstance.scrollTo(target, {
      offset,
      duration: 1.05,
      easing: (t) => 1 - Math.pow(1 - t, 3),
    });
    return;
  }

  if (typeof target === "number") {
    window.scrollTo({ top: target, behavior: reduced ? "auto" : "smooth" });
    return;
  }

  const element = typeof target === "string" ? document.querySelector<HTMLElement>(target) : target;
  if (!element) return;
  element.scrollIntoView({
    behavior: reduced ? "auto" : "smooth",
    block: "start",
  });
}

"use client";

import { useEffect } from "react";
import Lenis from "lenis";
import { prefersReducedMotion, registerLenis } from "@/lib/animation";

export function SmoothScroll() {
  useEffect(() => {
    if (prefersReducedMotion()) return;

    const lenis = new Lenis({ autoRaf: true, lerp: 0.12, smoothWheel: true, syncTouch: false });
    registerLenis(lenis);

    return () => {
      registerLenis(null);
      lenis.destroy();
    };
  }, []);

  return null;
}

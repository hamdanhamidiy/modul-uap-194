"use client";

import { useEffect, useRef } from "react";
import { prefersReducedMotion } from "@/lib/animation";
import styles from "./reticle.module.css";

const HOT = "a, button:not(:disabled), summary, [data-bidik]";
const FREE = 13;
const PAD = 7;
const PULL = 5;

type Box = [left: number, top: number, right: number, bottom: number];

/**
 * Bingkai bidik satelit yang mengikuti kursor dan mengunci tombol yang disentuh.
 * Kursor asli tetap ada. Hanya transform yang berubah, dan loop berhenti begitu bingkai diam.
 */
export function Reticle() {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = ref.current;
    if (!root || prefersReducedMotion() || !window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    const corners = [...root.children] as HTMLElement[];
    const mouse = { x: 0, y: 0 };
    let box: Box | null = null;
    let target: HTMLElement | null = null;
    let pressed = false;
    let raf = 0;
    let last = 0;

    const release = () => {
      target?.style.removeProperty("--pull-x");
      target?.style.removeProperty("--pull-y");
    };

    const goal = (): Box => {
      if (target && !target.isConnected) target = null;
      if (!target) return [mouse.x - FREE, mouse.y - FREE, mouse.x + FREE, mouse.y + FREE];
      const r = target.getBoundingClientRect();
      const pad = pressed ? 2 : PAD;
      return [r.left - pad, r.top - pad, r.right + pad, r.bottom + pad];
    };

    const frame = (now: number) => {
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60;
      last = now;
      const to = goal();
      box ??= to;
      const ease = 1 - Math.exp(-dt * (target ? 17 : 26));
      let rest = 0;
      for (let i = 0; i < 4; i++) {
        const gap = to[i]! - box[i]!;
        rest = Math.max(rest, Math.abs(gap));
        box[i] = box[i]! + gap * ease;
      }
      const [l, t, r, b] = box;
      const at = [
        [l, t],
        [r, t],
        [r, b],
        [l, b],
      ];
      corners.forEach((corner, i) => {
        corner.style.transform = `translate3d(${at[i]![0]}px, ${at[i]![1]}px, 0) rotate(${i * 90}deg)`;
      });
      if (rest > 0.15) raf = requestAnimationFrame(frame);
      else {
        raf = 0;
        last = 0;
      }
    };
    const wake = () => {
      if (!raf) raf = requestAnimationFrame(frame);
    };

    const move = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      mouse.x = event.clientX;
      mouse.y = event.clientY;
      const under = event.target as Element;
      const next = under.closest<HTMLElement>(HOT);
      if (next !== target) {
        release();
        target = next;
        root.dataset.locked = String(next !== null);
      }
      root.dataset.tone = under.closest<HTMLElement>("[data-tone]")?.dataset.tone ?? "light";
      root.dataset.on = "true";
      if (target?.classList.contains("btn")) {
        // Tombol utama ikut tertarik beberapa piksel ke arah kursor.
        const r = target.getBoundingClientRect();
        const pull = (at: number, from: number, size: number) =>
          `${(Math.max(-1, Math.min(1, (at - from - size / 2) / (size / 2))) * PULL).toFixed(1)}px`;
        target.style.setProperty("--pull-x", pull(mouse.x, r.left, r.width));
        target.style.setProperty("--pull-y", pull(mouse.y, r.top, r.height));
      }
      wake();
    };
    const press = (event: PointerEvent) => {
      pressed = event.type === "pointerdown";
      wake();
    };
    const leave = () => {
      release();
      target = null;
      root.dataset.on = "false";
    };

    window.addEventListener("pointermove", move, { passive: true });
    window.addEventListener("pointerdown", press, { passive: true });
    window.addEventListener("pointerup", press, { passive: true });
    window.addEventListener("scroll", wake, { passive: true });
    document.documentElement.addEventListener("pointerleave", leave);
    return () => {
      cancelAnimationFrame(raf);
      release();
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerdown", press);
      window.removeEventListener("pointerup", press);
      window.removeEventListener("scroll", wake);
      document.documentElement.removeEventListener("pointerleave", leave);
    };
  }, []);

  return (
    <div ref={ref} className={styles.reticle} data-on="false" aria-hidden="true">
      <span />
      <span />
      <span />
      <span />
    </div>
  );
}

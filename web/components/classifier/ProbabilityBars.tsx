"use client";

import { useEffect, useRef } from "react";
import gsap from "gsap";
import { formatProbability, getClassGloss, type TopEntry } from "@/lib/eurosat";
import { useReducedMotion } from "@/hooks/useReducedMotion";

interface ProbabilityBarsProps {
  entries: TopEntry[];
  animationKey: number;
}

export function ProbabilityBars({ entries, animationKey }: ProbabilityBarsProps) {
  const reducedMotion = useReducedMotion();
  const listRef = useRef<HTMLOListElement | null>(null);

  useEffect(() => {
    if (reducedMotion || !listRef.current) return;
    const bars = listRef.current.querySelectorAll<HTMLElement>("[data-prob-fill]");
    if (bars.length === 0) return;

    const ctx = gsap.context(() => {
      gsap.fromTo(
        bars,
        { scaleX: 0 },
        {
          scaleX: (_, el) => {
            const val = Number((el as HTMLElement).dataset.value ?? "0");
            return Math.min(Math.max(val, 0), 1);
          },
          duration: 0.72,
          stagger: 0.06,
          ease: "power3.out",
          transformOrigin: "left center",
        },
      );
    }, listRef);

    return () => ctx.revert();
  }, [animationKey, reducedMotion]);

  return (
    <ol ref={listRef} className="space-y-3.5" aria-label="Tiga kelas dengan probabilitas tertinggi">
      {entries.map((entry, idx) => {
        const clamped = Math.min(Math.max(entry.probability, 0), 1);
        const isTop = idx === 0;
        return (
          <li key={entry.className}>
            <div className="flex items-baseline justify-between gap-2 text-[14px]">
              <div className="min-w-0 truncate">
                <span className={isTop ? "font-medium text-ink" : "text-ink/80"}>
                  {entry.className}
                </span>
                <span className="ml-1.5 text-[12px] text-secondary">
                  {getClassGloss(entry.className)}
                </span>
              </div>
              <span className="shrink-0 font-mono text-[13px] tabular-nums text-ink">
                {formatProbability(entry.probability)}
              </span>
            </div>

            <div
              aria-hidden="true"
              className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-subtle"
            >
              <div
                data-prob-fill=""
                data-value={clamped}
                style={{ transform: `scaleX(${clamped})` }}
                className={`h-full w-full origin-left rounded-full ${
                  isTop ? "bg-accent" : "bg-ink/25"
                }`}
              />
            </div>
          </li>
        );
      })}
    </ol>
  );
}

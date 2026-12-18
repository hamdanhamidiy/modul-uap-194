"use client";

import { useEffect, useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { ArrowUpRight } from "lucide-react";
import type { SampleItem } from "@/lib/types";
import { resolveApiUrl } from "@/lib/api";
import { useReducedMotion } from "@/hooks/useReducedMotion";

interface SatelliteGalleryProps {
  samples: SampleItem[];
  activeSampleId?: string;
  onSelectSample: (sample: SampleItem) => void;
}

const SAMPLE_DESCRIPTIONS: Record<string, { english: string; detail: string; tone: string }> = {
  forest: {
    english: "Forest",
    detail: "Kanopi hutan lebat bertekstur homogen",
    tone: "bg-[#1A3327]",
  },
  residential: {
    english: "Residential",
    detail: "Pola atap permukiman dan jaringan jalan padat",
    tone: "bg-[#2C2826]",
  },
  sealake: {
    english: "SeaLake",
    detail: "Permukaan perairan luas dengan reflektansi rendah",
    tone: "bg-[#162838]",
  },
};

export function SatelliteGallery({
  samples,
  activeSampleId,
  onSelectSample,
}: SatelliteGalleryProps) {
  const reducedMotion = useReducedMotion();
  const trackRef = useRef<HTMLDivElement | null>(null);
  const cardRefs = useRef<Array<HTMLDivElement | null>>([]);
  const isDragRef = useRef(false);
  const dragStartXRef = useRef(0);
  const scrollStartLeftRef = useRef(0);

  // Subtle differential depth movement on desktop scroll
  useEffect(() => {
    if (reducedMotion) return;
    gsap.registerPlugin(ScrollTrigger);

    const mm = gsap.matchMedia();
    mm.add("(min-width: 1024px)", () => {
      const cards = cardRefs.current.filter(Boolean) as HTMLDivElement[];
      if (cards.length === 0 || !trackRef.current) return;

      const speeds = [14, -10, 18];
      const tweens = cards.map((card, idx) =>
        gsap.fromTo(
          card,
          { y: speeds[idx] ?? 0 },
          {
            y: -(speeds[idx] ?? 0),
            ease: "none",
            scrollTrigger: {
              trigger: trackRef.current,
              start: "top bottom",
              end: "bottom top",
              scrub: 0.4,
            },
          },
        ),
      );

      return () => {
        tweens.forEach((tw) => tw.kill());
      };
    });

    return () => mm.revert();
  }, [reducedMotion, samples.length]);

  const onPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.pointerType === "touch") return;
    const el = trackRef.current;
    if (!el || el.scrollWidth <= el.clientWidth) return;
    isDragRef.current = true;
    dragStartXRef.current = event.clientX;
    scrollStartLeftRef.current = el.scrollLeft;
  };

  const onPointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragRef.current || !trackRef.current) return;
    const dx = event.clientX - dragStartXRef.current;
    trackRef.current.scrollLeft = scrollStartLeftRef.current - dx;
  };

  const onPointerUp = () => {
    isDragRef.current = false;
  };

  return (
    <div
      ref={trackRef}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerLeave={onPointerUp}
      className="no-scrollbar -mx-5 flex snap-x snap-mandatory gap-5 overflow-x-auto px-5 pb-4 pt-2 md:mx-0 md:grid md:grid-cols-3 md:gap-6 md:overflow-visible md:px-0 lg:gap-8"
      role="group"
      aria-label="Galeri sampel asli EuroSAT"
    >
      {samples.slice(0, 3).map((sample, idx) => {
        const meta = SAMPLE_DESCRIPTIONS[sample.id] ?? {
          english: sample.label,
          detail: "Sampel citra satelit EuroSAT RGB",
          tone: "bg-ink",
        };
        const isActive = activeSampleId === sample.id;

        return (
          <div
            key={sample.id}
            ref={(el) => {
              cardRefs.current[idx] = el;
            }}
            className="w-[78vw] max-w-[340px] shrink-0 snap-start md:w-auto md:max-w-none"
          >
            <button
              type="button"
              onClick={() => onSelectSample(sample)}
              aria-label={`Pilih sampel EuroSAT ${sample.label} (${meta.english}) untuk klasifikasi`}
              aria-pressed={isActive}
              className={`group block w-full text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent`}
            >
              {/* Curated exhibition-grade presentation mat for authentic 64x64 EuroSAT patch */}
              <div
                className={`relative aspect-[4/3] w-full overflow-hidden rounded-2xl transition-[box-shadow,transform] duration-[380ms] ease-editorial ${meta.tone} ${
                  isActive ? "ring-2 ring-accent ring-offset-2 ring-offset-canvas" : ""
                }`}
              >
                {/* Authentic 64x64 EuroSAT patch presented cleanly inside optical frame */}
                <div className="flex h-full w-full items-center justify-center p-6 sm:p-8">
                  <div className="relative aspect-square h-full max-h-[210px] overflow-hidden rounded-lg shadow-[0_14px_34px_rgba(0,0,0,0.38)] ring-1 ring-white/15">
                    <img
                      src={resolveApiUrl(sample.url)}
                      alt={`Citra satelit EuroSAT kategori ${sample.label}`}
                      width={sample.width}
                      height={sample.height}
                      className="eurosat-sample-pixel h-full w-full object-cover transition-transform duration-[420ms] ease-editorial group-hover:scale-105"
                    />
                  </div>
                </div>

                {/* Minimal top-left dataset authenticity tag */}
                <div className="pointer-events-none absolute left-4 top-4 flex items-center gap-2">
                  <span className="rounded-full bg-black/45 px-2.5 py-1 font-mono text-[11px] text-white/90 backdrop-blur-[4px]">
                    {sample.width} × {sample.height} px
                  </span>
                  {isActive ? (
                    <span className="rounded-full bg-accent px-2.5 py-1 text-[11px] font-medium text-white">
                      Terpilih
                    </span>
                  ) : null}
                </div>

                {/* Hover action arrow indicator */}
                <div className="pointer-events-none absolute bottom-4 right-4 flex h-9 w-9 items-center justify-center rounded-full bg-white text-ink opacity-90 shadow-sm transition-[transform,opacity] duration-[350ms] ease-editorial group-hover:scale-105 group-hover:opacity-100">
                  <ArrowUpRight className="h-4 w-4 transition-transform duration-300 ease-editorial group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
                </div>
              </div>

              {/* Clean minimal caption beneath image */}
              <div className="mt-3.5 flex items-baseline justify-between gap-3">
                <div>
                  <p className="text-[18px] font-medium tracking-[-0.025em] text-ink transition-colors duration-200 group-hover:text-accent">
                    {sample.label}
                  </p>
                  <p className="mt-0.5 text-[14px] text-secondary">{meta.detail}</p>
                </div>
                <span className="shrink-0 font-mono text-[12px] text-secondary">
                  {meta.english}
                </span>
              </div>
            </button>
          </div>
        );
      })}
    </div>
  );
}

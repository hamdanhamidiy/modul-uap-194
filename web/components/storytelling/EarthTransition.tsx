"use client";

import { useEffect, useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import type { SampleItem } from "@/lib/types";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { SatelliteGallery } from "./SatelliteGallery";

interface EarthTransitionProps {
  samples: SampleItem[];
  activeSampleId?: string;
  onSelectSample: (sample: SampleItem) => void;
}

const LAND_COVER_CATEGORIES = [
  "Hutan",
  "Permukiman",
  "Sungai",
  "Kawasan industri",
  "Laut dan danau",
  "Pertanian semusim",
  "Vegetasi herba",
  "Jalan raya",
  "Padang rumput",
  "Pertanian tahunan",
];

export function EarthTransition({
  samples,
  activeSampleId,
  onSelectSample,
}: EarthTransitionProps) {
  const reducedMotion = useReducedMotion();
  const wrapperRef = useRef<HTMLElement | null>(null);
  const frameRef = useRef<HTMLDivElement | null>(null);
  const imageRef = useRef<HTMLImageElement | null>(null);
  const reticleRef = useRef<HTMLDivElement | null>(null);
  const headingRef = useRef<HTMLHeadingElement | null>(null);

  useEffect(() => {
    if (reducedMotion) return;
    gsap.registerPlugin(ScrollTrigger);

    const ctx = gsap.context(() => {
      const mm = gsap.matchMedia();

      // Scene 02 — Optical mask reveal from orbital frame to full satellite landscape
      mm.add("(min-width: 768px)", () => {
        if (frameRef.current && imageRef.current) {
          const tl = gsap.timeline({
            defaults: { ease: "none" },
            scrollTrigger: {
              trigger: frameRef.current,
              start: "top 86%",
              end: "top 22%",
              scrub: 0.4,
            },
          });

          tl.fromTo(
            frameRef.current,
            { clipPath: "inset(9% 11% 9% 11% round 28px)" },
            { clipPath: "inset(0% 0% 0% 0% round 20px)" },
            0,
          );
          tl.fromTo(imageRef.current, { scale: 1.12 }, { scale: 1.0 }, 0);
          if (reticleRef.current) {
            tl.fromTo(reticleRef.current, { opacity: 1, scale: 0.94 }, { opacity: 0.35, scale: 1 }, 0);
          }
        }
      });

      // Scene 03 — Subtle heading entrance
      if (headingRef.current) {
        gsap.from(headingRef.current, {
          y: 24,
          opacity: 0,
          duration: 0.7,
          ease: "power3.out",
          clearProps: "transform,opacity",
          scrollTrigger: {
            trigger: headingRef.current,
            start: "top 84%",
            once: true,
          },
        });
      }
    }, wrapperRef);

    return () => ctx.revert();
  }, [reducedMotion]);

  return (
    <section
      ref={wrapperRef}
      aria-labelledby="land-cover-heading"
      className="bg-canvas py-10 md:py-16 lg:py-20"
    >
      <div className="mx-auto max-w-editorial px-5 md:px-[5vw] lg:px-[6vw]">
        {/* SCENE 02 — SATELLITE VIEW (Illustrative high-resolution optical landscape) */}
        <div className="relative">
          <div
            ref={frameRef}
            className="relative aspect-[16/10] w-full overflow-hidden rounded-[20px] bg-subtle sm:aspect-[16/9] lg:aspect-[21/10]"
          >
            <img
              ref={imageRef}
              src="/images/satellite-editorial-landscape.webp"
              alt="Citra lanskap satelit ilustratif menampilkan hutan, lahan pertanian, sungai, permukiman, dan pesisir"
              width={1344}
              height={756}
              loading="eager"
              className="h-full w-full object-cover"
            />

            {/* Subtle optical selection frame overlay */}
            <div
              ref={reticleRef}
              aria-hidden="true"
              className="pointer-events-none absolute inset-6 rounded-xl border border-white/35 md:inset-10"
            >
              <span className="absolute -left-px -top-px h-5 w-5 border-l-2 border-t-2 border-white/85" />
              <span className="absolute -right-px -top-px h-5 w-5 border-r-2 border-t-2 border-white/85" />
              <span className="absolute -bottom-px -left-px h-5 w-5 border-b-2 border-l-2 border-white/85" />
              <span className="absolute -bottom-px -right-px h-5 w-5 border-b-2 border-r-2 border-white/85" />
            </div>

            <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/55 via-black/15 to-transparent px-5 pb-4 pt-12 md:px-8 md:pb-6">
              <div className="flex flex-wrap items-end justify-between gap-2 text-white">
                <p className="text-[14px] font-medium tracking-[-0.01em] text-white/95 sm:text-[15px]">
                  Dari skala planet menuju detail tutupan lahan
                </p>
                <p className="font-mono text-[11px] text-white/75">
                  Lanskap satelit ilustratif · Bukan sampel uji dataset
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* SCENE 03 — LAND COVER & CURATED EUROSAT SAMPLE GALLERY */}
        <div className="mt-16 md:mt-24 lg:mt-28">
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-end">
            <div className="lg:col-span-6">
              <h2
                id="land-cover-heading"
                ref={headingRef}
                className="text-balance text-[clamp(36px,4.6vw,72px)] font-semibold leading-[1.03] tracking-[-0.05em] text-ink"
              >
                Satu citra.
                <br />
                <span className="text-secondary">Sepuluh kemungkinan.</span>
              </h2>
            </div>

            <div className="lg:col-span-6 lg:pb-1">
              <p className="max-w-[50ch] text-[16px] leading-[1.55] text-secondary sm:text-[18px]">
                Dataset EuroSAT RGB memetakan permukaan bumi ke dalam sepuluh kelas tutupan lahan.
                Pilih salah satu sampel asli di bawah untuk langsung mengujinya pada kedua model.
              </p>

              {/* Real EuroSAT 10-class overview */}
              <ul
                className="mt-5 flex flex-wrap gap-1.5"
                aria-label="Sepuluh kategori tutupan lahan EuroSAT"
              >
                {LAND_COVER_CATEGORIES.map((category) => (
                  <li
                    key={category}
                    className="rounded-full border border-border bg-surface px-3 py-1 text-[13px] text-ink/85"
                  >
                    {category}
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="mt-10 md:mt-12">
            <SatelliteGallery
              samples={samples}
              activeSampleId={activeSampleId}
              onSelectSample={onSelectSample}
            />
          </div>
        </div>
      </div>
    </section>
  );
}

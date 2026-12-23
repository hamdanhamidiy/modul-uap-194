"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { scrollToTarget } from "@/lib/animation";
import { EarthFallback } from "./EarthFallback";

const EarthCanvas = dynamic(
  () => import("./EarthCanvas").then((mod) => mod.EarthCanvas),
  {
    ssr: false,
    loading: () => <EarthFallback />,
  },
);

export function Hero() {
  const reducedMotion = useReducedMotion();
  const sectionRef = useRef<HTMLElement | null>(null);
  const copyColRef = useRef<HTMLDivElement | null>(null);
  const supportRef = useRef<HTMLParagraphElement | null>(null);
  const earthWrapRef = useRef<HTMLDivElement | null>(null);
  const line1Ref = useRef<HTMLSpanElement | null>(null);
  const line2Ref = useRef<HTMLSpanElement | null>(null);
  const scrollProgressRef = useRef(0);

  useEffect(() => {
    if (reducedMotion) return;
    gsap.registerPlugin(ScrollTrigger);

    let ctxCleanup = () => {};
    const ctx = gsap.context(() => {
      // Masked line-by-line headline entrance
      const lines = [line1Ref.current, line2Ref.current].filter(Boolean);
      if (lines.length > 0) {
        gsap.from(lines, {
          yPercent: 105, rotationX: -68, transformPerspective: 920, transformOrigin: "50% 100%",
          opacity: 0,
          duration: 0.82,
          stagger: 0.12,
          ease: "power4.out",
          clearProps: "transform,opacity",
        });
      }

      // Earth entrance from right: scale 0.88 -> 1, opacity 0 -> 1, 1.4s power3.out
      if (earthWrapRef.current) {
        gsap.fromTo(
          earthWrapRef.current,
          { x: 40, scale: 0.88, opacity: 0 },
          {
            x: 0,
            scale: 1,
            opacity: 1,
            duration: 1.4,
            ease: "power3.out",
            clearProps: "x,opacity",
          },
        );
      }

      // The landscape opens in five aligned strips, then resolves into the original image.
      const landscape = sectionRef.current?.nextElementSibling?.querySelector("img");
      const frame = landscape?.parentElement;
      const blades = document.querySelectorAll("#beranda .orbit-blade");
      gsap.fromTo(blades, {visibility:"visible",scaleY:1}, {scaleY:0, duration:.85, stagger:.065, ease:"power4.inOut"});
      if (frame && landscape) {
        const curtain = document.createElement("div");
        curtain.className="atlas-curtain";
        curtain.setAttribute("aria-hidden","true");
        for(let n=0;n<5;n++) curtain.appendChild(document.createElement("i"));
        frame.appendChild(curtain);
        gsap.fromTo(curtain.children,{visibility:"visible",scaleY:1},{scaleY:0,stagger:.09,ease:"none",
          scrollTrigger:{trigger:frame,start:"top 98%",end:"top 48%",scrub:.24}});
        ctxCleanup = () => curtain.remove();
      }
      // Scene 01 scroll choreography on desktop
      const mm = gsap.matchMedia();
      mm.add("(min-width: 1024px)", () => {
        const tl = gsap.timeline({
          defaults: { ease: "none" },
          scrollTrigger: {
            trigger: sectionRef.current,
            start: "top top",
            end: "bottom top",
            scrub: 0.35,
            onUpdate: (self) => {
              scrollProgressRef.current = self.progress;
            },
          },
        });

        if (copyColRef.current) {
          tl.to(copyColRef.current, { y: -54 }, 0);
        }
        if (supportRef.current) {
          tl.to(supportRef.current, { opacity: 0.2 }, 0);
        }
        if (earthWrapRef.current) {
          tl.to(earthWrapRef.current, { scale: 1.32, y: 74, rotation: -9 }, 0);
        }
      });
    }, sectionRef);

    return () => {ctx.revert();ctxCleanup();};
  }, [reducedMotion]);

  return (
    <section
      id="beranda"
      ref={sectionRef}
      aria-labelledby="hero-headline"
      className="relative flex min-h-[90svh] items-center overflow-x-clip bg-canvas pb-12 pt-24 md:pt-28 lg:min-h-[95svh] lg:pb-16 lg:pt-24"
    >
      <div className="mx-auto w-full max-w-editorial px-5 md:px-[5vw] lg:px-[6vw]">
        <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-8">
          {/* Left editorial typography column */}
          <div ref={copyColRef} className="relative z-20 lg:col-span-6">
            <p className="font-mono text-[12px] tracking-[0.14em] text-secondary">
              EUROSAT RGB · 10 KELAS
            </p>

            <h1
              id="hero-headline" aria-label="Bumi dalam satu citra."
              className="mt-4 text-balance text-[clamp(52px,7.3vw,116px)] font-semibold leading-[0.98] tracking-[-0.065em] text-ink"
            >
              <span className="block overflow-hidden pb-[0.06em]">
                <span ref={line1Ref} className="block">
                  Bumi dalam
                </span>
              </span>
              <span className="block overflow-hidden pb-[0.08em]">
                <span ref={line2Ref} className="block">
                  satu citra
                </span>
              </span>
            </h1>

            <p
              ref={supportRef}
              className="mt-6 max-w-[44ch] text-[17px] font-normal leading-[1.55] text-secondary sm:text-[19px]"
            >
              Klasifikasikan tutupan lahan dari citra satelit menggunakan ResNet-18 dan
              MobileNetV2.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3 sm:mt-10 sm:gap-4">
              <button
                type="button"
                onClick={() => scrollToTarget("#klasifikasi", -80)}
                className="group inline-flex min-h-[52px] items-center justify-center gap-2.5 rounded-full bg-ink px-7 text-[15px] font-medium text-white transition-[background-color,transform] duration-200 ease-editorial hover:bg-ink/90 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent sm:text-[16px]"
              >
                <span>Coba klasifikasi</span>
                <ArrowRight className="h-4 w-4 transition-transform duration-250 ease-editorial group-hover:translate-x-1" />
              </button>

              <button
                type="button"
                onClick={() => scrollToTarget("#evaluasi", -72)}
                className="group inline-flex min-h-[52px] items-center justify-center gap-1.5 rounded-full border border-border bg-surface px-6 text-[15px] font-medium text-ink transition-[border-color,background-color,transform] duration-200 ease-editorial hover:border-ink/30 hover:bg-subtle/60 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent sm:text-[16px]"
              >
                <span>Lihat evaluasi</span>
                <ArrowUpRight className="h-4 w-4 text-secondary transition-transform duration-250 ease-editorial group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-ink" />
              </button>
            </div>

            <p className="mt-10 hidden font-mono text-[12px] text-secondary/80 lg:block">
              Visual Bumi bersifat ilustratif
            </p>
          </div>

          {/* Right visual centerpiece: Interactive 3D Earth extending subtly for scale */}
          <div className="relative z-10 flex items-center justify-center lg:col-span-6 lg:justify-end">
            <div
              ref={earthWrapRef}
              className="w-[82vw] max-w-[400px] sm:max-w-[480px] lg:w-[48vw] lg:max-w-[680px] lg:translate-x-[5%]"
            >
              <EarthCanvas
                scrollProgressRef={scrollProgressRef}
                reducedMotion={reducedMotion}
              />
              <div className="orbit-curtain" aria-hidden="true">{[0,1,2,3,4].map(i=><i key={i} className="orbit-blade"/>)}</div>
            </div>
          </div>
        </div>
      </div>
      <style>{`
        /* EuroSAT demo: students compare models. Chalk / ink / amber, 12 columns.
           Orbit → landscape → samples → classifier → evidence. Five sensor strips.
           Mobile stacks scenes, motion-sensitive visitors see the final frame. */
        main #beranda{margin:0 clamp(8px,1vw,20px);border-radius:0 0 32px 32px;background:#e9eee7;min-height:96svh}
        main #beranda:before{mask-image:linear-gradient(100deg,transparent 35%,black);background-size:76px 76px}
        #beranda #hero-headline{font-weight:550;letter-spacing:-.078em;line-height:.99;color:#101c1a}
        #beranda #hero-headline>span:last-child{font:inherit;letter-spacing:inherit;color:#17635b;padding-bottom:.13em}
        #hero-headline>span:last-child>span:after{content:"";display:inline-block;width:.14em;height:.14em;border-radius:50%;background:#ef642d;margin-left:.055em}
        #beranda .z-10>div:before{outline-style:solid;outline-color:#18383125;border-color:#18383148}
        #beranda .z-10>div:after{background:radial-gradient(circle at 50% 7px,#ed5723 0 6px,transparent 7px)}
        #beranda .z-10 img{mix-blend-mode:multiply}
        #beranda .z-10{animation:none}
        #beranda button{border-radius:12px;min-height:54px}
        #beranda button+button{background:transparent;border-color:transparent}
        #beranda button+button:hover{color:#103932;background:#ffffff85}
        #beranda button+button:hover svg{rotate:45deg}
        #beranda button svg{transition:rotate .24s,transform .24s}
        #beranda button:first-child:hover{background:#102e2b}
        .orbit-curtain,.atlas-curtain{position:absolute;inset:-1px;display:flex;pointer-events:none;z-index:3}
        .orbit-blade,.atlas-curtain i{flex:1;margin-right:-1px;transform-origin:top;background:#e9eee7;visibility:hidden}
        .atlas-curtain i{background:#f5f6f0;transform-origin:bottom}
        #beranda+section{background:#f5f6f0}
        #beranda+section>div>div:first-child{margin-inline:calc(-1 * min(4vw,64px))}
        #beranda+section [aria-label="Galeri sampel asli EuroSAT"] button:focus-visible{outline:3px solid #00665f}
        #beranda+section [aria-label="Galeri sampel asli EuroSAT"] button>div:first-child{aspect-ratio:1}
        main #klasifikasi{border-radius:32px 32px 0 0;background:#e7ede7}
        #klasifikasi .bg-accent{background-color:#153e3c}
        #klasifikasi button:focus-visible,#evaluasi button:focus-visible{outline:3px solid #d66526;outline-offset:4px}
        @media(max-width:1023px){
          main #beranda{min-height:auto;padding:100px 0 38px}
          #beranda .grid{gap:16px}
          #beranda .z-10>div{width:min(74vw,390px)}
          #beranda #hero-headline{font-size:clamp(39px,12vw,80px)}
          #beranda h1+p{margin-top:14px;font-size:16px}
          #beranda h1+p+div{margin-top:22px}
          #beranda button{min-height:46px;padding-inline:12px}
          #beranda+section>div>div:first-child{margin-inline:-6px}
          .atlas-curtain{display:none}
        }
        @media(prefers-reduced-motion:reduce){.orbit-curtain,.atlas-curtain{display:none}#beranda button svg{transition:none}}
      `}</style>
    </section>
  );
}

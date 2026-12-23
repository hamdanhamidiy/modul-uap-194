"use client";

import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import type { SampleItem } from "@/lib/types";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { SatelliteGallery } from "./SatelliteGallery";

import { ArrowLeft, ArrowRight } from "lucide-react";

const features = [
  {label:"Laut",x:88,y:43,detail:"Hamparan biru di sisi kanan pantai tampak lebih terang di dekat muara. Dalam EuroSAT, laut dan danau termasuk kelas SeaLake."},
  {label:"Sungai",x:63,y:77,detail:"Ikuti alur gelap yang berkelok di antara ladang hingga melebar di muara."},
  {label:"Permukiman",x:31,y:73,detail:"Atap-atap kecil membentuk kelompok rapat di sepanjang percabangan jalan."},
  {label:"Pertanian",x:16,y:45,detail:"Petak hijau dan cokelat memiliki batas lurus. Jenis tanamannya sulit dipastikan dari satu gambar."},
  {label:"Hutan",x:42,y:37,detail:"Tajuk pohon membentuk bidang hijau tua bertekstur rapat dengan tepi tidak beraturan."},
  {label:"Jalan raya",x:61,y:42,detail:"Garis abu-abu yang lebar dan hampir seragam melintasi petak lahan menuju simpang."}
];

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
  const [chosen,choose] = useState(0);
  const [hover,preview] = useState<number|null>(null);
  const index = hover ?? chosen;
  const feature = features[index]!;
  const lens = useRef<HTMLCanvasElement>(null);
  const focusPoint = useRef(feature);
  useEffect(()=>{focusPoint.current=feature},[feature]);
  const reducedMotion = useReducedMotion();
  const wrapperRef = useRef<HTMLElement | null>(null);
  const frameRef = useRef<HTMLDivElement | null>(null);
  const imageRef = useRef<HTMLImageElement | null>(null);
  const reticleRef = useRef<HTMLDivElement | null>(null);
  const headingRef = useRef<HTMLHeadingElement | null>(null);

  useEffect(()=>{
    const canvas=lens.current, frame=frameRef.current, photo=imageRef.current;
    const g=canvas?.getContext("2d");
    if(!canvas||!frame||!photo||!g||reducedMotion)return;
    let w=0,h=0,raf=0, visible=false, last=0, phase=0, previousY=window.scrollY, drift=0;
    let x=focusPoint.current.x/100,y=focusPoint.current.y/100;
    let pointer:{x:number;y:number}|null=null;
    const move=(e:PointerEvent)=>{
      if(e.pointerType!=="mouse")return;
      const rect=frame.getBoundingClientRect();
      pointer=(e.target as Element).closest("button")?null:{x:(e.clientX-rect.left)/rect.width,y:(e.clientY-rect.top)/rect.height};
    };
    const leave=()=>{pointer=null};
    const resize=()=>{
      w=frame.clientWidth;h=frame.clientHeight;
      const d=Math.min(1.25,window.devicePixelRatio,Math.sqrt(1100000/Math.max(1,w*h)));
      canvas.width=Math.round(frame.clientWidth*d);canvas.height=Math.round(frame.clientHeight*d);
      g.setTransform(d,0,0,d,0,0);
    };
    const draw=(now:number)=>{
      raf=requestAnimationFrame(draw);

      const dt=Math.min(50,now-last);last=now;phase+=dt*.001;

      g.clearRect(0,0,w,h);
      if(!photo.naturalWidth||w<600)return;
      const r=Math.min(114,w*.092), k=1-Math.exp(-dt/98);
      const tx=pointer?.x??focusPoint.current.x/100,ty=pointer?.y??focusPoint.current.y/100;
      x+=(Math.min(1-r/w,Math.max(r/w,tx))-x)*k;
      y+=(Math.min(1-r/h,Math.max(r/h,ty))-y)*k;
      const cx=x*w,cy=y*h;
      drift+=(Math.max(-1,Math.min(1,(window.scrollY-previousY)/26))-drift)*.23;
      previousY=window.scrollY;
      g.save();g.translate(cx,cy);
      g.beginPath();
      for(let i=0;i<8;i++){
        const a=Math.PI*(i+.5)/4;
        g.lineTo(r*Math.cos(a),r*Math.sin(a));
      }
      g.closePath();g.save();g.clip();
      const z=1.65;
      const sw=r*photo.naturalWidth/(w*z),sh=r*photo.naturalHeight/(h*z);
      g.drawImage(photo,x*photo.naturalWidth-sw,y*photo.naturalHeight-sh,2*sw,2*sh,-r,-r,2*r,2*r);
      g.restore();g.strokeStyle="rgba(255,255,244,.93)";g.lineWidth=1.6;g.stroke();
      g.rotate(phase*.14+window.scrollY*.001);
      for(let j=0;j<48;j++){
        g.rotate(Math.PI/24);g.fillStyle=j%12===0?"#ff733b":"rgba(255,255,255,.8)";
        g.fillRect(r+4,-.7,j%12===0?10:3,1.4);
      }
      g.restore();
      for(let i=0;i<48;i++){
        const px=w*((i*.61803+phase*.007)%1);
        const py=h*((i*.3917+Math.sin(phase*.45+i)*.028-window.scrollY*(.00008+i%3*.00004))%1+1)%h;
        const distance=Math.hypot(px-cx,py-cy);
        if(distance<r)continue;
        g.globalAlpha=.35+.32*Math.sin(i+phase*1.7);
        g.fillStyle="#fffde7";g.fillRect(px,py,1.4+i%2,2+Math.abs(drift)*9);
      }
      g.globalAlpha=1;
    };
    const sync=()=>{cancelAnimationFrame(raf);last=performance.now();previousY=window.scrollY;if(visible&&!document.hidden&&frame.clientWidth>=600)raf=requestAnimationFrame(draw)};
    const io=new IntersectionObserver(entries=>{visible=!!entries[0]?.isIntersecting;sync()});
    const ro=new ResizeObserver(()=>{resize();sync()});ro.observe(frame);io.observe(frame);
    frame.addEventListener("pointermove",move);frame.addEventListener("pointerleave",leave);
    document.addEventListener("visibilitychange",sync);
    return ()=>{cancelAnimationFrame(raf);ro.disconnect();io.disconnect();frame.removeEventListener("pointermove",move);frame.removeEventListener("pointerleave",leave);document.removeEventListener("visibilitychange",sync);g.clearRect(0,0,canvas.width,canvas.height)};
  },[reducedMotion]);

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
              scrub: 0.18,
            },
          });

          tl.fromTo(frameRef.current.querySelectorAll(".map-tag"),
            {y:12}, {y:0,stagger:.06},0);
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
          <div className="terrain-intro">
            <h2 aria-label="Jelajahi lanskap" onPointerMove={e=>{
              if(reducedMotion||e.pointerType!=="mouse")return;
              const cursor=e.clientX;
              const letters=Array.from(e.currentTarget.querySelectorAll("b"),el=>({el,rect:el.getBoundingClientRect()}));
              letters.forEach(({el,rect})=>{
                const weight=Math.exp(-Math.pow((cursor-rect.left-rect.width/2)/85,2));
                el.style.setProperty("--lift",String(weight));
              });
            }} onPointerLeave={e=>e.currentTarget.querySelectorAll("b").forEach(el=>el.style.removeProperty("--lift"))}>
              {["Jelajahi","lanskap"].map(word=><span key={word} aria-hidden="true">{[...word].map((letter,i)=><b key={i}>{letter}</b>)}</span>)}
            </h2>
            <p>Pilih area untuk mengenali pola tutupan lahan.</p>
          </div>
          <div
            ref={frameRef}
            className="relative aspect-video w-full overflow-hidden rounded-[20px] bg-subtle terrain"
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

            <canvas ref={lens} className="absolute inset-0 h-full w-full pointer-events-none" aria-hidden="true"/>
            {features.map((f,i)=><button key={f.label} type="button"
              className="map-pin" aria-label={"Jelajahi "+f.label} aria-pressed={chosen===i}
              data-active={index===i} style={{left:f.x+"%",top:f.y+"%"}}
              onPointerEnter={e=>{if(e.pointerType==="mouse")preview(i)}}
              onPointerLeave={()=>preview(null)} onFocus={()=>preview(i)} onBlur={()=>preview(null)}
              onClick={()=>{choose(i);preview(null)}}>
              <span className="map-dot"/><span className="map-tag">{f.label}</span>
            </button>)}
          </div>
          <div className="map-readout">
            <div aria-live="polite" aria-atomic="true" className="map-detail">
              <h3 key={feature.label}>{feature.label}</h3>
              <p key={feature.x}>{feature.detail}</p>
            </div>
            <div className="map-actions">
              <span>{index+1} / {features.length}</span>
              {[ -1,1 ].map(d=><button type="button" key={d} aria-label={d<0?"Area sebelumnya":"Area berikutnya"}
                onClick={()=>{preview(null);choose((chosen+d+features.length)%features.length)}}>
                {d<0?<ArrowLeft size={19}/>:<ArrowRight size={19}/>}
              </button>)}
            </div>
          </div>
          <p className="mt-3 text-[13px] text-[#51645d]">Pilih titik untuk menjelajahi lanskap ilustratif. Penanda dibuat secara manual, bukan hasil prediksi model.</p>
          <style>{`
          .terrain-intro{display:flex;align-items:flex-end;justify-content:space-between;gap:24px;margin:0 0 clamp(24px,4vw,64px)}
          .terrain-intro h2{font-size:clamp(52px,7.6vw,124px);line-height:1.04;letter-spacing:-.078em;color:#101d1b;font-weight:540}
          .terrain-intro h2 span{display:inline-block;white-space:nowrap}
          .terrain-intro h2 span+span{margin-left:.2em}
          .terrain-intro h2 b{display:inline-block;font-weight:inherit;--lift:0;transform:translateY(calc(-.13em * var(--lift)));text-shadow:0 calc(.025em * var(--lift)) #ef6739,0 calc(.055em * var(--lift)) #b6421d,0 calc(.085em * var(--lift)) #592b22,0 calc(.1em * var(--lift)) #14221e;transition:transform .18s ease-out}
          .terrain-intro p{max-width:24ch;color:#3b544c;padding-bottom:.4em}
          .terrain{isolation:isolate}
          .terrain .map-tag{font-family:var(--font-geist-mono),monospace;letter-spacing:.025em;text-transform:uppercase;font-size:clamp(11px,1vw,14px);border-radius:6px;border:1px solid #ffffff70}
          .terrain .map-pin[data-active=true] .map-tag{background:#ffdfba;color:#171d1a}
          @media(max-width:800px){.terrain-intro{display:block}.terrain-intro p{max-width:none;margin-top:12px}.terrain-intro h2{font-size:10vw}}
          @media(prefers-reduced-motion:no-preference){
            @supports(animation-timeline:view()){
              .terrain-intro h2 span{animation:openLetters linear both;animation-timeline:view();animation-range:entry 0% entry 100%}
              .terrain-intro h2 span+span{animation-range:entry 10% entry 110%}
            }
          }
          @keyframes openLetters{from{transform:perspective(700px) rotateX(-48deg) translateY(22px);opacity:.25}to{transform:none;opacity:1}}
          .terrain:focus-within .atlas-curtain{display:none}
          .terrain .atlas-curtain{pointer-events:none}
          .map-pin{position:absolute;transform:translate(-50%,-50%);width:44px;height:44px;display:grid;place-items:center;border-radius:50%;color:white}
          .map-dot{width:15px;height:15px;border-radius:50%;background:white;border:3px solid #17332e;box-shadow:0 0 0 6px #ffffff52,0 2px 10px #0006;transition:transform .3s,background .3s}
          .map-tag{position:absolute;bottom:calc(100% + 6px);font-size:clamp(13px,1.2vw,18px);letter-spacing:-.035em;font-weight:550;white-space:nowrap;padding:7px 15px;background:#0b201eee;border-radius:30px;transition:color .22s,background .22s,scale .35s var(--glide)}
          .map-tag:after{content:"";position:absolute;height:18px;width:1px;background:white;top:100%;left:50%}
          .map-pin[data-active=true] .map-tag{background:#fcf9ea;color:#112e28;scale:1.09}
          .map-pin[data-active=true] .map-dot{background:#ff783e;transform:scale(1.35);border-color:white}
          .map-pin:focus-visible,.map-actions button:focus-visible{outline:3px solid #ff783e;outline-offset:3px;box-shadow:0 0 0 3px #fff}
          .map-readout,.map-detail,.map-actions{display:flex;align-items:center;gap:24px}
          .map-readout{justify-content:space-between;padding:26px 0;border-bottom:1px solid #153e3c33}
          .map-detail{flex:1;color:#143e38}
          .map-detail h3{font:italic clamp(34px,4vw,70px)/1.12 Georgia,serif;letter-spacing:-.055em;min-width:5.3em}
          .map-detail p{max-width:52ch;font-size:16px;line-height:1.5;color:#344b45}
          .map-actions{gap:8px;font:13px var(--font-geist-mono),monospace;color:#153e3c}
          .map-actions span{margin-right:10px}
          .map-actions button{border-radius:50%;width:48px;height:48px;border:1px solid #153e3c55;display:grid;place-items:center;transition:background .22s,color .22s;overflow:hidden}
          .map-actions button:hover{background:#153e3c;color:white}
          @keyframes fieldIn{from{opacity:.35;transform:translateY(9px) rotateX(-32deg)}}
          @keyframes arrowSweep{45%{transform:translateX(var(--dx));opacity:0}46%{transform:translateX(calc(-1 * var(--dx)));opacity:0}}
          @keyframes pingArea{from{scale:.75;opacity:.9}to{scale:1.9;opacity:0}}
          @media(prefers-reduced-motion:no-preference){
           .map-detail>*{animation:fieldIn .48s var(--glide)}
           .map-actions button:hover svg{--dx:24px;animation:arrowSweep .4s ease-out}
           .map-actions button:first-of-type:hover svg{--dx:-24px}
           .map-pin[data-active=true]:before{content:"";position:absolute;width:24px;height:24px;border-radius:50%;border:1px solid white;animation:pingArea 1.25s 2}
          }
          @media(max-width:960px){.map-detail{display:block}.map-detail p{margin-top:12px}.map-readout{align-items:flex-start}.map-actions span{display:none}}
          @media(max-width:700px){
            .map-tag{display:none}.map-pin[data-active=true] .map-tag{display:block;font-size:12px;padding:4px 9px;bottom:100%;pointer-events:none}
            .map-tag:after{height:12px}.dust{display:none}.map-dot{width:12px;height:12px}
            .map-actions{position:absolute;right:0;top:18px}.map-readout{position:relative;padding:20px 0}
            .map-actions button{width:44px;height:44px}.map-detail h3{font-size:clamp(24px,7vw,38px);line-height:44px}
            .map-detail p{font-size:15px;min-height:6em}
          }
          @media(prefers-reduced-motion:reduce){.dust{display:none}.map-pin *,.map-actions button{transition:none}}
          `}</style>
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

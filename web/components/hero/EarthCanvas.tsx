"use client";

import { Component, type ReactNode, Suspense, useEffect, useRef, useState } from "react";
import { Canvas } from "@react-three/fiber";
import { EarthModel } from "./EarthModel";
import { EarthFallback } from "./EarthFallback";

interface EarthCanvasProps {
  scrollProgressRef: React.RefObject<number>;
  reducedMotion: boolean;
}

class WebGLErrorBoundary extends Component<
  { fallback: ReactNode; children: ReactNode },
  { hasError: boolean }
> {
  constructor(props: { fallback: ReactNode; children: ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): { hasError: boolean } {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback;
    }
    return this.props.children;
  }
}

function detectWebGLSupport(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const canvas = document.createElement("canvas");
    const gl = canvas.getContext("webgl2") || canvas.getContext("webgl");
    return Boolean(gl);
  } catch {
    return false;
  }
}

export function EarthCanvas({ scrollProgressRef, reducedMotion }: EarthCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const pointerRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const [webglReady, setWebglReady] = useState<boolean | null>(null);
  const [inView, setInView] = useState(true);
  const [tabVisible, setTabVisible] = useState(true);
  const [canvasCreated, setCanvasCreated] = useState(false);

  useEffect(() => {
    setWebglReady(detectWebGLSupport());
  }, []);

  // Pause WebGL loop cleanly when outside viewport
  useEffect(() => {
    const node = containerRef.current;
    if (!node) return;
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry) setInView(entry.isIntersecting);
      },
      { rootMargin: "0px 0px" },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  // Pause rendering when browser tab is hidden
  useEffect(() => {
    const onVis = () => setTabVisible(!document.hidden);
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, []);

  // Passive window pointer tracking without intercepting vertical scroll
  useEffect(() => {
    if (reducedMotion) return;
    const onMove = (event: PointerEvent) => {
      if (event.pointerType === "touch") return;
      const nx = (event.clientX / Math.max(window.innerWidth, 1)) * 2 - 1;
      const ny = (event.clientY / Math.max(window.innerHeight, 1)) * 2 - 1;
      pointerRef.current = { x: nx, y: ny };
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => window.removeEventListener("pointermove", onMove);
  }, [reducedMotion]);

  const showStaticFallback = webglReady === false || reducedMotion;
  const shouldRenderLoop = inView && tabVisible && !reducedMotion;

  return (
    <div
      ref={containerRef}
      className="pointer-events-none relative aspect-square w-full max-w-[680px] select-none"
      aria-label="Visualisasi ilustratif Bumi 3D"
      role="img"
    >
      {/* Always-visible smooth static image under WebGL until Canvas mounts */}
      <div
        className={`absolute inset-0 transition-opacity duration-700 ease-editorial ${
          !showStaticFallback && canvasCreated ? "opacity-0" : "opacity-100"
        }`}
      >
        <EarthFallback />
      </div>

      {!showStaticFallback && webglReady ? (
        <WebGLErrorBoundary fallback={<EarthFallback />}>
          <Canvas
            dpr={[1, 1.25]}
            frameloop={shouldRenderLoop ? "always" : "demand"}
            camera={{ position: [0, 0, 6.4], fov: 44 }}
            gl={{
              antialias: true,
              alpha: true,
              powerPreference: "high-performance",
            }}
            onCreated={() => setCanvasCreated(true)}
            className="h-full w-full"
          >
            {/* Luminous natural daylight studio lighting matching #FAFAFA */}
            <ambientLight intensity={1.55} color="#F8FAFC" />
            <hemisphereLight args={["#F0F7FF", "#CBD5E1", 0.95]} />
            <directionalLight
              position={[4.5, 2.8, 6.5]}
              intensity={2.25}
              color="#FFFDF9"
            />
            <directionalLight
              position={[-5, -2, 2]}
              intensity={0.65}
              color="#DBEAFE"
            />

            <Suspense fallback={null}>
              <EarthModel
                pointerRef={pointerRef}
                scrollProgressRef={scrollProgressRef}
                reducedMotion={reducedMotion}
              />
            </Suspense>
          </Canvas>
        </WebGLErrorBoundary>
      ) : null}
    </div>
  );
}

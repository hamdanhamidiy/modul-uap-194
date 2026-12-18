"use client";

export function EarthFallback({ className = "" }: { className?: string }) {
  return (
    <div
      className={`relative flex h-full w-full items-center justify-center select-none ${className}`}
    >
      <img
        src="/images/earth-fallback.webp"
        alt="Visualisasi ilustratif planet Bumi dilihat dari orbit"
        width={1024}
        height={1024}
        decoding="async"
        style={{
          WebkitMaskImage: "radial-gradient(circle at center, black 64%, transparent 72%)",
          maskImage: "radial-gradient(circle at center, black 64%, transparent 72%)",
        }}
        className="h-full w-full max-h-[680px] max-w-[680px] object-contain"
      />
    </div>
  );
}

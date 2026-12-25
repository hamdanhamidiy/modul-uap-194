"use client";

import { useEffect, useRef } from "react";

export interface SegmentOption<K extends string> {
  key: K;
  label: string;
}

interface SegmentedProps<K extends string> {
  label: string;
  options: ReadonlyArray<SegmentOption<K>>;
  value: K;
  onChange: (key: K) => void;
  /** Isi bila pilihan ini mengganti panel: id panel dibuat dari `${tabs}-${key}`. */
  tabs?: string;
  className?: string;
}

/** Pilihan tunggal dengan penanda yang bergeser ke pilihan aktif. */
export function Segmented<K extends string>({ label, options, value, onChange, tabs, className = "" }: SegmentedProps<K>) {
  const rootRef = useRef<HTMLDivElement>(null);
  const thumbRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    const thumb = thumbRef.current;
    if (!root || !thumb) return;
    const place = () => {
      const active = root.querySelector<HTMLElement>('[data-on="true"]');
      if (!active) return;
      thumb.style.width = `${active.offsetWidth}px`;
      thumb.style.transform = `translateX(${active.offsetLeft}px)`;
    };
    place();
    const active = root.querySelector<HTMLElement>('[data-on="true"]');
    if (active && root.scrollWidth > root.clientWidth) {
      root.scrollTo({ left: active.offsetLeft - (root.clientWidth - active.offsetWidth) / 2, behavior: "smooth" });
    }
    const observer = new ResizeObserver(place);
    observer.observe(root);
    return () => observer.disconnect();
  }, [value, options]);

  const onKeyDown = (event: React.KeyboardEvent) => {
    const step = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
    if (!step) return;
    event.preventDefault();
    const at = options.findIndex((o) => o.key === value);
    const next = options[(at + step + options.length) % options.length]!;
    onChange(next.key);
    rootRef.current?.querySelector<HTMLElement>(`[data-key="${next.key}"]`)?.focus();
  };

  return (
    <div
      ref={rootRef}
      role={tabs ? "tablist" : "radiogroup"}
      aria-label={label}
      onKeyDown={onKeyDown}
      className={`segment scroll-x ${className}`}
    >
      <span ref={thumbRef} className="thumb" aria-hidden="true" />
      {options.map((option) => {
        const on = option.key === value;
        return (
          <button
            key={option.key}
            type="button"
            role={tabs ? "tab" : "radio"}
            id={tabs ? `${tabs}-tab-${option.key}` : undefined}
            aria-controls={tabs ? `${tabs}-${option.key}` : undefined}
            aria-selected={tabs ? on : undefined}
            aria-checked={tabs ? undefined : on}
            tabIndex={on ? 0 : -1}
            data-on={on}
            data-key={option.key}
            onClick={() => onChange(option.key)}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

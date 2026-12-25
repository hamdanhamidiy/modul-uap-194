"use client";

import { useEffect, useRef } from "react";
import { Upload } from "lucide-react";
import type { SampleItem } from "@/lib/types";
import styles from "./classifier.module.css";

interface SamplePickerProps {
  samples: SampleItem[];
  activeId?: string;
  onSelect: (sample: SampleItem) => void;
  onPickFile: () => void;
}

export function SamplePicker({ samples, activeId, onSelect, onPickFile }: SamplePickerProps) {
  const stripRef = useRef<HTMLDivElement>(null);
  const typical = samples.filter((s) => s.group !== "sulit");
  const hard = samples.filter((s) => s.group === "sulit");

  // Sampel yang dipilih dari bagian lain halaman harus tetap terlihat di deret ini.
  useEffect(() => {
    const strip = stripRef.current;
    const active = strip?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (!strip || !active) return;
    strip.scrollTo({ left: active.offsetLeft - (strip.clientWidth - active.offsetWidth) / 2, behavior: "smooth" });
  }, [activeId]);

  const thumb = (sample: SampleItem) => (
    <button
      key={sample.id}
      type="button"
      className={styles.thumb}
      aria-pressed={activeId === sample.id}
      aria-label={`Sampel ${sample.label}${sample.group === "sulit" ? ", petak sulit" : ""}`}
      onClick={() => onSelect(sample)}
    >
      <img src={sample.url} alt="" width={64} height={64} className="patch" />
      <span>
        {sample.label}
        {sample.group === "sulit" ? " (sulit)" : null}
      </span>
    </button>
  );

  return (
    <div ref={stripRef} className={`scroll-x ${styles.strip}`} role="group" aria-label="Pilih citra">
      <button type="button" className={`${styles.thumb} ${styles.upload}`} onClick={onPickFile}>
        <span className={styles.uploadIcon}>
          <Upload className="h-6 w-6" aria-hidden="true" />
        </span>
        <span>Unggah citra</span>
      </button>
      {typical.map(thumb)}
      {hard.length > 0 ? <span className={styles.divider} aria-hidden="true" /> : null}
      {hard.map(thumb)}
    </div>
  );
}

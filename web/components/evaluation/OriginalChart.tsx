"use client";

import { useRef } from "react";
import { X } from "lucide-react";
import type { ChartAsset } from "@/lib/types";
import styles from "./evaluation.module.css";

/** Tautan ke grafik PNG asli dari notebook, dibuka dalam dialog bawaan browser. */
export function OriginalChart({ chart }: { chart?: ChartAsset }) {
  const ref = useRef<HTMLDialogElement>(null);
  if (!chart) return null;
  return (
    <>
      <button type="button" className="link text-[15px]" onClick={() => ref.current?.showModal()}>
        Grafik asli
      </button>
      <dialog
        ref={ref}
        aria-label={chart.title}
        className={styles.dialog}
        onClick={(event) => {
          if (event.target === event.currentTarget) ref.current?.close();
        }}
      >
        <div className="flex items-center justify-between gap-6 px-5 py-3">
          <p className="font-semibold">{chart.title}</p>
          <button
            type="button"
            aria-label="Tutup"
            className="-mr-2 inline-flex h-11 w-11 items-center justify-center rounded-lg hover:bg-mist"
            onClick={() => ref.current?.close()}
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <img src={chart.url} alt={chart.alt} loading="lazy" className="block w-full" />
      </dialog>
    </>
  );
}

"use client";

import { useRef, useState } from "react";
import type { DemoStatus, SelectedInput } from "@/lib/types";
import { formatBytes, formatInteger } from "@/lib/eurosat";
import { Roll } from "@/components/shared/Roll";
import styles from "./classifier.module.css";

interface ViewerProps {
  input: SelectedInput | null;
  status: DemoStatus;
  errorMessage: string | null;
  selectionVersion: number;
  onPickFile: () => void;
  onDropFile: (file: File) => void;
  onAnalyze: () => void;
  onClear: () => void;
}

export function Viewer({
  input,
  status,
  errorMessage,
  selectionVersion,
  onPickFile,
  onDropFile,
  onAnalyze,
  onClear,
}: ViewerProps) {
  const [dragging, setDragging] = useState(false);
  const depth = useRef(0);
  const loading = status === "loading";
  const small = input !== null && input.width !== null && input.height !== null && Math.max(input.width, input.height) <= 160;

  const drag = (event: React.DragEvent, change: number) => {
    event.preventDefault();
    depth.current = Math.max(0, depth.current + change);
    setDragging(depth.current > 0);
  };

  return (
    <div
      className={styles.viewer}
      data-empty={!input}
      onDragEnter={(event) => drag(event, 1)}
      onDragLeave={(event) => drag(event, -1)}
      onDragOver={(event) => event.preventDefault()}
      onDrop={(event) => {
        event.preventDefault();
        depth.current = 0;
        setDragging(false);
        const file = event.dataTransfer.files?.[0];
        if (file) onDropFile(file);
      }}
    >
      <div className={styles.frame} data-dragging={dragging} data-empty={!input}>
        {input ? (
          <img
            key={selectionVersion}
            src={input.objectUrl}
            alt={`Citra ${input.safeFilename}`}
            className={`${styles.image} ${small ? "patch" : ""}`}
          />
        ) : (
          <button type="button" onClick={onPickFile} className={styles.drop}>
            <span className="text-[20px] font-semibold">Seret citra ke sini atau pilih berkas</span>
            <span className="mt-2 text-fog">JPG atau PNG, paling besar 5 MB</span>
          </button>
        )}
        {loading ? <span className={styles.sweep} aria-hidden="true" /> : null}
        {dragging ? <span className={styles.dropHint}>Lepaskan untuk memakai citra ini</span> : null}
      </div>

      {input ? (
        <div className={styles.info}>
          <p className={styles.file}>
            <span className="min-w-0 break-all font-semibold">{input.safeFilename}</span>
            <span className="text-fog">
              {input.width && input.height
                ? `${formatInteger(input.width)}\u00a0×\u00a0${formatInteger(input.height)} piksel, ${formatBytes(input.sizeBytes)}`
                : formatBytes(input.sizeBytes)}
            </span>
          </p>
          <div className={styles.actions}>
            <button type="button" onClick={onAnalyze} disabled={loading} aria-busy={loading} className="btn btn-light">
              <Roll>{loading ? "Menganalisis…" : status === "success" ? "Analisis ulang" : "Analisis citra"}</Roll>
            </button>
            <button type="button" onClick={onClear} className="link">
              Hapus
            </button>
          </div>
        </div>
      ) : null}

      {errorMessage ? (
        <p role="alert" className={styles.error}>
          {errorMessage}
        </p>
      ) : null}
    </div>
  );
}

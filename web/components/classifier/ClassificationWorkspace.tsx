"use client";

import { useRef } from "react";
import type { useClassification } from "@/hooks/useClassification";
import type { SampleItem } from "@/lib/types";
import { Results } from "./Results";
import { SamplePicker } from "./SamplePicker";
import { Viewer } from "./Viewer";
import styles from "./classifier.module.css";

interface ClassificationWorkspaceProps {
  samples: SampleItem[];
  session: ReturnType<typeof useClassification>;
}

export function ClassificationWorkspace({ samples, session }: ClassificationWorkspaceProps) {
  const fileRef = useRef<HTMLInputElement>(null);

  const pickFile = () => {
    const input = fileRef.current;
    if (!input) return;
    input.value = "";
    input.click();
  };

  return (
    <section id="klasifikasi" aria-labelledby="klasifikasi-judul" className="bg-haze" data-stop="Klasifikasi">
      {/* Tautan lama #demo tetap berfungsi. */}
      <span id="demo" className="sr-only" />
      <input
        ref={fileRef}
        id="eurosat-file-input"
        type="file"
        accept="image/jpeg,image/png,.jpg,.jpeg,.png"
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) void session.selectFile(file);
        }}
        className="sr-only"
        tabIndex={-1}
        aria-label="Unggah citra satelit JPG atau PNG"
      />
      <div className="sr-only" role="status" aria-live="polite" aria-atomic="true">
        {session.liveAnnouncement}
      </div>

      <div className="shell py-20 md:py-28">
        <div className="max-w-[56rem]">
          <h2 id="klasifikasi-judul" className="title">
            Uji satu citra pada dua model
          </h2>
          <p className="mt-5 max-w-[38em] text-[18px] leading-[1.55]">
            Semua perhitungan berjalan di browser Anda. Citra yang diunggah tidak dikirim ke server.
          </p>
        </div>

        <div id="alat-uji" className={styles.tool} data-tone="dark">
          <SamplePicker
            samples={samples}
            activeId={session.selectedInput?.sampleId}
            onSelect={(sample) => void session.selectSample(sample)}
            onPickFile={pickFile}
          />
          <div className={styles.body}>
            <Viewer
              input={session.selectedInput}
              status={session.status}
              errorMessage={session.errorMessage}
              selectionVersion={session.selectionVersion}
              onPickFile={pickFile}
              onDropFile={(file) => void session.selectFile(file)}
              onAnalyze={session.analyze}
              onClear={session.clear}
            />
            <Results
              status={session.status}
              input={session.selectedInput}
              prediction={session.prediction}
              resultVersion={session.resultVersion}
              download={session.download}
              onDownloadJson={session.downloadJson}
            />
          </div>
        </div>
      </div>
    </section>
  );
}

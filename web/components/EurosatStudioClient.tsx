"use client";

import { useEffect, useState } from "react";
import type { HealthResponse, MetricsResponse, SampleItem } from "@/lib/types";
import { FALLBACK_SAMPLES } from "@/lib/eurosat";
import { fetchHealth, fetchMetrics, fetchSamples } from "@/lib/api";
import { useClassification } from "@/hooks/useClassification";
import { SmoothScroll } from "./motion/SmoothScroll";
import { Navbar } from "./navigation/Navbar";
import { Hero } from "./hero/Hero";
import { EarthTransition } from "./storytelling/EarthTransition";
import { ClassificationWorkspace } from "./classifier/ClassificationWorkspace";
import { EvaluationSection } from "./evaluation/EvaluationSection";
import { Footer } from "./shared/Footer";

export function EurosatStudioClient() {
  const [samples, setSamples] = useState<SampleItem[]>(FALLBACK_SAMPLES);
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [metrics, setMetrics] = useState<MetricsResponse | null>(null);
  const [metricsError, setMetricsError] = useState<string | null>(null);

  const classification = useClassification();

  useEffect(() => {
    const controller = new AbortController();

    fetchSamples(controller.signal)
      .then((list) => {
        if (list.length > 0) setSamples(list);
      })
      .catch(() => {
        // Keep allowlisted fallback sample descriptors while backend starts.
      });

    fetchHealth(controller.signal)
      .then((data) => setHealth(data))
      .catch(() => undefined);

    fetchMetrics(controller.signal)
      .then((data) => {
        setMetrics(data);
        setMetricsError(null);
      })
      .catch((err) => {
        if (err instanceof DOMException && err.name === "AbortError") return;
        setMetricsError(
          "Metrik evaluasi tidak dapat dimuat dari backend lokal. Pastikan FastAPI berjalan.",
        );
      });

    return () => controller.abort();
  }, []);

  return (
    <div className="min-h-screen bg-canvas text-ink">
      <SmoothScroll />

      <a
        href="#klasifikasi"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:inline-flex focus:min-h-[44px] focus:items-center focus:rounded-full focus:bg-accent focus:px-5 focus:text-[14px] focus:font-medium focus:text-white focus:outline-none"
      >
        Langsung ke klasifikasi
      </a>

      <Navbar />

      <main>
        <Hero />

        <EarthTransition
          samples={samples}
          activeSampleId={classification.selectedInput?.sampleId}
          onSelectSample={(sample) => classification.selectSample(sample, true)}
        />

        <ClassificationWorkspace
          samples={samples}
          health={health}
          selectedInput={classification.selectedInput}
          status={classification.status}
          prediction={classification.prediction}
          errorMessage={classification.errorMessage}
          liveAnnouncement={classification.liveAnnouncement}
          selectionVersion={classification.selectionVersion}
          resultVersion={classification.resultVersion}
          onSelectFile={(file) => classification.selectFile(file, "upload")}
          onSelectSample={(sample) => classification.selectSample(sample, false)}
          onClear={classification.clear}
          onAnalyze={classification.analyze}
          onDownloadJson={classification.downloadJson}
        />

        <EvaluationSection metrics={metrics} error={metricsError} />
      </main>

      <Footer />
    </div>
  );
}

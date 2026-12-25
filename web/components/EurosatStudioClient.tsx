"use client";

import { useEffect, useState } from "react";
import type { MetricsResponse, PredictionsFile, SampleItem } from "@/lib/types";
import { FALLBACK_SAMPLES } from "@/lib/eurosat";
import { fetchMetrics, fetchPredictions, fetchSamples } from "@/lib/api";
import { useClassification } from "@/hooks/useClassification";
import { Ascent } from "./ascent/Ascent";
import { ClassificationWorkspace } from "./classifier/ClassificationWorkspace";
import { EvaluationSection } from "./evaluation/EvaluationSection";
import { SmoothScroll } from "./motion/SmoothScroll";
import { Navbar } from "./navigation/Navbar";
import { Footer } from "./shared/Footer";
import { ClassGallery } from "./story/ClassGallery";
import { GuessPatch } from "./story/GuessPatch";

export function EurosatStudioClient() {
  const [samples, setSamples] = useState<SampleItem[]>(FALLBACK_SAMPLES);
  const [metrics, setMetrics] = useState<MetricsResponse | null>(null);
  const [predictions, setPredictions] = useState<PredictionsFile | null>(null);
  const [error, setError] = useState<string | null>(null);
  const session = useClassification();

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    const fail = () => {
      if (!signal.aborted) setError("Hasil uji tidak dapat dimuat. Muat ulang halaman untuk mencoba lagi.");
    };

    fetchSamples(signal)
      .then((list) => {
        if (list.length > 0) setSamples(list);
      })
      .catch(() => {
        // Daftar awal di lib/eurosat.ts tetap dipakai.
      });
    fetchMetrics(signal).then(setMetrics).catch(fail);
    fetchPredictions(signal).then(setPredictions).catch(fail);

    return () => controller.abort();
  }, []);

  const test = (sample: SampleItem) => void session.selectSample(sample, true);

  return (
    <>
      <SmoothScroll />
      <a
        href="#klasifikasi"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-3 focus:z-[60] focus:rounded-lg focus:bg-ink focus:px-5 focus:py-3 focus:font-semibold focus:text-paper"
      >
        Langsung ke klasifikasi
      </a>
      <Navbar />
      <main>
        <Ascent />
        <GuessPatch samples={samples} onTry={test} />
        <ClassGallery samples={samples} onSelect={test} />
        <ClassificationWorkspace samples={samples} session={session} />
        <EvaluationSection metrics={metrics} predictions={predictions} error={error} />
      </main>
      <Footer />
    </>
  );
}

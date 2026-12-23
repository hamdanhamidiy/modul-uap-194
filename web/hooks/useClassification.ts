"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type {
  DemoStatus,
  PredictionResponse,
  SampleItem,
  SelectedInput,
} from "@/lib/types";
import { ApiError, fetchSampleAsFile, postPredict } from "@/lib/api";
import { sanitizeFilename } from "@/lib/eurosat";
import { scrollToTarget } from "@/lib/animation";

function readImageDimensions(
  objectUrl: string,
): Promise<{ width: number; height: number } | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve({ width: img.naturalWidth, height: img.naturalHeight });
    img.onerror = () => resolve(null);
    img.src = objectUrl;
  });
}

export function useClassification() {
  const [selectedInput, setSelectedInput] = useState<SelectedInput | null>(null);
  const [status, setStatus] = useState<DemoStatus>("empty");
  const [prediction, setPrediction] = useState<PredictionResponse | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [liveAnnouncement, setLiveAnnouncement] = useState("");
  const [selectionVersion, setSelectionVersion] = useState(0);
  const [resultVersion, setResultVersion] = useState(0);

  const predictAbortRef = useRef<AbortController | null>(null);
  const sampleAbortRef = useRef<AbortController | null>(null);
  const requestIdRef = useRef(0);
  const objectUrlRef = useRef<string | null>(null);

  useEffect(() => {
    return () => {
      predictAbortRef.current?.abort();
      sampleAbortRef.current?.abort();
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
      }
    };
  }, []);

  const cancelPending = useCallback(() => {
    requestIdRef.current += 1;
    predictAbortRef.current?.abort();
    predictAbortRef.current = null;
    sampleAbortRef.current?.abort();
    sampleAbortRef.current = null;
  }, []);

  const replaceObjectUrl = useCallback((nextUrl: string | null) => {
    if (objectUrlRef.current && objectUrlRef.current !== nextUrl) {
      URL.revokeObjectURL(objectUrlRef.current);
    }
    objectUrlRef.current = nextUrl;
  }, []);

  const selectFile = useCallback(
    async (
      file: File,
      source: "upload" | "sample" = "upload",
      sampleMeta?: { id: string; width: number; height: number },
    ) => {
      cancelPending();
      const localReqId = requestIdRef.current;

      const objectUrl = URL.createObjectURL(file);
      replaceObjectUrl(objectUrl);

      const safeFilename = sanitizeFilename(file.name);
      setSelectedInput({
        source,
        sampleId: sampleMeta?.id,
        file,
        safeFilename,
        objectUrl,
        width: sampleMeta?.width ?? null,
        height: sampleMeta?.height ?? null,
        sizeBytes: file.size,
      });
      setStatus("ready");
      setPrediction(null);
      setErrorMessage(null);
      setSelectionVersion((v) => v + 1);
      setLiveAnnouncement(`Citra ${safeFilename} siap dianalisis.`);

      if (!sampleMeta) {
        const dims = await readImageDimensions(objectUrl);
        if (requestIdRef.current === localReqId && dims) {
          setSelectedInput((prev) =>
            prev && prev.objectUrl === objectUrl
              ? { ...prev, width: dims.width, height: dims.height }
              : prev,
          );
        }
      }
    },
    [cancelPending, replaceObjectUrl],
  );

  const selectSample = useCallback(
    async (sample: SampleItem, shouldScroll = false) => {
      cancelPending();
      const localReqId = requestIdRef.current;
      const controller = new AbortController();
      sampleAbortRef.current = controller;
      setSelectedInput(null);
      setStatus("empty");
      setLiveAnnouncement("Memuat sampel " + sample.label + "…");

      setErrorMessage(null);
      setPrediction(null);

      if (shouldScroll) {
        scrollToTarget("#klasifikasi", -84);
      }

      try {
        const file = await fetchSampleAsFile(sample, controller.signal);
        if (requestIdRef.current !== localReqId) return;
        await selectFile(file, "sample", {
          id: sample.id,
          width: sample.width,
          height: sample.height,
        });
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") return;
        if (requestIdRef.current !== localReqId) return;
        const msg =
          err instanceof Error ? err.message : "Gagal memuat citra contoh dari server.";
        setErrorMessage(msg);
        setStatus("error");
        setLiveAnnouncement(msg);
      }
    },
    [cancelPending, selectFile],
  );

  const clear = useCallback(() => {
    cancelPending();
    replaceObjectUrl(null);
    setSelectedInput(null);
    setPrediction(null);
    setErrorMessage(null);
    setStatus("empty");
    setLiveAnnouncement("Citra dihapus. Pilih contoh atau unggah berkas baru.");
  }, [cancelPending, replaceObjectUrl]);

  const analyze = useCallback(async () => {
    if (!selectedInput || status === "loading") return;

    cancelPending();
    const localReqId = requestIdRef.current;
    const controller = new AbortController();
    predictAbortRef.current = controller;

    setStatus("loading");
    setErrorMessage(null);
    setLiveAnnouncement("Menganalisis citra dengan ResNet-18 dan MobileNetV2.");

    try {
      const response = await postPredict(selectedInput.file, controller.signal);
      if (requestIdRef.current !== localReqId) return;

      setPrediction(response);
      setStatus("success");
      setResultVersion((v) => v + 1);
      setSelectedInput((prev) =>
        prev
          ? {
              ...prev,
              width: response.image.width,
              height: response.image.height,
            }
          : prev,
      );

      const rn = response.models.ResNet18.predicted_class;
      const mn = response.models.MobileNetV2.predicted_class;
      setLiveAnnouncement(
        response.agreement
          ? `Analisis selesai. Prediksi sama: ${rn}.`
          : `Analisis selesai. Prediksi berbeda: ResNet-18 ${rn}, MobileNetV2 ${mn}.`,
      );
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") return;
      if (requestIdRef.current !== localReqId) return;
      const msg =
        err instanceof ApiError || err instanceof Error
          ? err.message
          : "Terjadi kesalahan saat menganalisis citra.";
      setErrorMessage(msg);
      setStatus("error");
      setLiveAnnouncement(`Gagal menganalisis citra: ${msg}`);
    } finally {
      if (predictAbortRef.current === controller) {
        predictAbortRef.current = null;
      }
    }
  }, [cancelPending, selectedInput, status]);

  const downloadJson = useCallback(() => {
    if (!prediction || status !== "success" || !selectedInput) return;
    const payload = {
      source: selectedInput.source,
      filename: selectedInput.safeFilename,
      image: prediction.image,
      agreement: prediction.agreement,
      models: prediction.models,
      disclaimer: prediction.disclaimer,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: "application/json;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    const stem = selectedInput.safeFilename.replace(/\.[^.]+$/, "");
    anchor.download = `eurosat-prediksi-${stem}.json`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }, [prediction, selectedInput, status]);

  return {
    selectedInput,
    status,
    prediction,
    errorMessage,
    liveAnnouncement,
    selectionVersion,
    resultVersion,
    selectFile,
    selectSample,
    clear,
    analyze,
    downloadJson,
  };
}

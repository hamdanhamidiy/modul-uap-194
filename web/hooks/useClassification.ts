"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type {
  DemoStatus,
  LoadProgress,
  ModelName,
  PredictionResponse,
  SampleItem,
  SelectedInput,
} from "@/lib/types";
import { fetchSampleAsFile, postPredict } from "@/lib/api";
import { getClassGloss, sanitizeFilename } from "@/lib/eurosat";
import { scrollToTarget } from "@/lib/animation";

export type DownloadProgress = Partial<Record<ModelName, LoadProgress>>;

function readImageDimensions(objectUrl: string): Promise<{ width: number; height: number } | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve({ width: img.naturalWidth, height: img.naturalHeight });
    img.onerror = () => resolve(null);
    img.src = objectUrl;
  });
}

const isAbort = (err: unknown) => err instanceof DOMException && err.name === "AbortError";

export function useClassification() {
  const [selectedInput, setSelectedInput] = useState<SelectedInput | null>(null);
  const [status, setStatus] = useState<DemoStatus>("empty");
  const [prediction, setPrediction] = useState<PredictionResponse | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [liveAnnouncement, setLiveAnnouncement] = useState("");
  const [selectionVersion, setSelectionVersion] = useState(0);
  const [resultVersion, setResultVersion] = useState(0);
  const [download, setDownload] = useState<DownloadProgress>({});

  const abortRef = useRef<AbortController | null>(null);
  const requestIdRef = useRef(0);
  const objectUrlRef = useRef<string | null>(null);
  // Setelah analisis pertama, bobot sudah di memori: sampel berikutnya langsung dianalisis.
  const warmRef = useRef(false);
  // Sampel yang masih diunduh. Menekan Analisis saat itu berlaku untuk sampel baru, bukan citra lama.
  const pendingRef = useRef<{ analyze: boolean } | null>(null);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
    };
  }, []);

  /** Batalkan pekerjaan sebelumnya dan mulai permintaan baru. */
  const begin = useCallback(() => {
    abortRef.current?.abort();
    pendingRef.current = null;
    abortRef.current = new AbortController();
    requestIdRef.current += 1;
    return { id: requestIdRef.current, signal: abortRef.current.signal };
  }, []);

  const replaceObjectUrl = useCallback((nextUrl: string | null) => {
    if (objectUrlRef.current && objectUrlRef.current !== nextUrl) URL.revokeObjectURL(objectUrlRef.current);
    objectUrlRef.current = nextUrl;
  }, []);

  const analyzeInput = useCallback(
    async (input: SelectedInput) => {
      const { id, signal } = begin();
      setStatus("loading");
      setErrorMessage(null);
      setLiveAnnouncement("Menganalisis citra dengan ResNet-18 dan MobileNetV2.");

      try {
        const response = await postPredict(input.file, signal, (step) => {
          if (requestIdRef.current === id) setDownload((prev) => ({ ...prev, [step.model]: step }));
        });
        if (requestIdRef.current !== id) return;
        warmRef.current = true;
        setPrediction(response);
        setStatus("success");
        setResultVersion((v) => v + 1);
        setSelectedInput((prev) =>
          prev ? { ...prev, width: response.image.width, height: response.image.height } : prev,
        );

        const rn = getClassGloss(response.models.ResNet18.predicted_class);
        const mn = getClassGloss(response.models.MobileNetV2.predicted_class);
        setLiveAnnouncement(
          response.agreement
            ? `Analisis selesai. Kedua model menjawab ${rn}.`
            : `Analisis selesai. ResNet-18 menjawab ${rn}, MobileNetV2 menjawab ${mn}.`,
        );
      } catch (err) {
        if (isAbort(err) || requestIdRef.current !== id) return;
        // fetch melempar TypeError bila jaringan putus; pesan aslinya tidak berguna bagi pengguna.
        const message =
          err instanceof TypeError
            ? "Koneksi terputus saat mengunduh model. Periksa jaringan, lalu coba lagi."
            : err instanceof Error
              ? err.message
              : "Citra tidak dapat dianalisis.";
        setErrorMessage(message);
        setStatus("error");
        setLiveAnnouncement(`Gagal menganalisis citra: ${message}`);
      }
    },
    [begin],
  );

  const acceptFile = useCallback(
    (file: File, sample?: SampleItem): SelectedInput => {
      const objectUrl = URL.createObjectURL(file);
      replaceObjectUrl(objectUrl);
      const input: SelectedInput = {
        source: sample ? "sample" : "upload",
        sampleId: sample?.id,
        className: sample?.class_name,
        file,
        safeFilename: sanitizeFilename(file.name),
        objectUrl,
        width: sample?.width ?? null,
        height: sample?.height ?? null,
        sizeBytes: file.size,
      };
      setSelectedInput(input);
      setStatus("ready");
      setPrediction(null);
      setErrorMessage(null);
      setSelectionVersion((v) => v + 1);
      setLiveAnnouncement(`Citra ${input.safeFilename} siap dianalisis.`);
      return input;
    },
    [replaceObjectUrl],
  );

  const selectFile = useCallback(
    async (file: File, analyzeNow = false) => {
      const { id } = begin();
      const input = acceptFile(file);
      if (analyzeNow) {
        scrollToTarget("#alat-uji", -16);
        await analyzeInput(input);
        return;
      }
      const size = await readImageDimensions(input.objectUrl);
      if (requestIdRef.current === id && size) {
        setSelectedInput((prev) => (prev?.objectUrl === input.objectUrl ? { ...prev, ...size } : prev));
      }
    },
    [acceptFile, analyzeInput, begin],
  );

  const selectSample = useCallback(
    async (sample: SampleItem, shouldScroll = false, analyzeNow = false) => {
      const { id, signal } = begin();
      const pending = { analyze: analyzeNow };
      pendingRef.current = pending;
      if (shouldScroll) scrollToTarget("#alat-uji", -16);
      try {
        const file = await fetchSampleAsFile(sample, signal);
        if (requestIdRef.current !== id) return;
        pendingRef.current = null;
        const input = acceptFile(file, sample);
        if (warmRef.current || pending.analyze) await analyzeInput(input);
      } catch (err) {
        if (isAbort(err) || requestIdRef.current !== id) return;
        pendingRef.current = null;
        const message = err instanceof Error ? err.message : "Citra contoh tidak dapat dimuat.";
        setSelectedInput(null);
        setErrorMessage(message);
        setStatus("error");
        setLiveAnnouncement(message);
      }
    },
    [acceptFile, analyzeInput, begin],
  );

  const clear = useCallback(() => {
    begin();
    replaceObjectUrl(null);
    setSelectedInput(null);
    setPrediction(null);
    setErrorMessage(null);
    setStatus("empty");
    setLiveAnnouncement("Citra dihapus. Pilih contoh atau unggah berkas baru.");
  }, [begin, replaceObjectUrl]);

  const analyze = useCallback(() => {
    if (pendingRef.current) {
      pendingRef.current.analyze = true;
      return;
    }
    if (selectedInput && status !== "loading") void analyzeInput(selectedInput);
  }, [analyzeInput, selectedInput, status]);

  const downloadJson = useCallback(() => {
    if (!prediction || status !== "success" || !selectedInput) return;
    const payload = {
      source: selectedInput.source,
      filename: selectedInput.safeFilename,
      actual_class: selectedInput.className,
      image: prediction.image,
      agreement: prediction.agreement,
      models: Object.fromEntries(
        Object.entries(prediction.models).map(([name, { predicted_class, confidence, probabilities }]) => [
          name,
          { predicted_class, confidence, probabilities },
        ]),
      ),
      disclaimer: prediction.disclaimer,
    };
    const url = URL.createObjectURL(new Blob([JSON.stringify(payload, null, 2)], { type: "application/json;charset=utf-8" }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `eurosat-prediksi-${selectedInput.safeFilename.replace(/\.[^.]+$/, "")}.json`;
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
    download,
    selectFile,
    selectSample,
    clear,
    analyze,
    downloadJson,
  };
}

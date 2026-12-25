import type { LoadProgress, MetricsResponse, PredictionResponse, PredictionsFile, SampleItem } from "./types";
export function resolveApiUrl(path: string) { return path; }
export class ApiError extends Error {
  constructor(message: string, public status: number) { super(message); this.name = "ApiError"; }
}
async function getJson<T>(url: string, signal?: AbortSignal): Promise<T> {
  const response = await fetch(url, { signal });
  if (!response.ok) throw new ApiError("Aset EuroSAT tidak dapat dimuat.", response.status);
  return response.json() as Promise<T>;
}
export function fetchSamples(signal?: AbortSignal) { return getJson<SampleItem[]>("/eurosat/samples.json", signal); }
export function fetchMetrics(signal?: AbortSignal) { return getJson<MetricsResponse>("/eurosat/metrics.json", signal); }
export function fetchPredictions(signal?: AbortSignal) { return getJson<PredictionsFile>("/eurosat/predictions.json", signal); }
export async function fetchSampleAsFile(sample: SampleItem, signal?: AbortSignal): Promise<File> {
  const response = await fetch(sample.url, {signal});
  if (!response.ok) throw new ApiError("Citra contoh tidak dapat dimuat.", response.status);
  return new File([await response.blob()], sample.filename, {type: sample.mime_type});
}
export async function postPredict(file: File, signal?: AbortSignal, onProgress?: (progress: LoadProgress) => void): Promise<PredictionResponse> {
  const { predictInBrowser } = await import("./browser-inference");
  return predictInBrowser(file, signal, onProgress);
}

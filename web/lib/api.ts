import type {
  HealthResponse,
  MetricsResponse,
  PredictionResponse,
  SampleItem,
  SamplesResponse,
} from "./types";

const DEFAULT_API_BASE = "http://127.0.0.1:8000";

export function getApiBaseUrl(): string {
  const configured = process.env.NEXT_PUBLIC_API_BASE_URL?.trim();
  if (!configured) return DEFAULT_API_BASE;
  return configured.replace(/\/+$/, "");
}

export function resolveApiUrl(path: string): string {
  if (path.startsWith("http://") || path.startsWith("https://")) {
    return path;
  }
  const normalized = path.startsWith("/") ? path : `/${path}`;
  return `${getApiBaseUrl()}${normalized}`;
}

export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

async function extractErrorDetail(response: Response, fallback: string): Promise<string> {
  try {
    const body = (await response.json()) as { detail?: unknown };
    if (typeof body.detail === "string" && body.detail.trim()) {
      return body.detail;
    }
  } catch {
    // Ignore JSON parse failures on non-JSON error responses.
  }
  return fallback;
}

export async function fetchHealth(signal?: AbortSignal): Promise<HealthResponse> {
  const response = await fetch(resolveApiUrl("/api/health"), {
    method: "GET",
    signal,
    cache: "no-store",
  });
  const data = (await response.json()) as HealthResponse;
  return data;
}

export async function fetchSamples(signal?: AbortSignal): Promise<SampleItem[]> {
  const response = await fetch(resolveApiUrl("/api/samples"), {
    method: "GET",
    signal,
    cache: "no-store",
  });
  if (!response.ok) {
    const detail = await extractErrorDetail(response, "Gagal memuat daftar citra contoh.");
    throw new ApiError(detail, response.status);
  }
  const payload = (await response.json()) as SamplesResponse;
  return payload.samples;
}

/**
 * Downloads the exact original sample bytes from the backend allowlist and wraps
 * them in a File object so samples travel through the exact same upload path
 * without recompression.
 */
export async function fetchSampleAsFile(
  sample: SampleItem,
  signal?: AbortSignal,
): Promise<File> {
  const response = await fetch(resolveApiUrl(sample.url), {
    method: "GET",
    signal,
  });
  if (!response.ok) {
    const detail = await extractErrorDetail(response, "Citra contoh tidak dapat diambil dari server.");
    throw new ApiError(detail, response.status);
  }
  const blob = await response.blob();
  return new File([blob], sample.filename, {
    type: sample.mime_type || blob.type || "image/jpeg",
  });
}

export async function postPredict(
  file: File,
  signal?: AbortSignal,
): Promise<PredictionResponse> {
  const formData = new FormData();
  formData.append("file", file, file.name);

  let response: Response;
  try {
    response = await fetch(resolveApiUrl("/api/predict"), {
      method: "POST",
      body: formData,
      signal,
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") {
      throw err;
    }
    throw new ApiError(
      "Tidak dapat terhubung ke layanan inferensi. Pastikan backend FastAPI berjalan di port lokal.",
      0,
    );
  }

  if (!response.ok) {
    const fallbackByCode: Record<number, string> = {
      413: "Ukuran berkas melebihi batas maksimum 5 MiB.",
      415: "Format berkas tidak didukung. Gunakan citra JPEG atau PNG.",
      422: "Berkas citra rusak atau tidak dapat diproses.",
      503: "Kedua model belum siap untuk perbandingan.",
    };
    const fallback =
      fallbackByCode[response.status] ??
      `Permintaan inferensi gagal (kode ${response.status}).`;
    const detail = await extractErrorDetail(response, fallback);
    throw new ApiError(detail, response.status);
  }

  return (await response.json()) as PredictionResponse;
}

export async function fetchMetrics(signal?: AbortSignal): Promise<MetricsResponse> {
  const response = await fetch(resolveApiUrl("/api/metrics"), {
    method: "GET",
    signal,
    cache: "no-store",
  });
  if (!response.ok) {
    const detail = await extractErrorDetail(response, "Gagal memuat ringkasan evaluasi eksperimen.");
    throw new ApiError(detail, response.status);
  }
  return (await response.json()) as MetricsResponse;
}

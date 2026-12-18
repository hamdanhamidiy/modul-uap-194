export type ModelName = "ResNet18" | "MobileNetV2";

export interface HealthModelStatus {
  loaded: boolean;
  image_size?: number;
  num_classes?: number;
  reason?: string;
}

export interface HealthResponse {
  status: "ready" | "degraded";
  ready: boolean;
  models: Record<ModelName, HealthModelStatus>;
}

export interface SampleItem {
  id: string;
  label: string;
  accessible_name: string;
  filename: string;
  url: string;
  width: number;
  height: number;
  size_bytes: number;
  mime_type: string;
}

export interface SamplesResponse {
  samples: SampleItem[];
}

export interface ModelPrediction {
  predicted_class: string;
  confidence: number;
  probabilities: Record<string, number>;
}

export interface ImageMetadata {
  width: number;
  height: number;
  format: string;
  size_bytes: number;
}

export interface PredictionResponse {
  models: Record<ModelName, ModelPrediction>;
  agreement: boolean;
  classes: string[];
  image: ImageMetadata;
  inference_ms: number;
  disclaimer: string;
}

export interface ModelMetricRow {
  model: string;
  test_accuracy: number;
  test_macro_precision: number;
  test_macro_recall: number;
  test_macro_f1: number;
  best_validation_macro_f1: number;
}

export interface PerClassMetric {
  class_name: string;
  precision: number;
  recall: number;
  f1_score: number;
  support: number;
}

export interface HistoryRow {
  stage: string;
  epoch: number;
  train_loss: number;
  train_accuracy: number;
  train_macro_f1: number;
  val_loss: number;
  val_accuracy: number;
  val_macro_f1: number;
}

export interface ChartAsset {
  id: string;
  model: string;
  kind: "training_curves" | "confusion_matrix";
  title: string;
  alt: string;
  url: string;
}

export interface MetricsResponse {
  title: string;
  dataset: string;
  dataset_count: number;
  seed: number;
  image_size: number;
  class_names: string[];
  split_counts: {
    train: number;
    val: number;
    test: number;
  };
  unit: "proportion";
  sources: string[];
  protocol: {
    batch_size?: number;
    epochs_head?: number;
    epochs_fine?: number;
    optimizer?: string;
    pretraining?: string;
    augmentation?: string;
    selection?: string;
    evaluation?: string;
  };
  models: ModelMetricRow[];
  per_class: Record<string, PerClassMetric[]>;
  history: Record<string, HistoryRow[]>;
  charts: ChartAsset[];
  csv_download_url: string;
}

export type DemoStatus = "empty" | "ready" | "loading" | "success" | "error";

export interface SelectedInput {
  source: "upload" | "sample";
  sampleId?: string;
  file: File;
  safeFilename: string;
  objectUrl: string;
  width: number | null;
  height: number | null;
  sizeBytes: number;
}

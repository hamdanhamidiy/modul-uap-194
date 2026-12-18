"use client";

export type EvalMetricKey =
  | "test_accuracy"
  | "test_macro_f1"
  | "test_macro_precision"
  | "test_macro_recall";

export interface EvalMetricOption {
  key: EvalMetricKey;
  label: string;
  description: string;
}

export const EVAL_METRICS: EvalMetricOption[] = [
  {
    key: "test_accuracy",
    label: "Accuracy",
    description: "Akurasi uji pada 4.050 citra",
  },
  {
    key: "test_macro_f1",
    label: "Macro-F1",
    description: "Rata-rata harmonik F1 lintas 10 kelas",
  },
  {
    key: "test_macro_precision",
    label: "Macro-Precision",
    description: "Rata-rata presisi lintas 10 kelas",
  },
  {
    key: "test_macro_recall",
    label: "Macro-Recall",
    description: "Rata-rata recall lintas 10 kelas",
  },
];

interface MetricSelectorProps {
  selected: EvalMetricKey;
  onChange: (key: EvalMetricKey) => void;
}

export function MetricSelector({ selected, onChange }: MetricSelectorProps) {
  return (
    <div
      role="tablist"
      aria-label="Pilih metrik evaluasi model"
      className="inline-flex flex-wrap items-center gap-1 rounded-full border border-obsidian-border bg-obsidian-surface p-1"
    >
      {EVAL_METRICS.map((option) => {
        const active = selected === option.key;
        return (
          <button
            key={option.key}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(option.key)}
            className={`min-h-[40px] rounded-full px-4 text-[13px] font-medium transition-[background-color,color] duration-250 ease-editorial focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-dark sm:px-5 sm:text-[14px] ${
              active
                ? "bg-white text-obsidian"
                : "text-obsidian-muted hover:text-white"
            }`}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

import type { MetricsResponse } from "@/lib/types";
import { formatInteger } from "@/lib/eurosat";
import styles from "./evaluation.module.css";

export function Protocol({ metrics }: { metrics: MetricsResponse }) {
  const { split_counts: split, protocol, dataset_count: total } = metrics;
  const parts = [
    { key: "train", label: "Latih", note: "memperbarui bobot", count: split.train },
    { key: "val", label: "Validasi", note: "memilih checkpoint", count: split.val },
    { key: "test", label: "Uji", note: "membandingkan model", count: split.test },
  ];
  const facts: Array<[string, string]> = [
    ["Masukan model", `RGB ${metrics.image_size} × ${metrics.image_size} piksel, diperbesar dari 64 × 64`],
    ["Bobot awal", protocol.pretraining ?? "ImageNet1K V1"],
    ["Pelatihan", `${protocol.epochs_head ?? 3} epoch lapisan keluaran, lalu ${protocol.epochs_fine ?? 5} epoch fine-tuning`],
    ["Optimizer", `${protocol.optimizer ?? "AdamW"}, ukuran batch ${protocol.batch_size ?? 64}`],
    ["Pemilihan checkpoint", "Macro-F1 validasi tertinggi"],
    ["Seed", `${metrics.seed}, pembagian terstratifikasi`],
  ];

  return (
    <div>
      <p className="max-w-[62ch] text-[17px] leading-[1.55] text-slate">
        {formatInteger(total)} citra EuroSAT RGB dibagi sekali untuk kedua model, jadi perbandingannya memakai citra yang
        persis sama.
      </p>
      <div className={styles.split} aria-hidden="true">
        {parts.map((p) => (
          <span key={p.key} data-part={p.key} className={styles.part} style={{ flexGrow: p.count }} />
        ))}
      </div>
      <div className={styles.splitLabels}>
        {parts.map((p) => (
          <p key={p.key} data-part={p.key} className={`${styles.part} text-[15px] leading-[1.45] text-slate`}>
            <span className="block text-[17px] font-semibold text-ink">
              <span className={styles.splitKey} aria-hidden="true" />
              {p.label}
            </span>
            <span className="tabular-nums">{formatInteger(p.count)} citra</span>
            <span className="hidden sm:block">{p.note}</span>
          </p>
        ))}
      </div>
      <dl className={styles.facts}>
        {facts.map(([term, detail]) => (
          <div key={term}>
            <dt>{term}</dt>
            <dd>{detail}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-6 max-w-[66ch] text-[17px] leading-[1.55]">
        Pengujian memakai satu seed dan belum diuji signifikansinya. Hasil ini berlaku untuk EuroSAT RGB, belum untuk
        wilayah atau sensor lain.
      </p>
    </div>
  );
}

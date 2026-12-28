"use client";

import { REPO_URL } from "@/lib/eurosat";
import { scrollToTarget } from "@/lib/animation";
import { BrandMark } from "./BrandMark";

export function Footer() {
  return (
    <footer className="bg-ink text-paper" data-tone="dark">
      <div className="shell grid gap-x-16 gap-y-12 py-16 md:grid-cols-[1.3fr_1fr] md:py-20">
        <div>
          <p className="flex items-center gap-3 text-[clamp(26px,3vw,40px)] font-bold tracking-[-0.03em] [font-stretch:112%]">
            <BrandMark className="h-[1.15em] w-[1.15em]" />
            EuroSAT Studio
          </p>
          <p className="mt-6 text-[17px] leading-[1.6] text-fog">
            Ujian Akhir Praktikum Machine Learning 2026
            <br />
            <span className="font-semibold text-paper">Ahmad Hamdan Hamidiy</span>, 202310370311194
            <br />
            Informatika, Universitas Muhammadiyah Malang
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-x-7 gap-y-2">
            <a href={REPO_URL} target="_blank" rel="noopener noreferrer" className="link">
              Kode di GitHub
            </a>
            <button type="button" onClick={() => scrollToTarget(0, 0)} className="link">
              Kembali ke atas
            </button>
          </div>
        </div>

        <dl className="grid content-start gap-5 text-[15px] leading-[1.5]">
          <div>
            <dt className="text-fog">Data</dt>
            <dd>
              EuroSAT RGB,{" "}
              <a
                href="https://github.com/phelber/EuroSAT"
                target="_blank"
                rel="noopener noreferrer"
                className="underline underline-offset-4"
              >
                Helber dkk.
              </a>
            </dd>
          </div>
          <div>
            <dt className="text-fog">Model</dt>
            <dd>ResNet-18 dan MobileNetV2, dilatih dengan PyTorch, dijalankan dengan ONNX Runtime Web</dd>
          </div>
          <div>
            <dt className="text-fog">Gambar pendukung</dt>
            <dd>
              Foto udara kelas: LINZ Data Service, CC BY 4.0. Peta Malang: data Copernicus Sentinel 2021 dan 2026 yang diolah.
              Foto pembuka: Unsplash. Blok jawaban dirender dengan Blender.
            </dd>
          </div>
          <div>
            <dt className="text-fog">Skala satu petak</dt>
            <dd className="mt-2 flex items-end gap-3">
              {/* 64 piksel layar = 64 piksel citra = 640 meter di permukaan. */}
              <span className="block h-2.5 w-16 border-2 border-t-0 border-paper" aria-hidden="true" />
              <span className="px text-[22px]">64 piksel = 640 m</span>
            </dd>
          </div>
        </dl>
      </div>
    </footer>
  );
}

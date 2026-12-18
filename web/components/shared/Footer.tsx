"use client";

import { ArrowUp } from "lucide-react";
import { GithubIcon } from "./GithubIcon";
import { REPO_URL } from "@/lib/eurosat";
import { scrollToTarget } from "@/lib/animation";

export function Footer() {
  return (
    <footer className="border-t border-obsidian-border bg-obsidian text-white">
      <div className="mx-auto max-w-editorial px-5 py-14 md:px-[5vw] md:py-16 lg:px-[6vw]">
        <div className="flex flex-col gap-10 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-[20px] font-semibold tracking-[-0.04em] text-white">
              EuroSAT Studio
            </p>
            <p className="mt-2 max-w-[40ch] text-[15px] text-obsidian-muted">
              Klasifikasi tutupan lahan berbasis citra satelit.
            </p>

            <div className="mt-6 space-y-1 text-[14px] text-obsidian-muted">
              <p className="text-white/90">Ahmad Hamdan Hamidiy</p>
              <p className="font-mono text-[13px] tabular-nums">202310370311194</p>
              <p>Universitas Muhammadiyah Malang</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <a
              href={REPO_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-obsidian-border bg-obsidian-surface px-4 text-[14px] font-medium text-white transition-colors hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-dark"
            >
              <GithubIcon className="h-4 w-4" />
              <span>GitHub</span>
            </a>

            <button
              type="button"
              onClick={() => scrollToTarget(0, 0)}
              className="group inline-flex min-h-[44px] items-center gap-2 rounded-full border border-obsidian-border bg-obsidian-surface px-4 text-[14px] font-medium text-obsidian-muted transition-colors hover:bg-white/10 hover:text-white active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-dark"
            >
              <span>Kembali ke atas</span>
              <ArrowUp className="h-4 w-4 transition-transform duration-200 group-hover:-translate-y-0.5" />
            </button>
          </div>
        </div>

        <div className="mt-10 flex flex-col gap-2 border-t border-obsidian-border pt-6 text-[12px] text-obsidian-muted/75 sm:flex-row sm:items-center sm:justify-between">
          <p>Dataset: EuroSAT RGB (Helber et al.) · Model: ResNet-18 &amp; MobileNetV2 (PyTorch)</p>
          <p>Tekstur Bumi 3D: NASA Visible Earth Blue Marble (Domain Publik)</p>
        </div>
      </div>
    </footer>
  );
}

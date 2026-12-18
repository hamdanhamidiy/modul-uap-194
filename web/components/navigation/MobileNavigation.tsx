"use client";

import { useEffect } from "react";
import { ArrowUpRight, X } from "lucide-react";
import { GithubIcon } from "@/components/shared/GithubIcon";
import { REPO_URL } from "@/lib/eurosat";

export interface NavLinkItem {
  id: "beranda" | "klasifikasi" | "evaluasi";
  label: string;
  href: string;
}

interface MobileNavigationProps {
  open: boolean;
  activeSection: NavLinkItem["id"];
  links: NavLinkItem[];
  onClose: () => void;
  onNavigate: (href: string) => void;
}

export function MobileNavigation({
  open,
  activeSection,
  links,
  onClose,
  onNavigate,
}: MobileNavigationProps) {
  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 md:hidden"
      role="dialog"
      aria-modal="true"
      aria-label="Menu navigasi"
    >
      <div
        className="absolute inset-0 bg-ink/30 backdrop-blur-[2px]"
        onClick={onClose}
        aria-hidden="true"
      />
      <div className="relative mx-4 mt-4 rounded-2xl border border-border bg-surface p-5 shadow-[0_20px_50px_rgba(17,17,17,0.14)] animate-soft-fade">
        <div className="flex items-center justify-between border-b border-border pb-3.5">
          <span className="text-[15px] font-semibold tracking-[-0.03em] text-ink">
            EuroSAT Studio
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup menu navigasi"
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full text-secondary transition-colors hover:bg-subtle hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="mt-3 flex flex-col gap-1" aria-label="Navigasi seluler">
          {links.map((item) => {
            const isActive = activeSection === item.id;
            return (
              <a
                key={item.id}
                href={item.href}
                onClick={(event) => {
                  event.preventDefault();
                  onClose();
                  onNavigate(item.href);
                }}
                className={`flex min-h-[48px] items-center justify-between rounded-xl px-3.5 text-[16px] font-medium transition-colors ${
                  isActive
                    ? "bg-subtle text-ink"
                    : "text-secondary hover:bg-subtle/60 hover:text-ink"
                }`}
              >
                <span>{item.label}</span>
                {isActive ? (
                  <span className="h-1.5 w-1.5 rounded-full bg-accent" aria-hidden="true" />
                ) : null}
              </a>
            );
          })}
        </nav>

        <div className="mt-4 flex items-center gap-2.5 border-t border-border pt-4">
          <a
            href={REPO_URL}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Repository GitHub EuroSAT Studio"
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full border border-border bg-canvas text-ink transition-colors hover:bg-subtle"
          >
            <GithubIcon className="h-4 w-4" />
          </a>
          <a
            href="#klasifikasi"
            onClick={(event) => {
              event.preventDefault();
              onClose();
              onNavigate("#klasifikasi");
            }}
            className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-full bg-ink px-4 text-[14px] font-medium text-white transition-colors hover:bg-ink/90 active:scale-[0.98]"
          >
            <span>Coba sekarang</span>
            <ArrowUpRight className="h-4 w-4" />
          </a>
        </div>
      </div>
    </div>
  );
}

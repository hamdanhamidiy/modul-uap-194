"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowRight, Menu } from "lucide-react";
import { GithubIcon } from "@/components/shared/GithubIcon";
import { REPO_URL } from "@/lib/eurosat";
import { scrollToTarget } from "@/lib/animation";
import { MobileNavigation, type NavLinkItem } from "./MobileNavigation";

const NAV_LINKS: NavLinkItem[] = [
  { id: "beranda", label: "Beranda", href: "#beranda" },
  { id: "klasifikasi", label: "Klasifikasi", href: "#klasifikasi" },
  { id: "evaluasi", label: "Evaluasi", href: "#evaluasi" },
];

function EurosatMark({ dark }: { dark: boolean }) {
  return (
    <svg
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <circle
        cx="12"
        cy="12"
        r="9.25"
        stroke={dark ? "#FFFFFF" : "#111111"}
        strokeWidth="1.4"
      />
      <ellipse
        cx="12"
        cy="12"
        rx="4.4"
        ry="9.25"
        stroke={dark ? "#A1A1AA" : "#737373"}
        strokeWidth="1.2"
      />
      <path
        d="M3.4 12H20.6"
        stroke={dark ? "#A1A1AA" : "#737373"}
        strokeWidth="1.2"
      />
      <circle cx="17.5" cy="6.8" r="2" fill={dark ? "#60A5FA" : "#2563EB"} />
    </svg>
  );
}

export function Navbar() {
  const [scrolled, setScrolled] = useState(false);
  const [activeSection, setActiveSection] = useState<NavLinkItem["id"]>("beranda");
  const [overDark, setOverDark] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const scrolledRef = useRef(false);
  const darkRef = useRef(false);
  const activeRef = useRef<NavLinkItem["id"]>("beranda");

  useEffect(() => {
    const updateScrollState = () => {
      const y = window.scrollY;
      const isScrolled = y > 36;
      if (isScrolled !== scrolledRef.current) {
        scrolledRef.current = isScrolled;
        setScrolled(isScrolled);
      }

      const evalEl = document.getElementById("evaluasi");
      const clsEl = document.getElementById("klasifikasi");

      let nextActive: NavLinkItem["id"] = "beranda";
      let nextDark = false;

      if (evalEl) {
        const evalRect = evalEl.getBoundingClientRect();
        if (evalRect.top <= 110 && evalRect.bottom > 80) {
          nextDark = true;
        }
        if (evalRect.top <= window.innerHeight * 0.45) {
          nextActive = "evaluasi";
        }
      }

      if (nextActive === "beranda" && clsEl) {
        const clsRect = clsEl.getBoundingClientRect();
        if (clsRect.top <= window.innerHeight * 0.45) {
          nextActive = "klasifikasi";
        }
      }

      if (nextActive !== activeRef.current) {
        activeRef.current = nextActive;
        setActiveSection(nextActive);
      }
      if (nextDark !== darkRef.current) {
        darkRef.current = nextDark;
        setOverDark(nextDark);
      }
    };

    updateScrollState();
    window.addEventListener("scroll", updateScrollState, { passive: true });
    window.addEventListener("resize", updateScrollState, { passive: true });
    return () => {
      window.removeEventListener("scroll", updateScrollState);
      window.removeEventListener("resize", updateScrollState);
    };
  }, []);

  const handleNavigate = (href: string) => {
    if (href === "#beranda") {
      scrollToTarget(0, 0);
      return;
    }
    scrollToTarget(href, -80);
  };

  return (
    <>
      <header className="pointer-events-none fixed inset-x-0 top-0 z-40 flex justify-center px-4 md:px-[5vw]">
        <div
          className={`pointer-events-auto flex items-center justify-between transition-[max-width,margin-top,padding,background-color,border-color,box-shadow,border-radius] duration-[420ms] ease-editorial ${
            scrolled
              ? overDark
                ? "mt-3 w-full max-w-[920px] rounded-full border border-white/15 bg-[#14161B]/95 px-4 py-2 text-white shadow-[0_14px_38px_rgba(0,0,0,0.42)] backdrop-blur-md md:px-5"
                : "mt-3 w-full max-w-[920px] rounded-full border border-border bg-white/95 px-4 py-2 text-ink shadow-[0_8px_30px_rgba(17,17,17,0.08)] backdrop-blur-md md:px-5"
              : "mt-0 w-full max-w-editorial rounded-none border border-transparent bg-transparent px-0 py-4 text-ink shadow-none"
          }`}
        >
          {/* Left: Geometric EuroSAT logo + wordmark */}
          <a
            href="#beranda"
            onClick={(event) => {
              event.preventDefault();
              handleNavigate("#beranda");
            }}
            className="inline-flex min-h-[44px] items-center gap-2.5 whitespace-nowrap text-[15px] font-semibold tracking-[-0.03em] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent"
          >
            <EurosatMark dark={scrolled && overDark} />
            <span>EuroSAT Studio</span>
          </a>

          {/* Center: Navigation links with sliding/active indicator */}
          <nav
            aria-label="Navigasi utama"
            className="hidden items-center gap-1 md:flex"
          >
            {NAV_LINKS.map((item) => {
              const isActive = activeSection === item.id;
              return (
                <a
                  key={item.id}
                  href={item.href}
                  onClick={(event) => {
                    event.preventDefault();
                    handleNavigate(item.href);
                  }}
                  aria-current={isActive ? "page" : undefined}
                  className={`relative inline-flex min-h-[40px] items-center rounded-full px-4 text-[14px] font-medium transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
                    scrolled && overDark
                      ? isActive
                        ? "text-white"
                        : "text-obsidian-muted hover:text-white"
                      : isActive
                        ? "text-ink"
                        : "text-secondary hover:text-ink"
                  }`}
                >
                  <span>{item.label}</span>
                  <span
                    aria-hidden="true"
                    className={`absolute inset-x-4 bottom-1.5 h-[1.5px] rounded-full transition-[transform,opacity] duration-300 ease-editorial ${
                      scrolled && overDark ? "bg-accent-dark" : "bg-ink"
                    } ${isActive ? "scale-x-100 opacity-100" : "scale-x-0 opacity-0"}`}
                  />
                </a>
              );
            })}
          </nav>

          {/* Right: GitHub icon + Primary action "Coba sekarang" */}
          <div className="hidden items-center gap-2 md:flex">
            <a
              href={REPO_URL}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Repository GitHub EuroSAT Studio"
              className={`inline-flex h-10 w-10 items-center justify-center rounded-full transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
                scrolled && overDark
                  ? "text-obsidian-muted hover:bg-white/10 hover:text-white"
                  : "text-secondary hover:bg-subtle hover:text-ink"
              }`}
            >
              <GithubIcon className="h-[18px] w-[18px]" />
            </a>

            <a
              href="#klasifikasi"
              onClick={(event) => {
                event.preventDefault();
                handleNavigate("#klasifikasi");
              }}
              className={`group inline-flex min-h-[40px] items-center gap-1.5 rounded-full px-4 py-2 text-[14px] font-medium transition-[background-color,color,transform] duration-200 ease-editorial active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
                scrolled && overDark
                  ? "bg-white text-obsidian hover:bg-white/90"
                  : "bg-ink text-white hover:bg-ink/90"
              }`}
            >
              <span>Coba sekarang</span>
              <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 ease-editorial group-hover:translate-x-0.5" />
            </a>
          </div>

          {/* Mobile compact menu trigger */}
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            aria-label="Buka menu navigasi"
            aria-expanded={mobileOpen}
            className={`inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full transition-colors md:hidden focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
              scrolled && overDark
                ? "text-white hover:bg-white/10"
                : "text-ink hover:bg-subtle"
            }`}
          >
            <Menu className="h-5 w-5" />
          </button>
        </div>
      </header>

      <MobileNavigation
        open={mobileOpen}
        activeSection={activeSection}
        links={NAV_LINKS}
        onClose={() => setMobileOpen(false)}
        onNavigate={handleNavigate}
      />
    </>
  );
}

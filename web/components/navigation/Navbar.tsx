"use client";

import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { BrandMark } from "@/components/shared/BrandMark";
import { GithubIcon } from "@/components/shared/GithubIcon";
import { REPO_URL } from "@/lib/eurosat";
import { scrollToTarget } from "@/lib/animation";
import styles from "./navbar.module.css";

const LINKS = [
  { id: "kelas", label: "Sepuluh kelas" },
  { id: "klasifikasi", label: "Klasifikasi" },
  { id: "jelajah", label: "Peta Malang" },
  { id: "evaluasi", label: "Evaluasi" },
] as const;

type SectionId = (typeof LINKS)[number]["id"] | "beranda";

export function Navbar() {
  const [solid, setSolid] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [active, setActive] = useState<SectionId>("beranda");
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDialogElement>(null);

  // Bar menepi saat menggulir turun supaya isi mendapat ruang, dan kembali saat menggulir naik.
  useEffect(() => {
    let previous = window.scrollY;
    let pending = 0;
    const update = () => {
      pending = 0;
      const y = window.scrollY;
      setSolid(y > 24);
      if (Math.abs(y - previous) > 6) {
        setHidden(y > previous && y > 160);
        previous = y;
      }
      const line = window.innerHeight * 0.45;
      const current = [...LINKS].reverse().find(({ id }) => {
        const top = document.getElementById(id)?.getBoundingClientRect().top;
        return top !== undefined && top <= line;
      });
      setActive(current?.id ?? "beranda");
    };
    const onScroll = () => {
      if (!pending) pending = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(pending);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  useEffect(() => {
    const menu = menuRef.current;
    if (!menu) return;
    if (open && !menu.open) menu.showModal();
    if (!open && menu.open) menu.close();
  }, [open]);

  const go = (event: React.MouseEvent, id: SectionId) => {
    event.preventDefault();
    setOpen(false);
    if (id === "beranda") scrollToTarget(0, 0);
    else scrollToTarget(`#${id}`);
  };

  return (
    <>
      <header className={styles.bar} data-solid={solid} data-tone={solid ? "light" : "dark"} data-hidden={hidden && !open}>
        <div className="shell flex h-16 items-center justify-between gap-6">
          <a
            href="#beranda"
            onClick={(event) => go(event, "beranda")}
            className="-ml-1 inline-flex min-h-[44px] items-center gap-2.5 rounded-lg px-1 text-[17px] font-bold tracking-[-0.02em]"
          >
            <BrandMark />
            EuroSAT Studio
          </a>

          <nav aria-label="Navigasi utama" className="hidden items-center gap-1 md:flex">
            {LINKS.map(({ id, label }) => (
              <a
                key={id}
                href={`#${id}`}
                onClick={(event) => go(event, id)}
                aria-current={active === id ? "true" : undefined}
                className={styles.link}
              >
                {label}
              </a>
            ))}
            <a
              href={REPO_URL}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Repositori GitHub"
              className="ml-2 inline-flex h-11 w-11 items-center justify-center rounded-lg transition-colors hover:bg-ink/10"
            >
              <GithubIcon className="h-5 w-5" />
            </a>
          </nav>

          <button
            type="button"
            onClick={() => setOpen(true)}
            aria-haspopup="dialog"
            className="-mr-2 inline-flex min-h-[44px] items-center rounded-lg px-3 font-semibold md:hidden"
          >
            Menu
          </button>
        </div>
      </header>

      <dialog
        ref={menuRef}
        aria-label="Menu navigasi"
        className={styles.menu}
        onClose={() => setOpen(false)}
        onClick={(event) => {
          if (event.target === event.currentTarget) setOpen(false);
        }}
      >
        <div className={styles.sheet}>
          <div className="flex h-16 items-center justify-between">
            <span className="inline-flex items-center gap-2.5 text-[17px] font-bold tracking-[-0.02em]">
              <BrandMark />
              EuroSAT Studio
            </span>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Tutup menu"
              className="-mr-2 inline-flex h-11 w-11 items-center justify-center rounded-lg"
            >
              <X className="h-6 w-6" />
            </button>
          </div>
          <nav aria-label="Navigasi seluler" className="mt-3 flex flex-col">
            {LINKS.map(({ id, label }) => (
              <a
                key={id}
                href={`#${id}`}
                onClick={(event) => go(event, id)}
                aria-current={active === id ? "true" : undefined}
                className={styles.sheetLink}
              >
                {label}
              </a>
            ))}
            <a href={REPO_URL} target="_blank" rel="noopener noreferrer" className={styles.sheetLink}>
              GitHub
            </a>
          </nav>
        </div>
      </dialog>
    </>
  );
}

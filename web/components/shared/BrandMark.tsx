/** Satu petak lahan: sungai yang mulus di atas, berubah jadi piksel di bawah. Sama dengan app/icon.svg. */
export function BrandMark({ className = "h-8 w-8" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={`shrink-0 ${className}`} aria-hidden="true">
      <rect width="32" height="32" rx="7" fill="#A3CC72" />
      <path d="M5.5 0h9.5c0 6.5 5 9.2 5 16h-8c0-6.2-6.5-8.5-6.5-16z" fill="#2F8FE3" />
      <path d="M12 16h8v4h4v8h4v4h-8v-4h-4v-8h-4z" fill="#2F8FE3" />
    </svg>
  );
}

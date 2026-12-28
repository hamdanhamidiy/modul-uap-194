/** Teks tombol yang bergulir ke salinannya saat tombol disentuh kursor. Salinannya tidak dibaca pembaca layar. */
export function Roll({ children }: { children: string }) {
  return (
    <span className="roll">
      <span data-text={children}>{children}</span>
    </span>
  );
}

import type { Metadata } from "next";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import "./globals.css";

export const metadata: Metadata = {
  title: "EuroSAT Studio — Klasifikasi Tutupan Lahan Satelit",
  description:
    "Klasifikasikan tutupan lahan dari citra satelit menggunakan ResNet-18 dan MobileNetV2 pada 10 kelas EuroSAT RGB.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id" className={`${GeistSans.variable} ${GeistMono.variable}`}>
      <body className="font-sans antialiased selection:bg-accent selection:text-white">
        {children}
      </body>
    </html>
  );
}

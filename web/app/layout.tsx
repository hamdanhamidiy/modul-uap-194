import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-geist-sans",
  display: "swap",
});

const geistMono = Geist_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-geist-mono",
  display: "swap",
});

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
    <html lang="id" className={`${geistSans.variable} ${geistMono.variable}`}>
      <body className="font-sans antialiased selection:bg-accent selection:text-white">
        {children}
      </body>
    </html>
  );
}

import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";

const sans = localFont({
  src: "./fonts/EurosatGrotesk.woff2",
  variable: "--font-sans",
  weight: "400 720",
  declarations: [{ prop: "font-stretch", value: "100% 118%" }],
  display: "swap",
});

const pixel = localFont({
  src: "./fonts/HandjetPixel.woff2",
  variable: "--font-pixel",
  weight: "400",
  display: "swap",
  adjustFontFallback: false,
});

const title = "EuroSAT Studio: sungai atau jalan raya?";
const description =
  "Uji ResNet-18 dan MobileNetV2 pada sepuluh jenis tutupan lahan dari citra satelit EuroSAT, langsung di browser.";

export const metadata: Metadata = {
  metadataBase: new URL("https://eurosat-studio.vercel.app"),
  title,
  description,
  openGraph: { title, description, url: "/", siteName: "EuroSAT Studio", locale: "id_ID", type: "website" },
  twitter: { card: "summary_large_image", title, description },
};

export const viewport: Viewport = {
  themeColor: "#d3e1ea",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id" className={`${sans.variable} ${pixel.variable}`}>
      <body className="font-sans">{children}</body>
    </html>
  );
}

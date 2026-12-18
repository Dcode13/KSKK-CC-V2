import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "SI KSKK · Kabupaten Gorontalo Utara",
  description: "Sistem Informasi Pengendalian dan Monev Kebijakan Strategi Kecepatan dan Ketepatan (KSKK) Kabupaten Gorontalo Utara.",
  icons: { icon: "/sites/kskk/logo.png", apple: "/sites/kskk/logo.png" },
};

export const viewport: Viewport = { themeColor: "#102c49" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="id">
      <body>{children}</body>
    </html>
  );
}

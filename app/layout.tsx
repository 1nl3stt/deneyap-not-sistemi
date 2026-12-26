import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "NotKanadı | Ders Notları",
  description: "Ders notlarını, konu özetlerini ve çalışma sorularını tek yerde keşfet.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="tr">
      <body>{children}</body>
    </html>
  );
}

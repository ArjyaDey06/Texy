import type { Metadata } from "next";
import {
  Inter,
  JetBrains_Mono,
  Source_Serif_4,
  Instrument_Serif,
  Geist,
  Geist_Mono,
} from "next/font/google";
import { AuthProvider } from "@/contexts/AuthContext";
import "katex/dist/katex.min.css";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
  display: "swap",
});

const sourceSerif = Source_Serif_4({
  subsets: ["latin"],
  variable: "--font-serif",
  display: "swap",
});

// Landing / marketing typography
const instrumentSerif = Instrument_Serif({
  subsets: ["latin"],
  weight: "400",
  style: ["normal", "italic"],
  variable: "--font-instrument",
  display: "swap",
});

const geist = Geist({
  subsets: ["latin"],
  variable: "--font-geist",
  display: "swap",
});

const geistMono = Geist_Mono({
  subsets: ["latin"],
  variable: "--font-geist-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Texy — Collaborative Research Paper Platform",
  description: "Write research papers collaboratively without touching raw LaTeX. Live LaTeX compilation and PDF previews.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      className={`h-full antialiased ${inter.variable} ${jetbrainsMono.variable} ${sourceSerif.variable} ${instrumentSerif.variable} ${geist.variable} ${geistMono.variable}`}
    >
      <body
        className="min-h-full bg-[#f8fafc] text-slate-900 flex flex-col font-sans"
      >
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}

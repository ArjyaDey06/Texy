import type { Metadata } from "next";
import { AuthProvider } from "@/contexts/AuthContext";
import "katex/dist/katex.min.css";
import "./globals.css";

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
    <html lang="en" className="dark h-full antialiased">
      <body
        className="min-h-full bg-zinc-950 text-zinc-100 flex flex-col font-sans"
      >
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}

import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({ subsets: ["latin"] });

export const metadata: Metadata = {
  title: "KoreksiAI - Koreksi Ujian Otomatis Berbasis AI",
  description:
    "Unggah kunci jawaban dan foto lembar ujian siswa untuk koreksi otomatis berbasis AI.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="id">
      <body className={`${inter.className} bg-slate-50 text-slate-900 antialiased`}>
        <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur">
          <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4">
            <a href="/" className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-600 font-bold text-white shadow-sm">
                K
              </div>
              <div>
                <span className="text-lg font-bold tracking-tight text-slate-900">
                  Koreksi<span className="text-indigo-600">AI</span>
                </span>
                <p className="text-xs text-slate-500">Asisten Koreksi Guru</p>
              </div>
            </a>
          </div>
        </header>
        <main className="mx-auto max-w-6xl px-4 py-8">{children}</main>
      </body>
    </html>
  );
}
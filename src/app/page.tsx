"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  FileCheck2,
  UploadCloud,
  Plus,
  Trash2,
  Loader2,
  Sparkles,
  ChevronRight,
  AlertCircle,
  CheckCircle2,
} from "lucide-react";

interface AnswerKeyItem {
  number: number;
  answer: string;
  points: number;
  type: "pg" | "isian";
}

interface ExamSummary {
  id: string;
  title: string;
  subject: string;
  className: string;
  totalPoints: number;
  createdAt: string;
  _count: { submissions: number };
}

export default function DashboardPage() {
  const [exams, setExams] = useState<ExamSummary[]>([]);
  const [loadingExams, setLoadingExams] = useState(true);

  const [title, setTitle] = useState("");
  const [subject, setSubject] = useState("");
  const [className, setClassName] = useState("");
  const [answerKey, setAnswerKey] = useState<AnswerKeyItem[]>([]);
  const [extracting, setExtracting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const fetchExams = async () => {
    try {
      setLoadingExams(true);
      const res = await fetch("/api/exams");
      const data = await res.json();
      if (data.exams) setExams(data.exams);
    } catch {
      setError("Gagal memuat daftar ujian.");
    } finally {
      setLoadingExams(false);
    }
  };

  useEffect(() => {
    fetchExams();
  }, []);

  const handleKeyImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setError(null);
    setSuccessMsg(null);
    setExtracting(true);

    try {
      const formData = new FormData();
      formData.append("file", file);

      const res = await fetch("/api/exams/extract-key", {
        method: "POST",
        body: formData,
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal memindai kunci jawaban");

      setAnswerKey(data.answerKey);
      setSuccessMsg(
        `Berhasil mengekstrak ${data.answerKey.length} nomor kunci jawaban! Silakan periksa kembali sebelum menyimpan.`
      );
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Terjadi kesalahan");
    } finally {
      setExtracting(false);
      e.target.value = "";
    }
  };

  const updateKeyItem = (
    index: number,
    field: keyof AnswerKeyItem,
    value: string | number
  ) => {
    setAnswerKey((prev) =>
      prev.map((item, i) => (i === index ? { ...item, [field]: value } : item))
    );
  };

  const addManualRow = () => {
    const nextNum =
      answerKey.length > 0 ? Math.max(...answerKey.map((a) => a.number)) + 1 : 1;
    setAnswerKey([
      ...answerKey,
      { number: nextNum, answer: "A", points: 10, type: "pg" },
    ]);
  };

  const removeRow = (index: number) => {
    setAnswerKey((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSaveExam = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);

    if (!title || !subject || !className) {
      setError("Lengkapi judul ujian, mata pelajaran, dan kelas.");
      return;
    }
    if (answerKey.length === 0) {
      setError("Unggah gambar kunci jawaban atau tambahkan minimal 1 soal.");
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/exams", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, subject, className, answerKey }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal menyimpan ujian");

      setTitle("");
      setSubject("");
      setClassName("");
      setAnswerKey([]);
      setSuccessMsg("Ujian & Kunci Jawaban berhasil disimpan!");
      fetchExams();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Terjadi kesalahan");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteExam = async (id: string) => {
    if (!confirm("Hapus ujian beserta seluruh data nilai siswa di dalamnya?")) return;
    try {
      await fetch(`/api/exams/${id}`, { method: "DELETE" });
      fetchExams();
    } catch {
      setError("Gagal menghapus ujian.");
    }
  };

  return (
    <div className="space-y-10">
      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          <AlertCircle className="h-5 w-5 shrink-0" />
          <span>{error}</span>
        </div>
      )}
      {successMsg && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700">
          <CheckCircle2 className="h-5 w-5 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="mb-6 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
            <Sparkles className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900">
              Langkah 1: Buat Ujian & Unggah Kunci Jawaban
            </h1>
            <p className="text-sm text-slate-500">
              Foto lembar kunci jawaban Anda, AI akan membacanya otomatis menjadi master koreksi.
            </p>
          </div>
        </div>

        <form onSubmit={handleSaveExam} className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700">
                Judul Ujian
              </label>
              <input
                type="text"
                placeholder="Contoh: UTS Semester Ganjil"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700">
                Mata Pelajaran
              </label>
              <input
                type="text"
                placeholder="Contoh: Matematika"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700">
                Kelas
              </label>
              <input
                type="text"
                placeholder="Contoh: XII IPA 1"
                value={className}
                onChange={(e) => setClassName(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="rounded-xl border-2 border-dashed border-indigo-200 bg-indigo-50/40 p-6 text-center">
            <label className="flex cursor-pointer flex-col items-center justify-center gap-2">
              {extracting ? (
                <>
                  <Loader2 className="h-9 w-9 animate-spin text-indigo-600" />
                  <span className="text-sm font-semibold text-indigo-700">
                    AI sedang membaca lembar kunci jawaban...
                  </span>
                </>
              ) : (
                <>
                  <UploadCloud className="h-9 w-9 text-indigo-600" />
                  <span className="text-sm font-semibold text-slate-800">
                    Klik untuk Unggah Foto / Scan Lembar Kunci Jawaban
                  </span>
                  <span className="text-xs text-slate-500">
                    Mendukung JPG, PNG, WEBP (Foto LJK, tabel kunci, atau tulisan tangan rapi)
                  </span>
                </>
              )}
              <input
                type="file"
                accept="image/*"
                onChange={handleKeyImageUpload}
                disabled={extracting}
                className="hidden"
              />
            </label>
          </div>

          {answerKey.length > 0 && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-slate-800">
                  Verifikasi Kunci Jawaban ({answerKey.length} Soal • Total{" "}
                  {answerKey.reduce((acc, item) => acc + Number(item.points), 0)} Poin)
                </h3>
                <button
                  type="button"
                  onClick={addManualRow}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  <Plus className="h-3.5 w-3.5" /> Tambah Nomor
                </button>
              </div>

              <div className="max-h-80 overflow-y-auto rounded-xl border border-slate-200">
                <table className="w-full text-left text-sm">
                  <thead className="sticky top-0 bg-slate-100 text-xs uppercase text-slate-600">
                    <tr>
                      <th className="px-4 py-2.5">No</th>
                      <th className="px-4 py-2.5">Tipe</th>
                      <th className="px-4 py-2.5">Kunci Jawaban</th>
                      <th className="px-4 py-2.5">Bobot</th>
                      <th className="px-4 py-2.5 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 bg-white">
                    {answerKey.map((item, idx) => (
                      <tr key={idx}>
                        <td className="px-4 py-2">
                          <input
                            type="number"
                            value={item.number}
                            onChange={(e) =>
                              updateKeyItem(idx, "number", Number(e.target.value))
                            }
                            className="w-16 rounded border border-slate-300 px-2 py-1 text-sm"
                          />
                        </td>
                        <td className="px-4 py-2">
                          <select
                            value={item.type}
                            onChange={(e) =>
                              updateKeyItem(
                                idx,
                                "type",
                                e.target.value as "pg" | "isian"
                              )
                            }
                            className="rounded border border-slate-300 px-2 py-1 text-sm"
                          >
                            <option value="pg">Pilihan Ganda</option>
                            <option value="isian">Isian Singkat</option>
                          </select>
                        </td>
                        <td className="px-4 py-2">
                          <input
                            type="text"
                            value={item.answer}
                            onChange={(e) =>
                              updateKeyItem(idx, "answer", e.target.value)
                            }
                            className="w-full rounded border border-slate-300 px-2.5 py-1 text-sm font-medium"
                          />
                        </td>
                        <td className="px-4 py-2">
                          <input
                            type="number"
                            value={item.points}
                            onChange={(e) =>
                              updateKeyItem(idx, "points", Number(e.target.value))
                            }
                            className="w-20 rounded border border-slate-300 px-2 py-1 text-sm"
                          />
                        </td>
                        <td className="px-4 py-2 text-right">
                          <button
                            type="button"
                            onClick={() => removeRow(idx)}
                            className="text-slate-400 hover:text-red-600"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving || extracting}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-50"
            >
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              Simpan Kunci Jawaban & Lanjut Koreksi
            </button>
          </div>
        </form>
      </section>

      <section className="space-y-4">
        <h2 className="text-lg font-bold text-slate-900">
          Daftar Ujian Siap Koreksi
        </h2>

        {loadingExams ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="h-36 animate-pulse rounded-2xl border border-slate-200 bg-white"
              />
            ))}
          </div>
        ) : exams.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
            Belum ada ujian. Unggah kunci jawaban pertama Anda di atas untuk memulai.
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {exams.map((exam) => (
              <div
                key={exam.id}
                className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-indigo-300"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700">
                      {exam.className}
                    </span>
                    <button
                      onClick={() => handleDeleteExam(exam.id)}
                      className="text-slate-400 hover:text-red-600"
                      title="Hapus Ujian"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                  <h3 className="mt-2 font-bold text-slate-900">{exam.title}</h3>
                  <p className="text-sm text-slate-500">{exam.subject}</p>
                </div>

                <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-3">
                  <span className="flex items-center gap-1.5 text-xs font-medium text-slate-600">
                    <FileCheck2 className="h-4 w-4 text-emerald-600" />
                    {exam._count.submissions} Siswa Dikoreksi
                  </span>
                  <Link
                    href={`/exams/${exam.id}`}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-800"
                  >
                    Koreksi Siswa <ChevronRight className="h-4 w-4" />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
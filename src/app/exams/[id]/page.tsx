"use client";

import React, { useEffect, useState, useRef, use } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  UploadCloud,
  Loader2,
  Download,
  CheckCircle2,
  XCircle,
  Eye,
  X,
  FileStack,
  Users,
  Camera,
  Send,
  Trash2,
} from "lucide-react";

export const dynamic = "force-dynamic";
interface GradedItem {
  number: number;
  studentAnswer: string;
  correctAnswer: string;
  isCorrect: boolean;
  earnedPoints: number;
  maxPoints: number;
  feedback: string;
}

interface Submission {
  id: string;
  studentName: string;
  studentId: string;
  score: number;
  maxScore: number;
  percentage: number;
  details: GradedItem[];
  aiNotes: string;
  createdAt: string;
}

interface ExamDetail {
  id: string;
  title: string;
  subject: string;
  className: string;
  totalPoints: number;
  answerKey: { number: number; answer: string; points: number; type: string }[];
  submissions: Submission[];
}

export default function ExamGradingPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const [exam, setExam] = useState<ExamDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [uploadMode, setUploadMode] = useState<"camera" | "multi-page" | "batch">("camera");
  const [gradingStatus, setGradingStatus] = useState<string | null>(null);
  const [selectedSubmission, setSelectedSubmission] = useState<Submission | null>(null);
  const [error, setError] = useState<string | null>(null);

  // State khusus Live Camera Scanner (Tanpa simpan ke Galeri HP)
  const [cameraActive, setCameraActive] = useState(false);
  const [capturedBlobs, setCapturedBlobs] = useState<{ blob: Blob; previewUrl: string }[]>([]);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const fetchExamDetail = async () => {
    try {
      setLoading(true);
      const res = await fetch(`/api/exams/${id}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setExam(data.exam);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Gagal memuat data");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchExamDetail();
    return () => {
      stopCamera();
    };
  }, [id]);

  // Menyalakan Kamera Belakang HP / Webcam Laptop
  const startCamera = async () => {
    setError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: "environment" }, // Prioritaskan kamera belakang HP
          width: { ideal: 1920 },
          height: { ideal: 1080 },
        },
        audio: false,
      });
      streamRef.current = stream;
      setCameraActive(true);
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      }, 100);
    } catch {
      setError(
        "Gagal membuka kamera. Pastikan izin kamera diaktifkan di browser dan web diakses lewat HTTPS (Vercel) atau localhost."
      );
    }
  };

  // Mematikan Kamera
  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  };

  // Jepret Frame Video langsung ke RAM (Tidak masuk Galeri HP)
  const capturePage = () => {
    const video = videoRef.current;
    if (!video) return;

    const canvas = document.createElement("canvas");
    // Kompresi ukuran ideal agar hemat kuota & cepat dibaca AI
    const maxDim = 1600;
    let width = video.videoWidth;
    let height = video.videoHeight;
    if (width > maxDim || height > maxDim) {
      if (width > height) {
        height = Math.round((height * maxDim) / width);
        width = maxDim;
      } else {
        width = Math.round((width * maxDim) / height);
        height = maxDim;
      }
    }

    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.drawImage(video, 0, 0, width, height);
    canvas.toBlob(
      (blob) => {
        if (blob) {
          const previewUrl = URL.createObjectURL(blob);
          setCapturedBlobs((prev) => [...prev, { blob, previewUrl }]);
        }
      },
      "image/jpeg",
      0.85
    );
  };

  const removeCapturedPage = (index: number) => {
    setCapturedBlobs((prev) => {
      URL.revokeObjectURL(prev[index].previewUrl);
      return prev.filter((_, i) => i !== index);
    });
  };

  // Kirim Jepretan Kamera dari RAM ke AI lalu bersihkan memori
  const submitCameraCaptures = async () => {
    if (capturedBlobs.length === 0) return;

    setError(null);
    setGradingStatus(
      `AI sedang mengoreksi ${capturedBlobs.length} halaman hasil scan siswa...`
    );

    try {
      const formData = new FormData();
      capturedBlobs.forEach((item, idx) => {
        formData.append("files", item.blob, `scan_halaman_${idx + 1}.jpg`);
      });

      const res = await fetch(`/api/exams/${id}/grade`, {
        method: "POST",
        body: formData,
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal mengoreksi hasil scan");

      // Bersihkan memori RAM setelah selesai
      capturedBlobs.forEach((item) => URL.revokeObjectURL(item.previewUrl));
      setCapturedBlobs([]);
      fetchExamDetail();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Terjadi kesalahan");
    } finally {
      setGradingStatus(null);
    }
  };

  // Mode Upload File Manual (1 Siswa Multi-Halaman)
  const handleSingleStudentMultiPages = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setError(null);
    const fileArray = Array.from(files);
    setGradingStatus(
      `AI sedang membaca & menggabungkan ${fileArray.length} halaman jawaban siswa...`
    );

    try {
      const formData = new FormData();
      fileArray.forEach((file) => formData.append("files", file));

      const res = await fetch(`/api/exams/${id}/grade`, {
        method: "POST",
        body: formData,
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal mengoreksi lembar siswa");

      fetchExamDetail();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Terjadi kesalahan");
    } finally {
      setGradingStatus(null);
      e.target.value = "";
    }
  };

  // Mode Upload Batch (Banyak Siswa Sekaligus)
  const handleBatchStudentUpload = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setError(null);
    const fileArray = Array.from(files);

    for (let i = 0; i < fileArray.length; i++) {
      setGradingStatus(
        `Mengoreksi siswa ke-${i + 1} dari ${fileArray.length}...`
      );
      const formData = new FormData();
      formData.append("files", fileArray[i]);

      try {
        const res = await fetch(`/api/exams/${id}/grade`, {
          method: "POST",
          body: formData,
        });
        if (!res.ok) {
          const data = await res.json();
          setError(`Gagal pada file ${fileArray[i].name}: ${data.error}`);
        }
      } catch {
        setError(`Gagal mengunggah file ${fileArray[i].name}`);
      }
    }

    setGradingStatus(null);
    e.target.value = "";
    fetchExamDetail();
  };

  const exportToCSV = () => {
    if (!exam) return;
    const headers = [
      "Nama Siswa",
      "NIS/No Absen",
      "Skor",
      "Skor Maksimal",
      "Nilai (%)",
      "Catatan AI",
    ];
    const rows = exam.submissions.map((s) => [
      `"${s.studentName}"`,
      `"${s.studentId}"`,
      s.score,
      s.maxScore,
      s.percentage,
      `"${(s.aiNotes || "").replace(/"/g, '""')}"`,
    ]);

    const csvContent =
      "data:text/csv;charset=utf-8," +
      [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `Nilai_${exam.title}_${exam.className}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-indigo-600" />
      </div>
    );
  }

  if (!exam) {
    return (
      <div className="rounded-xl bg-red-50 p-6 text-red-700">
        {error || "Ujian tidak ditemukan."}
      </div>
    );
  }

  const averageScore =
    exam.submissions.length > 0
      ? Math.round(
          (exam.submissions.reduce((sum, s) => sum + s.percentage, 0) /
            exam.submissions.length) *
            10
        ) / 10
      : 0;

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link
            href="/"
            className="mb-2 inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-800"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Kembali ke Daftar Ujian
          </Link>
          <h1 className="text-2xl font-bold text-slate-900">{exam.title}</h1>
          <p className="text-sm text-slate-500">
            {exam.subject} • Kelas {exam.className} • {exam.answerKey.length} Soal (Max{" "}
            {exam.totalPoints} Poin)
          </p>
        </div>

        {exam.submissions.length > 0 && (
          <button
            onClick={exportToCSV}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm hover:bg-slate-50"
          >
            <Download className="h-4 w-4" /> Ekspor Nilai (CSV)
          </button>
        )}
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error}
        </div>
      )}

      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              Langkah 2: Scan / Unggah Lembar Jawaban Siswa
            </h2>
            <p className="text-sm text-slate-500">
              Gunakan <b>Scan Kamera Langsung</b> agar foto tidak tersimpan ke galeri/memori HP.
            </p>
          </div>

          {/* Pilihan Mode */}
          <div className="flex flex-wrap rounded-xl bg-slate-100 p-1 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setUploadMode("camera")}
              className={`flex items-center gap-1.5 rounded-lg px-3 py-2 transition ${
                uploadMode === "camera"
                  ? "bg-white text-indigo-700 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <Camera className="h-4 w-4" />
              Scan Kamera (Hemat Memori)
            </button>
            <button
              type="button"
              onClick={() => {
                stopCamera();
                setUploadMode("multi-page");
              }}
              className={`flex items-center gap-1.5 rounded-lg px-3 py-2 transition ${
                uploadMode === "multi-page"
                  ? "bg-white text-indigo-700 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <FileStack className="h-4 w-4" />
              Upload 1 Siswa (Pilgan+Essay)
            </button>
            <button
              type="button"
              onClick={() => {
                stopCamera();
                setUploadMode("batch");
              }}
              className={`flex items-center gap-1.5 rounded-lg px-3 py-2 transition ${
                uploadMode === "batch"
                  ? "bg-white text-emerald-700 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <Users className="h-4 w-4" />
              Upload Banyak Siswa
            </button>
          </div>
        </div>

        {/* MODE 1: LIVE CAMERA SCANNER */}
        {uploadMode === "camera" && (
          <div className="space-y-4">
            {!cameraActive ? (
              <div className="rounded-xl border-2 border-dashed border-indigo-300 bg-indigo-50/40 p-8 text-center">
                <Camera className="mx-auto mb-2 h-10 w-10 text-indigo-600" />
                <p className="text-sm font-semibold text-slate-800">
                  Scan Langsung Tanpa Menyimpan Foto ke Galeri HP
                </p>
                <p className="mx-auto mt-1 max-w-md text-xs text-slate-500">
                  Jepret halaman Pilihan Ganda, balik kertas lalu jepret halaman Essay, kemudian tekan Koreksi. Foto langsung dihapus dari memori setelah dinilai.
                </p>
                <button
                  type="button"
                  onClick={startCamera}
                  className="mt-4 inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700"
                >
                  <Camera className="h-4 w-4" /> Buka Kamera Scanner
                </button>
              </div>
            ) : (
              <div className="overflow-hidden rounded-2xl border border-slate-300 bg-slate-900">
                <div className="relative aspect-[4/3] max-h-[420px] w-full bg-black">
                  <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    muted
                    className="h-full w-full object-contain"
                  />
                  <button
                    type="button"
                    onClick={stopCamera}
                    className="absolute top-3 right-3 rounded-full bg-slate-900/70 p-2 text-white hover:bg-red-600"
                    title="Tutup Kamera"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>

                {/* Tombol Jepret & Kirim */}
                <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-800 p-4 text-white">
                  <button
                    type="button"
                    onClick={capturePage}
                    disabled={gradingStatus !== null}
                    className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-bold text-slate-900 hover:bg-slate-100 disabled:opacity-50"
                  >
                    <Camera className="h-4 w-4 text-indigo-600" />
                    Jepret Halaman ({capturedBlobs.length})
                  </button>

                  {capturedBlobs.length > 0 && (
                    <button
                      type="button"
                      onClick={submitCameraCaptures}
                      disabled={gradingStatus !== null}
                      className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-5 py-2.5 text-sm font-bold text-white hover:bg-emerald-600 disabled:opacity-50"
                    >
                      {gradingStatus ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Send className="h-4 w-4" />
                      )}
                      Koreksi {capturedBlobs.length} Halaman Sekarang
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* Status Sedang Mengoreksi */}
            {gradingStatus && (
              <div className="flex items-center gap-3 rounded-xl border border-indigo-200 bg-indigo-50 p-4 text-sm font-medium text-indigo-800">
                <Loader2 className="h-5 w-5 animate-spin shrink-0" />
                <span>{gradingStatus}</span>
              </div>
            )}

            {/* Preview Halaman yang Baru Dijepret di RAM */}
            {capturedBlobs.length > 0 && (
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                <p className="mb-3 text-xs font-semibold text-slate-700">
                  Halaman Siap Dikoreksi (Hanya di RAM sementara, tidak masuk galeri HP):
                </p>
                <div className="flex flex-wrap gap-3">
                  {capturedBlobs.map((item, idx) => (
                    <div
                      key={idx}
                      className="relative h-28 w-24 overflow-hidden rounded-lg border border-slate-300 bg-white shadow-xs"
                    >
                      <img
                        src={item.previewUrl}
                        alt={`Halaman ${idx + 1}`}
                        className="h-full w-full object-cover"
                      />
                      <span className="absolute bottom-1 left-1 rounded bg-slate-900/75 px-1.5 py-0.5 text-[10px] font-bold text-white">
                        Hal {idx + 1}
                      </span>
                      <button
                        type="button"
                        onClick={() => removeCapturedPage(idx)}
                        className="absolute top-1 right-1 rounded-full bg-red-600 p-1 text-white hover:bg-red-700"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* MODE 2 & 3: UPLOAD DARI GALERI */}
        {uploadMode !== "camera" && (
          <div
            className={`rounded-xl border-2 border-dashed p-8 text-center ${
              uploadMode === "multi-page"
                ? "border-indigo-300 bg-indigo-50/40"
                : "border-emerald-300 bg-emerald-50/40"
            }`}
          >
            <label className="flex cursor-pointer flex-col items-center justify-center gap-2">
              {gradingStatus ? (
                <>
                  <Loader2 className="h-10 w-10 animate-spin text-indigo-600" />
                  <span className="text-sm font-bold text-slate-800">
                    {gradingStatus}
                  </span>
                </>
              ) : uploadMode === "multi-page" ? (
                <>
                  <UploadCloud className="h-10 w-10 text-indigo-600" />
                  <span className="text-sm font-semibold text-slate-800">
                    Pilih Semua Halaman Milik 1 Siswa (Pilgan + Essay)
                  </span>
                  <span className="text-xs text-slate-500">
                    Semua foto yang dipilih akan digabung menjadi satu nilai akhir
                  </span>
                </>
              ) : (
                <>
                  <UploadCloud className="h-10 w-10 text-emerald-600" />
                  <span className="text-sm font-semibold text-slate-800">
                    Pilih Banyak Foto Siswa Sekaligus (1 Foto = 1 Siswa)
                  </span>
                  <span className="text-xs text-slate-500">
                    Cocok jika jawaban berada dalam 1 halaman yang sama
                  </span>
                </>
              )}
              <input
                type="file"
                accept="image/*"
                multiple
                disabled={gradingStatus !== null}
                onChange={
                  uploadMode === "multi-page"
                    ? handleSingleStudentMultiPages
                    : handleBatchStudentUpload
                }
                className="hidden"
              />
            </label>
          </div>
        )}
      </section>

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Total Siswa Dikoreksi</p>
          <p className="mt-1 text-2xl font-bold text-slate-900">
            {exam.submissions.length} Siswa
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Rata-Rata Nilai</p>
          <p className="mt-1 text-2xl font-bold text-indigo-600">{averageScore}</p>
        </div>
        <div className="col-span-2 rounded-2xl border border-slate-200 bg-white p-5 sm:col-span-1">
          <p className="text-xs font-medium text-slate-500">Nilai Tertinggi</p>
          <p className="mt-1 text-2xl font-bold text-emerald-600">
            {exam.submissions.length > 0
              ? Math.max(...exam.submissions.map((s) => s.percentage))
              : 0}
          </p>
        </div>
      </div>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-200 px-6 py-4">
          <h3 className="font-bold text-slate-900">Hasil Koreksi Otomatis</h3>
        </div>

        {exam.submissions.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            Belum ada lembar jawaban siswa yang dikoreksi untuk ujian ini.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-600">
                <tr>
                  <th className="px-6 py-3">Nama Siswa</th>
                  <th className="px-6 py-3">NIS / Absen</th>
                  <th className="px-6 py-3">Skor</th>
                  <th className="px-6 py-3">Nilai Akhir</th>
                  <th className="px-6 py-3">Catatan AI</th>
                  <th className="px-6 py-3 text-right">Detail</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {exam.submissions.map((sub) => (
                  <tr key={sub.id} className="hover:bg-slate-50">
                    <td className="px-6 py-3.5 font-semibold text-slate-900">
                      {sub.studentName}
                    </td>
                    <td className="px-6 py-3.5 text-slate-600">{sub.studentId}</td>
                    <td className="px-6 py-3.5 text-slate-700">
                      {sub.score} / {sub.maxScore}
                    </td>
                    <td className="px-6 py-3.5">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-bold ${
                          sub.percentage >= 75
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-amber-100 text-amber-800"
                        }`}
                      >
                        {sub.percentage}
                      </span>
                    </td>
                    <td className="max-w-xs truncate px-6 py-3.5 text-xs text-slate-500">
                      {sub.aiNotes || "-"}
                    </td>
                    <td className="px-6 py-3.5 text-right">
                      <button
                        onClick={() => setSelectedSubmission(sub)}
                        className="inline-flex items-center gap-1 rounded-lg bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
                      >
                        <Eye className="h-3.5 w-3.5" /> Rincian Soal
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {selectedSubmission && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="flex max-h-[85vh] w-full max-w-2xl flex-col rounded-2xl bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <div>
                <h3 className="text-lg font-bold text-slate-900">
                  Rincian Jawaban: {selectedSubmission.studentName}
                </h3>
                <p className="text-xs text-slate-500">
                  Nilai Akhir: {selectedSubmission.percentage} ({selectedSubmission.score}/
                  {selectedSubmission.maxScore} Poin)
                </p>
              </div>
              <button
                onClick={() => setSelectedSubmission(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="overflow-y-auto p-6">
              {selectedSubmission.aiNotes && (
                <div className="mb-4 rounded-xl border border-indigo-100 bg-indigo-50/60 p-3.5 text-xs text-slate-700">
                  <span className="font-bold text-indigo-800">Catatan Evaluasi AI: </span>
                  {selectedSubmission.aiNotes}
                </div>
              )}

              <div className="space-y-3">
                {selectedSubmission.details.map((item) => (
                  <div
                    key={item.number}
                    className={`flex items-start justify-between gap-4 rounded-xl border p-3.5 ${
                      item.isCorrect
                        ? "border-emerald-200 bg-emerald-50/40"
                        : item.earnedPoints > 0
                        ? "border-amber-200 bg-amber-50/40"
                        : "border-red-200 bg-red-50/40"
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      {item.isCorrect ? (
                        <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
                      ) : (
                        <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
                      )}
                      <div>
                        <p className="text-sm font-bold text-slate-900">
                          Soal No. {item.number}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-700">
                          Jawaban Siswa:{" "}
                          <span className="font-semibold">
                            {item.studentAnswer || "(Kosong)"}
                          </span>
                        </p>
                        <p className="mt-0.5 text-xs text-slate-700">
                          Kunci:{" "}
                          <span className="font-semibold text-indigo-700">
                            {item.correctAnswer}
                          </span>
                        </p>
                        <p className="mt-1 text-xs text-slate-500">{item.feedback}</p>
                      </div>
                    </div>
                    <span className="shrink-0 text-xs font-bold text-slate-700">
                      +{item.earnedPoints}/{item.maxPoints}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

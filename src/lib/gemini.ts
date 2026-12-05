import { GoogleGenAI, Type } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY! });

export interface AnswerKeyItem {
  number: number;
  answer: string;
  points: number;
  type: "pg" | "isian";
}

export interface GradedItem {
  number: number;
  studentAnswer: string;
  correctAnswer: string;
  isCorrect: boolean;
  earnedPoints: number;
  maxPoints: number;
  feedback: string;
}

export interface StudentGradingResult {
  studentName: string;
  studentId: string;
  details: GradedItem[];
  aiNotes: string;
}

export interface ImageInput {
  base64Data: string;
  mimeType: string;
}

export async function extractAnswerKeyFromImages(
  images: ImageInput[]
): Promise<AnswerKeyItem[]> {
  const imageParts = images.map((img) => ({
    inlineData: {
      data: img.base64Data,
      mimeType: img.mimeType,
    },
  }));

  const response = await ai.models.generateContent({
    model: "gemini-3.5-flash-lite",
    contents: [
      ...imageParts,
      `Kamu adalah asisten guru yang sangat teliti. Ekstrak seluruh nomor soal dan kunci jawaban dari ${images.length} gambar lembar kunci jawaban ini (bisa mencakup halaman Pilihan Ganda dan halaman Essay/Uraian).
      Aturan:
      1. Gabungkan dan urutkan seluruh nomor soal dari semua gambar yang diberikan tanpa ada yang terlewat.
      2. Ambil teks/huruf kunci jawaban dengan akurat.
      3. Tentukan tipe soal: "pg" jika pilihan ganda (A/B/C/D/E), atau "isian" jika isian singkat/essay/uraian.
      4. Berikan bobot poin default yang proporsional (misalnya PG bobot lebih kecil dan Essay bobot lebih besar sehingga totalnya mendekati 100, atau sesuai angka bobot jika tertulis di gambar).`,
    ],
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.ARRAY,
        description: "Daftar kunci jawaban gabungan dari semua gambar",
        items: {
          type: Type.OBJECT,
          properties: {
            number: { type: Type.INTEGER, description: "Nomor soal" },
            answer: { type: Type.STRING, description: "Kunci jawaban yang benar" },
            points: { type: Type.NUMBER, description: "Bobot nilai soal" },
            type: {
              type: Type.STRING,
              enum: ["pg", "isian"],
              description: "Tipe soal: pg atau isian",
            },
          },
          required: ["number", "answer", "points", "type"],
        },
      },
    },
  });

  if (!response.text) {
    throw new Error("Gagal membaca kunci jawaban dari gambar.");
  }

  return JSON.parse(response.text) as AnswerKeyItem[];
}

export async function gradeStudentSheetFromImages(
  images: ImageInput[],
  answerKey: AnswerKeyItem[]
): Promise<StudentGradingResult> {
  const imageParts = images.map((img) => ({
    inlineData: {
      data: img.base64Data,
      mimeType: img.mimeType,
    },
  }));

  const response = await ai.models.generateContent({
    model: "gemini-3.5-flash-lite",
    contents: [
      ...imageParts,
      `Kamu adalah sistem koreksi ujian otomatis untuk guru di Indonesia.
      Gambar-gambar yang dilampirkan (${images.length} halaman) adalah lembar jawaban milik SATU SISWA yang sama (mencakup lembar Pilihan Ganda dan/atau lembar Essay/Uraian).
      
      Tugasmu:
      1. Baca identitas siswa (Nama Lengkap dan NIS/Nomor Absen jika tertera) dari salah satu halaman lembar jawaban. Jika tidak terbaca, isi "Siswa Tanpa Nama".
      2. Baca jawaban siswa untuk SELURUH nomor soal dari gabungan semua halaman gambar yang dilampirkan (perhatikan tanda silang X, bulatan penuh pada PG, serta tulisan tangan pada bagian Essay/Isian).
      3. Pastikan setiap nomor pada KUNCI JAWABAN RESMI berikut dikoreksi dan dimasukkan ke dalam array details:
      ${JSON.stringify(answerKey, null, 2)}

      Aturan Penilaian:
      - Untuk tipe "pg" (Pilihan Ganda): harus sama persis hurufnya (case-insensitive). Jika dicoret/ragu-ragu dan tidak jelas, anggap salah.
      - Untuk tipe "isian" (Isian Singkat / Essay): gunakan penilaian semantik yang adil. Jika inti jawaban siswa sesuai dengan kunci jawaban, berikan poin penuh. Jika sebagian benar/kurang lengkap, berikan poin parsial secara proporsional (misal setengah dari maxPoints). Jika kosong atau tidak nyambung, berikan 0.
      - Berikan feedback singkat dan jelas dalam Bahasa Indonesia untuk setiap nomor (misal: "Tepat", "Salah, siswa memilih B", "Poin penuh, konsep tepat", "Poin parsial 5/10, penjelasan kurang lengkap").`,
    ],
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          studentName: { type: Type.STRING },
          studentId: { type: Type.STRING },
          aiNotes: {
            type: Type.STRING,
            description: "Catatan singkat keseluruhan performa siswa pada bagian PG dan Essay",
          },
          details: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                number: { type: Type.INTEGER },
                studentAnswer: { type: Type.STRING },
                correctAnswer: { type: Type.STRING },
                isCorrect: { type: Type.BOOLEAN },
                earnedPoints: { type: Type.NUMBER },
                maxPoints: { type: Type.NUMBER },
                feedback: { type: Type.STRING },
              },
              required: [
                "number",
                "studentAnswer",
                "correctAnswer",
                "isCorrect",
                "earnedPoints",
                "maxPoints",
                "feedback",
              ],
            },
          },
        },
        required: ["studentName", "studentId", "details", "aiNotes"],
      },
    },
  });

  if (!response.text) {
    throw new Error("AI gagal memproses lembar jawaban siswa.");
  }

  return JSON.parse(response.text) as StudentGradingResult;
}
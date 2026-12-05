import { NextRequest, NextResponse } from "next/server";
import { extractAnswerKeyFromImages, ImageInput } from "@/lib/gemini";

export async function POST(req: NextRequest) {
  try {
    if (!process.env.GEMINI_API_KEY) {
      return NextResponse.json(
        { error: "GEMINI_API_KEY belum terbaca di file .env. Silakan restart server." },
        { status: 500 }
      );
    }

    const formData = await req.formData();
    const files = formData.getAll("files") as File[];
    const singleFile = formData.get("file") as File | null;

    const allFiles = files.length > 0 ? files : singleFile ? [singleFile] : [];

    if (allFiles.length === 0) {
      return NextResponse.json(
        { error: "File gambar kunci jawaban wajib diunggah." },
        { status: 400 }
      );
    }

    const images: ImageInput[] = [];
    for (const file of allFiles) {
      if (!file.type.startsWith("image/")) {
        return NextResponse.json(
          { error: `File ${file.name} bukan format gambar (JPG, PNG, WEBP).` },
          { status: 400 }
        );
      }
      const arrayBuffer = await file.arrayBuffer();
      images.push({
        base64Data: Buffer.from(arrayBuffer).toString("base64"),
        mimeType: file.type,
      });
    }

    const extractedKey = await extractAnswerKeyFromImages(images);

    return NextResponse.json({ answerKey: extractedKey });
  } catch (error: unknown) {
    console.error("Extract Key Error:", error);
    const detailError =
      error instanceof Error ? error.message : "Terjadi kesalahan tidak dikenal pada server.";
    return NextResponse.json(
      { error: `Gagal mengekstrak kunci jawaban: ${detailError}` },
      { status: 500 }
    );
  }
}
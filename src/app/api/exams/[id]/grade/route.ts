import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  AnswerKeyItem,
  gradeStudentSheetFromImages,
  ImageInput,
} from "@/lib/gemini";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const exam = await prisma.exam.findUnique({ where: { id } });

    if (!exam) {
      return NextResponse.json(
        { error: "Ujian tidak ditemukan." },
        { status: 404 }
      );
    }

    const formData = await req.formData();
    const files = formData.getAll("files") as File[];
    const singleFile = formData.get("file") as File | null;

    const allFiles = files.length > 0 ? files : singleFile ? [singleFile] : [];

    if (allFiles.length === 0) {
      return NextResponse.json(
        { error: "Minimal unggah 1 foto lembar jawaban siswa." },
        { status: 400 }
      );
    }

    const images: ImageInput[] = [];
    for (const file of allFiles) {
      if (!file.type.startsWith("image/")) {
        return NextResponse.json(
          { error: `File ${file.name} bukan gambar yang valid.` },
          { status: 400 }
        );
      }
      const arrayBuffer = await file.arrayBuffer();
      images.push({
        base64Data: Buffer.from(arrayBuffer).toString("base64"),
        mimeType: file.type,
      });
    }

    const answerKey = exam.answerKey as unknown as AnswerKeyItem[];
    const gradingResult = await gradeStudentSheetFromImages(images, answerKey);

    const score = gradingResult.details.reduce(
      (sum, item) => sum + item.earnedPoints,
      0
    );
    const maxScore = exam.totalPoints || 100;
    const percentage =
      maxScore > 0 ? Math.round((score / maxScore) * 1000) / 10 : 0;

    const submission = await prisma.submission.create({
      data: {
        examId: exam.id,
        studentName: gradingResult.studentName,
        studentId: gradingResult.studentId || "-",
        score,
        maxScore,
        percentage,
        details: gradingResult.details as unknown as object,
        aiNotes: gradingResult.aiNotes,
      },
    });

    return NextResponse.json({ submission }, { status: 201 });
  } catch (error: unknown) {
    console.error("Grade Student Sheet Error:", error);
    const detailError =
      error instanceof Error ? error.message : "Terjadi kesalahan pada server.";
    return NextResponse.json(
      { error: `Gagal mengoreksi lembar jawaban: ${detailError}` },
      { status: 500 }
    );
  }
}
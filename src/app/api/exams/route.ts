import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";

const createExamSchema = z.object({
  title: z.string().min(2, "Judul ujian minimal 2 karakter"),
  subject: z.string().min(2, "Mata pelajaran wajib diisi"),
  className: z.string().min(1, "Kelas wajib diisi"),
  answerKey: z
    .array(
      z.object({
        number: z.number().int().positive(),
        answer: z.string().min(1, "Jawaban tidak boleh kosong"),
        points: z.number().nonnegative(),
        type: z.enum(["pg", "isian"]),
      })
    )
    .min(1, "Minimal harus ada 1 kunci jawaban"),
});

export async function GET() {
  try {
    const exams = await prisma.exam.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        _count: {
          select: { submissions: true },
        },
      },
    });
    return NextResponse.json({ exams });
  } catch (error) {
    console.error("GET Exams Error:", error);
    return NextResponse.json(
      { error: "Gagal mengambil daftar ujian." },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = createExamSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0].message },
        { status: 400 }
      );
    }

    const totalPoints = parsed.data.answerKey.reduce(
      (sum, item) => sum + item.points,
      0
    );

    const exam = await prisma.exam.create({
      data: {
        title: parsed.data.title,
        subject: parsed.data.subject,
        className: parsed.data.className,
        answerKey: parsed.data.answerKey,
        totalPoints,
      },
    });

    return NextResponse.json({ exam }, { status: 201 });
  } catch (error) {
    console.error("POST Exam Error:", error);
    return NextResponse.json(
      { error: "Gagal menyimpan ujian." },
      { status: 500 }
    );
  }
}
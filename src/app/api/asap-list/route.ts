import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const user = session.user as any;

  const entries = await prisma.aSAPListEntry.findMany({
    where: { practiceId: user.practiceId, active: true },
    include: {
      patient: { select: { id: true, firstName: true, lastName: true, phone: true } },
      addedBy: { select: { name: true } },
    },
    orderBy: [{ productionValue: "desc" }, { createdAt: "asc" }],
  });

  return NextResponse.json(entries);
}

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const user = session.user as any;

  const data = await req.json();

  const entry = await prisma.aSAPListEntry.create({
    data: {
      practiceId: user.practiceId,
      addedByUserId: user.userId,
      patientId: data.patientId || null,
      patientName: data.patientName,
      patientPhone: data.patientPhone || "",
      procedureName: data.procedureName || "",
      category: data.category || "wave",
      duration: data.duration || 30,
      productionValue: data.productionValue || 0,
      preferredTimes: data.preferredTimes || "any",
      notes: data.notes || "",
    },
  });

  return NextResponse.json(entry);
}

export async function PUT(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id, active } = await req.json();

  const entry = await prisma.aSAPListEntry.update({
    where: { id },
    data: { active },
  });

  return NextResponse.json(entry);
}

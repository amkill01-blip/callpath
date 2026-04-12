import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const user = session.user as any;

  const operatories = await prisma.operatory.findMany({
    where: { practiceId: user.practiceId, active: true },
    orderBy: { sortOrder: "asc" },
  });

  return NextResponse.json(operatories);
}

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const user = session.user as any;
  if (user.role !== "manager") return NextResponse.json({ error: "Managers only" }, { status: 403 });

  const { name, type = "general" } = await req.json();
  const maxOrder = await prisma.operatory.count({ where: { practiceId: user.practiceId } });

  const operatory = await prisma.operatory.create({
    data: {
      practiceId: user.practiceId,
      name,
      type,
      sortOrder: maxOrder + 1,
    },
  });

  return NextResponse.json(operatory);
}

export async function PUT(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const user = session.user as any;
  if (user.role !== "manager") return NextResponse.json({ error: "Managers only" }, { status: 403 });

  const { id, name, type, active } = await req.json();

  const operatory = await prisma.operatory.update({
    where: { id },
    data: { name, type, active },
  });

  return NextResponse.json(operatory);
}

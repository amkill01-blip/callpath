import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const user = session.user as any;

  const procedures = await prisma.procedureTemplate.findMany({
    where: { practiceId: user.practiceId, active: true },
    orderBy: [{ category: "asc" }, { productionValue: "desc" }],
  });

  return NextResponse.json(procedures);
}

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const user = session.user as any;
  if (user.role !== "manager") return NextResponse.json({ error: "Managers only" }, { status: 403 });

  const data = await req.json();

  const procedure = await prisma.procedureTemplate.create({
    data: { practiceId: user.practiceId, ...data },
  });

  return NextResponse.json(procedure);
}

export async function PUT(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const user = session.user as any;
  if (user.role !== "manager") return NextResponse.json({ error: "Managers only" }, { status: 403 });

  const { id, ...data } = await req.json();

  const procedure = await prisma.procedureTemplate.update({
    where: { id },
    data,
  });

  return NextResponse.json(procedure);
}

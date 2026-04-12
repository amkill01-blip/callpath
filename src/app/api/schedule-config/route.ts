import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { DEFAULT_PROCEDURES } from "@/lib/scheduling";

// GET - fetch schedule config (creates default if none exists)
export async function GET(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const user = session.user as any;

  let config = await prisma.scheduleConfig.findUnique({
    where: { practiceId: user.practiceId },
  });

  if (!config) {
    // Create default config
    config = await prisma.scheduleConfig.create({
      data: { practiceId: user.practiceId },
    });
  }

  return NextResponse.json(config);
}

// PUT - update schedule config
export async function PUT(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const user = session.user as any;
  if (user.role !== "manager") return NextResponse.json({ error: "Managers only" }, { status: 403 });

  const data = await req.json();

  const config = await prisma.scheduleConfig.upsert({
    where: { practiceId: user.practiceId },
    update: data,
    create: { practiceId: user.practiceId, ...data },
  });

  return NextResponse.json(config);
}

// POST - initialize practice with default operatories and procedures
export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const user = session.user as any;
  if (user.role !== "manager") return NextResponse.json({ error: "Managers only" }, { status: 403 });

  const { operatoryCount = 8 } = await req.json();

  // Create operatories
  const existingOps = await prisma.operatory.count({ where: { practiceId: user.practiceId } });
  if (existingOps === 0) {
    const ops = [];
    for (let i = 1; i <= operatoryCount; i++) {
      ops.push({
        practiceId: user.practiceId,
        name: `Chair ${i}`,
        type: i <= 2 ? "hygiene" : "general",
        sortOrder: i,
      });
    }
    await prisma.operatory.createMany({ data: ops });
  }

  // Create procedure templates
  const existingProcs = await prisma.procedureTemplate.count({ where: { practiceId: user.practiceId } });
  if (existingProcs === 0) {
    await prisma.procedureTemplate.createMany({
      data: DEFAULT_PROCEDURES.map(p => ({ ...p, practiceId: user.practiceId })),
    });
  }

  // Ensure schedule config exists
  await prisma.scheduleConfig.upsert({
    where: { practiceId: user.practiceId },
    update: {},
    create: { practiceId: user.practiceId },
  });

  return NextResponse.json({ success: true });
}

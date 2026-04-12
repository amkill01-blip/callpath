import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";

// GET - list outbound calls (today by default, or by date range)
export async function GET(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const user = session.user as any;

  const date = req.nextUrl.searchParams.get("date");
  const type = req.nextUrl.searchParams.get("type");

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);

  const where: any = { practiceId: user.practiceId };
  if (date) {
    const d = new Date(date + "T00:00:00");
    const next = new Date(d);
    next.setDate(next.getDate() + 1);
    where.createdAt = { gte: d, lt: next };
  } else {
    where.createdAt = { gte: today, lt: tomorrow };
  }
  if (type) where.callType = type;

  const calls = await prisma.outboundCall.findMany({
    where,
    include: {
      user: { select: { id: true, name: true } },
      patient: { select: { id: true, firstName: true, lastName: true, phone: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  // Get today's stats
  const todayStats = await prisma.outboundCall.groupBy({
    by: ["userId"],
    where: {
      practiceId: user.practiceId,
      createdAt: { gte: today, lt: tomorrow },
    },
    _count: true,
  });

  const scheduledCount = await prisma.outboundCall.count({
    where: {
      practiceId: user.practiceId,
      createdAt: { gte: today, lt: tomorrow },
      result: "scheduled",
    },
  });

  return NextResponse.json({
    calls,
    todayTotal: calls.length,
    todayTarget: 20,
    todayScheduled: scheduledCount,
    conversionRate: calls.length > 0 ? Math.round((scheduledCount / calls.length) * 100) : 0,
    byStaff: todayStats,
  });
}

// POST - log an outbound call
export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const user = session.user as any;

  const data = await req.json();

  const call = await prisma.outboundCall.create({
    data: {
      practiceId: user.practiceId,
      userId: user.userId,
      patientId: data.patientId || null,
      callType: data.callType,
      result: data.result || "",
      duration: data.duration || 0,
      notes: data.notes || "",
      appointmentId: data.appointmentId || null,
    },
  });

  // Update staff score
  const today = new Date().toISOString().split("T")[0];
  const scoreUpdate: any = {
    outboundCalls: { increment: 1 },
    totalPoints: { increment: 2 },
  };
  if (data.result === "scheduled") {
    scoreUpdate.outboundScheduled = { increment: 1 };
    scoreUpdate.totalPoints = { increment: 12 }; // 2 for call + 10 for scheduling
  }

  await prisma.staffScore.upsert({
    where: { userId_date: { userId: user.userId, date: today } },
    update: scoreUpdate,
    create: {
      practiceId: user.practiceId,
      userId: user.userId,
      date: today,
      outboundCalls: 1,
      outboundScheduled: data.result === "scheduled" ? 1 : 0,
      totalPoints: data.result === "scheduled" ? 12 : 2,
    },
  });

  return NextResponse.json(call);
}

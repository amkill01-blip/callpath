import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";

// GET - List AI call records with stats
export async function GET(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const user = session.user as any;

  const agentId = req.nextUrl.searchParams.get("agentId");
  const period = req.nextUrl.searchParams.get("period") || "7"; // days
  const limit = parseInt(req.nextUrl.searchParams.get("limit") || "50");
  const page = parseInt(req.nextUrl.searchParams.get("page") || "1");

  const daysBack = parseInt(period);
  const since = new Date();
  since.setDate(since.getDate() - daysBack);

  const where: any = {
    practiceId: user.practiceId,
    createdAt: { gte: since },
  };
  if (agentId) where.aiAgentId = agentId;

  const [calls, total] = await Promise.all([
    prisma.aICallRecord.findMany({
      where,
      include: {
        aiAgent: { select: { name: true } },
        patient: { select: { id: true, firstName: true, lastName: true } },
      },
      orderBy: { startedAt: "desc" },
      take: limit,
      skip: (page - 1) * limit,
    }),
    prisma.aICallRecord.count({ where }),
  ]);

  // Aggregate stats for the period
  const allCalls = await prisma.aICallRecord.findMany({
    where,
    select: {
      outcome: true,
      appointmentBooked: true,
      duration: true,
      transferred: true,
      isNewPatient: true,
      productionValue: true,
      callType: true,
      sentiment: true,
    },
  });

  const stats = {
    totalCalls: allCalls.length,
    appointmentsBooked: allCalls.filter(c => c.appointmentBooked).length,
    conversionRate: allCalls.length > 0
      ? Math.round((allCalls.filter(c => c.appointmentBooked).length / allCalls.length) * 100) : 0,
    transferred: allCalls.filter(c => c.transferred).length,
    newPatients: allCalls.filter(c => c.isNewPatient).length,
    totalProduction: allCalls.reduce((s, c) => s + c.productionValue, 0),
    avgDuration: allCalls.length > 0
      ? Math.round(allCalls.reduce((s, c) => s + c.duration, 0) / allCalls.length) : 0,
    byType: {
      new_patient: allCalls.filter(c => c.callType === "new_patient").length,
      recall: allCalls.filter(c => c.callType === "recall").length,
      inquiry: allCalls.filter(c => c.callType === "inquiry").length,
      emergency: allCalls.filter(c => c.callType === "emergency").length,
      other: allCalls.filter(c => !["new_patient", "recall", "inquiry", "emergency"].includes(c.callType)).length,
    },
    byOutcome: {
      appointment_booked: allCalls.filter(c => c.outcome === "appointment_booked").length,
      message_taken: allCalls.filter(c => c.outcome === "message_taken").length,
      transferred: allCalls.filter(c => c.outcome === "transferred").length,
      info_provided: allCalls.filter(c => c.outcome === "info_provided").length,
      abandoned: allCalls.filter(c => c.outcome === "abandoned").length,
    },
    sentiment: {
      positive: allCalls.filter(c => c.sentiment === "positive").length,
      neutral: allCalls.filter(c => c.sentiment === "neutral").length,
      negative: allCalls.filter(c => c.sentiment === "negative").length,
    },
  };

  return NextResponse.json({
    calls,
    total,
    page,
    pages: Math.ceil(total / limit),
    stats,
  });
}

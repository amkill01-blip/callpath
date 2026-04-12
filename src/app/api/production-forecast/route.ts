import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";

// GET - production forecast for the week + new patient funnel
export async function GET(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const user = session.user as any;

  // Get current week dates (Mon-Fri)
  const now = new Date();
  const dayOfWeek = now.getDay();
  const monday = new Date(now);
  monday.setDate(now.getDate() - (dayOfWeek === 0 ? 6 : dayOfWeek - 1));

  const weekDays: string[] = [];
  for (let i = 0; i < 5; i++) {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    weekDays.push(d.toISOString().split("T")[0]);
  }

  let config = await prisma.scheduleConfig.findUnique({
    where: { practiceId: user.practiceId },
  });
  if (!config) {
    config = await prisma.scheduleConfig.create({ data: { practiceId: user.practiceId } });
  }

  // Get appointments for the week
  const weekAppts = await prisma.appointment.findMany({
    where: {
      practiceId: user.practiceId,
      date: { in: weekDays },
      status: { notIn: ["cancelled"] },
    },
  });

  // Daily breakdown
  const dailyForecast = weekDays.map(date => {
    const dayAppts = weekAppts.filter(a => a.date === date);
    const scheduled = dayAppts.reduce((sum, a) => sum + a.productionValue, 0);
    return {
      date,
      dayName: new Date(date + "T12:00:00").toLocaleDateString("en-US", { weekday: "short" }),
      scheduled,
      target: config!.dailyProductionTarget,
      gap: Math.max(0, config!.dailyProductionTarget - scheduled),
      appointmentCount: dayAppts.length,
      anchors: dayAppts.filter(a => a.category === "anchor").length,
    };
  });

  const weeklyScheduled = dailyForecast.reduce((sum, d) => sum + d.scheduled, 0);
  const weeklyTarget = config.dailyProductionTarget * 5;

  // New patient funnel (last 30 days)
  const thirtyDaysAgo = new Date();
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

  const newPatientCalls = await prisma.callRecord.count({
    where: {
      practiceId: user.practiceId,
      callType: "new_patient",
      createdAt: { gte: thirtyDaysAgo },
    },
  });

  const newPatientBooked = await prisma.callRecord.count({
    where: {
      practiceId: user.practiceId,
      callType: "new_patient",
      outcome: "appointment_booked",
      createdAt: { gte: thirtyDaysAgo },
    },
  });

  const newPatientCompleted = await prisma.appointment.count({
    where: {
      practiceId: user.practiceId,
      status: "completed",
      category: { not: "emergency" },
      createdAt: { gte: thirtyDaysAgo },
    },
  });

  // Revenue per call (last 30 days)
  const allCallsLast30 = await prisma.callRecord.count({
    where: {
      practiceId: user.practiceId,
      createdAt: { gte: thirtyDaysAgo },
      outcome: "appointment_booked",
    },
  });

  const productionFromBookedCalls = await prisma.appointment.aggregate({
    where: {
      practiceId: user.practiceId,
      callRecordId: { not: null },
      createdAt: { gte: thirtyDaysAgo },
    },
    _sum: { productionValue: true },
  });

  const totalCallsLast30 = await prisma.callRecord.count({
    where: { practiceId: user.practiceId, createdAt: { gte: thirtyDaysAgo } },
  });

  return NextResponse.json({
    weekly: {
      scheduled: weeklyScheduled,
      target: weeklyTarget,
      gap: Math.max(0, weeklyTarget - weeklyScheduled),
      percentOfTarget: weeklyTarget > 0 ? Math.round((weeklyScheduled / weeklyTarget) * 100) : 0,
    },
    daily: dailyForecast,
    newPatientFunnel: {
      calls: newPatientCalls,
      booked: newPatientBooked,
      showed: newPatientCompleted,
      callToBookRate: newPatientCalls > 0 ? Math.round((newPatientBooked / newPatientCalls) * 100) : 0,
    },
    revenuePerCall: {
      totalCalls: totalCallsLast30,
      bookedCalls: allCallsLast30,
      totalProduction: productionFromBookedCalls._sum.productionValue || 0,
      avgPerCall: totalCallsLast30 > 0
        ? Math.round((productionFromBookedCalls._sum.productionValue || 0) / totalCallsLast30)
        : 0,
    },
  });
}

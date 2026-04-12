import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const user = session.user as any;
    const practiceId = user.practiceId;

    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    const todayEnd = new Date();
    todayEnd.setHours(23, 59, 59, 999);

    const weekStart = new Date();
    weekStart.setDate(weekStart.getDate() - 7);
    weekStart.setHours(0, 0, 0, 0);

    const monthStart = new Date();
    monthStart.setDate(1);
    monthStart.setHours(0, 0, 0, 0);

    const [todayCalls, weekCalls, monthCalls, staffStats] = await Promise.all([
      prisma.callRecord.findMany({
        where: {
          practiceId,
          callStart: { gte: todayStart, lte: todayEnd },
        },
        include: { user: { select: { name: true } } },
      }),
      prisma.callRecord.findMany({
        where: {
          practiceId,
          callStart: { gte: weekStart },
        },
      }),
      prisma.callRecord.findMany({
        where: {
          practiceId,
          callStart: { gte: monthStart },
        },
      }),
      prisma.user.findMany({
        where: { practiceId, active: true },
        select: {
          id: true,
          name: true,
          role: true,
          callRecords: {
            where: { callStart: { gte: weekStart } },
            select: { outcome: true, callType: true },
          },
        },
      }),
    ]);

    function calcStats(calls: any[]) {
      const total = calls.length;
      const booked = calls.filter(
        (c) =>
          c.outcome === "appointment_booked" || c.outcome === "rescheduled"
      ).length;
      const conversionRate = total > 0 ? Math.round((booked / total) * 100) : 0;
      const outcomes: Record<string, number> = {};
      const types: Record<string, number> = {};
      calls.forEach((c) => {
        outcomes[c.outcome || "pending"] =
          (outcomes[c.outcome || "pending"] || 0) + 1;
        types[c.callType] = (types[c.callType] || 0) + 1;
      });
      return { total, booked, conversionRate, outcomes, types };
    }

    const staffPerformance = staffStats.map((s) => {
      const total = s.callRecords.length;
      const booked = s.callRecords.filter(
        (c) =>
          c.outcome === "appointment_booked" || c.outcome === "rescheduled"
      ).length;
      return {
        id: s.id,
        name: s.name,
        role: s.role,
        totalCalls: total,
        booked,
        conversionRate: total > 0 ? Math.round((booked / total) * 100) : 0,
      };
    });

    return NextResponse.json({
      today: calcStats(todayCalls),
      week: calcStats(weekCalls),
      month: calcStats(monthCalls),
      recentCalls: todayCalls.slice(0, 10).map((c) => ({
        id: c.id,
        callType: c.callType,
        outcome: c.outcome,
        callStart: c.callStart,
        staffName: c.user.name,
        isNewPatient: c.isNewPatient,
        sentimentTag: c.sentimentTag,
      })),
      staffPerformance,
    });
  } catch (error) {
    console.error("Dashboard error:", error);
    return NextResponse.json(
      { error: "Failed to load dashboard" },
      { status: 500 }
    );
  }
}

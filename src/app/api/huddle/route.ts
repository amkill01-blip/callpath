import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";

// GET - Morning huddle data: today's schedule summary, production forecast,
// unconfirmed patients, open slots, yesterday's scores, outbound priorities
export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const user = session.user as any;

  const today = new Date().toISOString().split("T")[0];
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  const yesterdayStr = yesterday.toISOString().split("T")[0];

  // Today's appointments
  const todayAppts = await prisma.appointment.findMany({
    where: { practiceId: user.practiceId, date: today, status: { notIn: ["cancelled"] } },
    include: {
      operatory: true,
      patient: { select: { firstName: true, lastName: true, phone: true, cancelCount: true } },
    },
    orderBy: { startTime: "asc" },
  });

  // Schedule config
  let config = await prisma.scheduleConfig.findUnique({
    where: { practiceId: user.practiceId },
  });
  if (!config) {
    config = await prisma.scheduleConfig.create({
      data: { practiceId: user.practiceId },
    });
  }

  // Production forecast
  const scheduledProduction = todayAppts
    .filter(a => a.status !== "no_show")
    .reduce((sum, a) => sum + a.productionValue, 0);

  // Unconfirmed appointments
  const unconfirmed = todayAppts.filter(a => a.confirmStatus === "unconfirmed");

  // High-risk no-shows (patients with 2+ cancellations)
  const highRisk = todayAppts.filter(a => a.patient && a.patient.cancelCount >= 2);

  // Yesterday's scores
  const yesterdayScores = await prisma.staffScore.findMany({
    where: { practiceId: user.practiceId, date: yesterdayStr },
    include: { user: { select: { name: true } } },
    orderBy: { totalPoints: "desc" },
  });

  // Operatories for gap analysis
  const operatories = await prisma.operatory.findMany({
    where: { practiceId: user.practiceId, active: true },
    orderBy: { sortOrder: "asc" },
  });

  // Calculate open slots per operatory
  const openSlots = operatories.map(op => {
    const opAppts = todayAppts.filter(a => a.operatoryId === op.id);
    const totalMinutes = (parseInt(config!.endTime.split(":")[0]) * 60 + parseInt(config!.endTime.split(":")[1]))
      - (parseInt(config!.startTime.split(":")[0]) * 60 + parseInt(config!.startTime.split(":")[1]));
    const bookedMinutes = opAppts.reduce((sum, a) => sum + a.duration, 0);
    return {
      operatory: op.name,
      openMinutes: totalMinutes - bookedMinutes,
      appointmentCount: opAppts.length,
    };
  });

  // Pending confirmations due today
  const pendingConfirmations = await prisma.confirmationTask.findMany({
    where: {
      dueDate: today,
      status: "pending",
      appointment: { practiceId: user.practiceId },
    },
    include: {
      appointment: {
        select: { patientName: true, patientPhone: true, startTime: true, procedureName: true },
      },
    },
  });

  // Outbound call progress today
  const outboundToday = await prisma.outboundCall.count({
    where: {
      practiceId: user.practiceId,
      createdAt: { gte: new Date(today + "T00:00:00"), lt: new Date(today + "T23:59:59") },
    },
  });

  // ASAP list count
  const asapCount = await prisma.aSAPListEntry.count({
    where: { practiceId: user.practiceId, active: true },
  });

  // Production-needs suggestions
  const productionGap = Math.max(0, config.dailyProductionTarget - scheduledProduction);
  const productionSuggestions: { procedure: string; count: number; totalValue: number; reason: string }[] = [];

  if (productionGap > 0) {
    // Get procedure templates for this practice to use real values
    const procedures = await prisma.procedureTemplate.findMany({
      where: { practiceId: user.practiceId, active: true },
      orderBy: { productionValue: "desc" },
    });

    const anchors = procedures.filter(p => p.category === "anchor" && p.productionValue > 0);
    const waves = procedures.filter(p => p.category === "wave" && p.productionValue > 0);

    // Suggest high-value anchors first
    let remainingGap = productionGap;
    for (const proc of anchors) {
      if (remainingGap <= 0) break;
      const count = Math.ceil(remainingGap / proc.productionValue);
      const needed = Math.min(count, 3); // Cap at 3 per suggestion
      if (needed > 0) {
        productionSuggestions.push({
          procedure: proc.name,
          count: needed,
          totalValue: needed * proc.productionValue,
          reason: `$${proc.productionValue} each — ${needed === 1 ? "closes" : "helps close"} the gap`,
        });
        remainingGap -= needed * proc.productionValue;
      }
    }

    // If still gap, suggest waves
    if (remainingGap > 0 && waves.length > 0) {
      // Pick highest-value waves
      const topWaves = waves.filter(w => w.productionValue >= 100).slice(0, 3);
      for (const proc of topWaves) {
        if (remainingGap <= 0) break;
        const needed = Math.min(Math.ceil(remainingGap / proc.productionValue), 5);
        productionSuggestions.push({
          procedure: proc.name,
          count: needed,
          totalValue: needed * proc.productionValue,
          reason: `$${proc.productionValue} each — fills remaining gap`,
        });
        remainingGap -= needed * proc.productionValue;
      }
    }

    // Limit to top 4 most impactful suggestions
    productionSuggestions.sort((a, b) => b.totalValue - a.totalValue);
    productionSuggestions.splice(4);
  }

  return NextResponse.json({
    date: today,
    production: {
      scheduled: scheduledProduction,
      target: config.dailyProductionTarget,
      gap: Math.max(0, config.dailyProductionTarget - scheduledProduction),
      percentOfTarget: config.dailyProductionTarget > 0
        ? Math.round((scheduledProduction / config.dailyProductionTarget) * 100)
        : 0,
    },
    appointments: {
      total: todayAppts.length,
      anchors: todayAppts.filter(a => a.category === "anchor").length,
      waves: todayAppts.filter(a => a.category === "wave").length,
      unconfirmed: unconfirmed.length,
      highRiskNoShow: highRisk.length,
    },
    unconfirmedList: unconfirmed.map(a => ({
      id: a.id,
      patientName: a.patientName,
      patientPhone: a.patientPhone,
      startTime: a.startTime,
      procedureName: a.procedureName,
      cancelCount: a.patient?.cancelCount || 0,
    })),
    highRiskList: highRisk.map(a => ({
      id: a.id,
      patientName: a.patientName,
      startTime: a.startTime,
      cancelCount: a.patient?.cancelCount || 0,
    })),
    openSlots,
    yesterdayScores: yesterdayScores.map(s => ({
      name: s.user.name,
      points: s.totalPoints,
      appointmentsBooked: s.appointmentsBooked,
      outboundCalls: s.outboundCalls,
    })),
    pendingConfirmations: pendingConfirmations.length,
    outboundProgress: { made: outboundToday, target: 20 },
    asapListCount: asapCount,
    productionSuggestions,
    productionGap,
  });
}

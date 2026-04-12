import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";

// GET - full day schedule with operatory grid
export async function GET(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const user = session.user as any;

  const date = req.nextUrl.searchParams.get("date") || new Date().toISOString().split("T")[0];

  const operatories = await prisma.operatory.findMany({
    where: { practiceId: user.practiceId, active: true },
    orderBy: { sortOrder: "asc" },
  });

  const appointments = await prisma.appointment.findMany({
    where: { practiceId: user.practiceId, date },
    include: {
      patient: { select: { firstName: true, lastName: true, phone: true, cancelCount: true } },
      bookedBy: { select: { name: true } },
    },
    orderBy: { startTime: "asc" },
  });

  let config = await prisma.scheduleConfig.findUnique({
    where: { practiceId: user.practiceId },
  });
  if (!config) {
    config = await prisma.scheduleConfig.create({ data: { practiceId: user.practiceId } });
  }

  // Build operatory grid
  const grid = operatories.map(op => ({
    id: op.id,
    name: op.name,
    type: op.type,
    appointments: appointments
      .filter(a => a.operatoryId === op.id)
      .map(a => ({
        id: a.id,
        startTime: a.startTime,
        endTime: a.endTime,
        duration: a.duration,
        patientName: a.patientName,
        procedureName: a.procedureName,
        category: a.category,
        productionValue: a.productionValue,
        status: a.status,
        confirmStatus: a.confirmStatus,
        cancelCount: a.patient?.cancelCount || 0,
        bookedBy: a.bookedBy?.name || "",
      })),
  }));

  const totalProduction = appointments
    .filter(a => a.status !== "cancelled" && a.status !== "no_show")
    .reduce((sum, a) => sum + a.productionValue, 0);

  return NextResponse.json({
    date,
    config: {
      startTime: config.startTime,
      endTime: config.endTime,
      slotDuration: config.slotDuration,
      dailyProductionTarget: config.dailyProductionTarget,
      anchorMorningStart: config.anchorMorningStart,
      anchorMorningEnd: config.anchorMorningEnd,
      anchorAfternoonStart: config.anchorAfternoonStart,
      anchorAfternoonEnd: config.anchorAfternoonEnd,
      emergencySlotTime: config.emergencySlotTime,
    },
    operatories: grid,
    totalProduction,
    targetProduction: config.dailyProductionTarget,
  });
}

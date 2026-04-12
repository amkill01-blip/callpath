import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";

// GET - fetch appointments for a date
export async function GET(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const user = session.user as any;

  const date = req.nextUrl.searchParams.get("date") || new Date().toISOString().split("T")[0];

  const appointments = await prisma.appointment.findMany({
    where: { practiceId: user.practiceId, date },
    include: {
      operatory: true,
      procedure: true,
      patient: { select: { id: true, firstName: true, lastName: true, phone: true } },
      bookedBy: { select: { id: true, name: true } },
    },
    orderBy: { startTime: "asc" },
  });

  return NextResponse.json(appointments);
}

// POST - create appointment
export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const user = session.user as any;

  const data = await req.json();

  const appointment = await prisma.appointment.create({
    data: {
      practiceId: user.practiceId,
      bookedByUserId: user.userId,
      patientId: data.patientId || null,
      operatoryId: data.operatoryId,
      procedureId: data.procedureId || null,
      callRecordId: data.callRecordId || null,
      date: data.date,
      startTime: data.startTime,
      endTime: data.endTime,
      duration: data.duration,
      procedureName: data.procedureName || "",
      category: data.category || "wave",
      productionValue: data.productionValue || 0,
      patientName: data.patientName || "",
      patientPhone: data.patientPhone || "",
      notes: data.notes || "",
      status: "scheduled",
    },
  });

  // Generate 3-touch confirmation tasks
  const apptDate = new Date(data.date + "T00:00:00");
  const now = new Date();
  const touches = [
    { touchNumber: 1, daysBeforeLabel: "7d", daysBefore: 7 },
    { touchNumber: 2, daysBeforeLabel: "2d", daysBefore: 2 },
    { touchNumber: 3, daysBeforeLabel: "day", daysBefore: 0 },
  ];

  const confirmTasks = touches
    .map(t => {
      const dueDate = new Date(apptDate);
      dueDate.setDate(dueDate.getDate() - t.daysBefore);
      // Only create if due date is in the future
      if (dueDate <= now && t.daysBefore > 0) return null;
      return {
        appointmentId: appointment.id,
        touchNumber: t.touchNumber,
        dueDate: dueDate.toISOString().split("T")[0],
      };
    })
    .filter(Boolean) as { appointmentId: string; touchNumber: number; dueDate: string }[];

  if (confirmTasks.length > 0) {
    await prisma.confirmationTask.createMany({ data: confirmTasks });
  }

  // Update staff score
  const today = new Date().toISOString().split("T")[0];
  await prisma.staffScore.upsert({
    where: { userId_date: { userId: user.userId, date: today } },
    update: { appointmentsBooked: { increment: 1 }, totalPoints: { increment: 5 } },
    create: {
      practiceId: user.practiceId,
      userId: user.userId,
      date: today,
      appointmentsBooked: 1,
      totalPoints: 5,
    },
  });

  // Score anchor placement
  if (data.category === "anchor") {
    const config = await prisma.scheduleConfig.findUnique({ where: { practiceId: user.practiceId } });
    if (config) {
      const t = parseInt(data.startTime.split(":")[0]) * 60 + parseInt(data.startTime.split(":")[1]);
      const amS = parseInt(config.anchorMorningStart.split(":")[0]) * 60 + parseInt(config.anchorMorningStart.split(":")[1]);
      const amE = parseInt(config.anchorMorningEnd.split(":")[0]) * 60 + parseInt(config.anchorMorningEnd.split(":")[1]);
      const pmS = parseInt(config.anchorAfternoonStart.split(":")[0]) * 60 + parseInt(config.anchorAfternoonStart.split(":")[1]);
      const pmE = parseInt(config.anchorAfternoonEnd.split(":")[0]) * 60 + parseInt(config.anchorAfternoonEnd.split(":")[1]);
      const inWindow = (t >= amS && t < amE) || (t >= pmS && t < pmE);
      if (inWindow) {
        await prisma.staffScore.upsert({
          where: { userId_date: { userId: user.userId, date: today } },
          update: { anchorsPlaced: { increment: 1 }, totalPoints: { increment: 15 } },
          create: {
            practiceId: user.practiceId,
            userId: user.userId,
            date: today,
            anchorsPlaced: 1,
            totalPoints: 15,
          },
        });
      }
    }
  }

  return NextResponse.json(appointment);
}

// PUT - update appointment (status, confirmStatus, etc.)
export async function PUT(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id, ...data } = await req.json();
  if (!id) return NextResponse.json({ error: "id required" }, { status: 400 });

  const appointment = await prisma.appointment.update({
    where: { id },
    data,
  });

  return NextResponse.json(appointment);
}

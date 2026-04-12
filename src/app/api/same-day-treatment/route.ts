import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";

// GET - Same-day treatment capture stats
// Tracks when additional treatment is booked on the same day patient visited
export async function GET(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const user = session.user as any;

  const days = parseInt(req.nextUrl.searchParams.get("days") || "30");
  const since = new Date();
  since.setDate(since.getDate() - days);
  const sinceStr = since.toISOString().split("T")[0];

  // Get all completed appointments in the period
  const completedAppts = await prisma.appointment.findMany({
    where: {
      practiceId: user.practiceId,
      status: "completed",
      date: { gte: sinceStr },
    },
    select: {
      id: true, patientId: true, date: true, productionValue: true,
      procedureName: true, category: true, bookedByUserId: true,
      createdAt: true,
    },
    orderBy: { date: "desc" },
  });

  // Find same-day captures: appointments where createdAt date === appointment date
  // This means the appointment was booked the same day the patient was in
  const sameDayCaptures: {
    date: string;
    patientId: string;
    originalProcedure: string;
    capturedProcedure: string;
    capturedProduction: number;
    bookedByUserId: string | null;
  }[] = [];

  // Group completed appointments by patient + date
  const patientDayMap = new Map<string, typeof completedAppts>();
  for (const appt of completedAppts) {
    if (!appt.patientId) continue;
    const key = `${appt.patientId}_${appt.date}`;
    if (!patientDayMap.has(key)) patientDayMap.set(key, []);
    patientDayMap.get(key)!.push(appt);
  }

  // Also check: appointments booked on the same date as a completed appointment
  // (even if the new appointment is for a future date — the capture happened same-day)
  const allBookedAppts = await prisma.appointment.findMany({
    where: {
      practiceId: user.practiceId,
      createdAt: { gte: since },
      status: { notIn: ["cancelled"] },
    },
    select: {
      id: true, patientId: true, date: true, productionValue: true,
      procedureName: true, category: true, bookedByUserId: true,
      createdAt: true,
    },
  });

  // For each completed appointment, check if additional appointments were booked
  // for the same patient on that same calendar day
  for (const completed of completedAppts) {
    if (!completed.patientId) continue;

    const completedDate = completed.date;
    const bookedSameDay = allBookedAppts.filter(a =>
      a.patientId === completed.patientId &&
      a.id !== completed.id &&
      a.createdAt.toISOString().split("T")[0] === completedDate
    );

    for (const captured of bookedSameDay) {
      sameDayCaptures.push({
        date: completedDate,
        patientId: completed.patientId,
        originalProcedure: completed.procedureName,
        capturedProcedure: captured.procedureName,
        capturedProduction: captured.productionValue,
        bookedByUserId: captured.bookedByUserId,
      });
    }
  }

  // Deduplicate by captured appointment
  const seen = new Set<string>();
  const uniqueCaptures = sameDayCaptures.filter(c => {
    const key = `${c.patientId}_${c.date}_${c.capturedProcedure}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });

  // Stats by staff
  const staff = await prisma.user.findMany({
    where: { practiceId: user.practiceId, active: true },
    select: { id: true, name: true },
  });

  const staffCaptures = staff.map(s => {
    const myCaptures = uniqueCaptures.filter(c => c.bookedByUserId === s.id);
    return {
      userId: s.id,
      name: s.name,
      captures: myCaptures.length,
      capturedProduction: myCaptures.reduce((sum, c) => sum + c.capturedProduction, 0),
    };
  }).filter(s => s.captures > 0).sort((a, b) => b.capturedProduction - a.capturedProduction);

  // Unique patient visit days (denominator for capture rate)
  const uniqueVisitDays = new Set(
    completedAppts.filter(a => a.patientId).map(a => `${a.patientId}_${a.date}`)
  ).size;

  return NextResponse.json({
    period: days,
    totalCaptures: uniqueCaptures.length,
    totalCapturedProduction: uniqueCaptures.reduce((s, c) => s + c.capturedProduction, 0),
    uniquePatientVisits: uniqueVisitDays,
    captureRate: uniqueVisitDays > 0
      ? Math.round((uniqueCaptures.length / uniqueVisitDays) * 100) : 0,
    recentCaptures: uniqueCaptures.slice(0, 10),
    staffCaptures,
  });
}

// POST - Manually log a same-day treatment capture
// (When front desk books additional treatment while patient is in-office)
export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  // This is handled through the normal booking flow — when staff books an appointment
  // for a patient who has a completed appointment today, it auto-counts as a same-day capture.
  // No separate tracking needed.
  return NextResponse.json({ message: "Same-day captures are tracked automatically through the booking flow." });
}

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";

// GET - Revenue per call broken down by staff member
// Links inbound calls → booked appointments → production value
export async function GET(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const user = session.user as any;

  const period = req.nextUrl.searchParams.get("period") || "30"; // days
  const daysBack = parseInt(period);

  const since = new Date();
  since.setDate(since.getDate() - daysBack);

  // Get all staff
  const staff = await prisma.user.findMany({
    where: { practiceId: user.practiceId, active: true },
    select: { id: true, name: true, role: true },
  });

  // Inbound calls per staff (from Part 1 Call Guide)
  const inboundCalls = await prisma.callRecord.findMany({
    where: {
      practiceId: user.practiceId,
      createdAt: { gte: since },
    },
    select: { id: true, userId: true, outcome: true, callType: true },
  });

  // Appointments linked to calls (revenue generated from calls)
  const callLinkedAppts = await prisma.appointment.findMany({
    where: {
      practiceId: user.practiceId,
      callRecordId: { not: null },
      createdAt: { gte: since },
      status: { notIn: ["cancelled"] },
    },
    select: {
      id: true, bookedByUserId: true, productionValue: true, callRecordId: true,
      status: true, category: true,
    },
  });

  // Outbound calls per staff
  const outboundCalls = await prisma.outboundCall.findMany({
    where: {
      practiceId: user.practiceId,
      createdAt: { gte: since },
    },
    select: { id: true, userId: true, result: true },
  });

  // All appointments booked by staff (with or without call link)
  const allBookedAppts = await prisma.appointment.findMany({
    where: {
      practiceId: user.practiceId,
      bookedByUserId: { not: null },
      createdAt: { gte: since },
      status: { notIn: ["cancelled"] },
    },
    select: { id: true, bookedByUserId: true, productionValue: true },
  });

  // Build per-staff breakdown
  const staffMetrics = staff.map(s => {
    const myInbound = inboundCalls.filter(c => c.userId === s.id);
    const myInboundBooked = myInbound.filter(c => c.outcome === "appointment_booked");
    const myOutbound = outboundCalls.filter(c => c.userId === s.id);
    const myOutboundScheduled = myOutbound.filter(c => c.result === "scheduled");
    const myBookedAppts = allBookedAppts.filter(a => a.bookedByUserId === s.id);
    const myCallLinked = callLinkedAppts.filter(a => {
      const callRecord = inboundCalls.find(c => c.id === a.callRecordId);
      return callRecord?.userId === s.id;
    });

    const totalCalls = myInbound.length + myOutbound.length;
    const totalRevenue = myBookedAppts.reduce((sum, a) => sum + a.productionValue, 0);
    const callLinkedRevenue = myCallLinked.reduce((sum, a) => sum + a.productionValue, 0);

    return {
      userId: s.id,
      name: s.name,
      role: s.role,
      inboundCalls: myInbound.length,
      inboundBooked: myInboundBooked.length,
      inboundConversion: myInbound.length > 0
        ? Math.round((myInboundBooked.length / myInbound.length) * 100) : 0,
      outboundCalls: myOutbound.length,
      outboundScheduled: myOutboundScheduled.length,
      outboundConversion: myOutbound.length > 0
        ? Math.round((myOutboundScheduled.length / myOutbound.length) * 100) : 0,
      totalCalls,
      appointmentsBooked: myBookedAppts.length,
      totalRevenue,
      callLinkedRevenue,
      revenuePerCall: totalCalls > 0 ? Math.round(totalRevenue / totalCalls) : 0,
      revenuePerBookedAppt: myBookedAppts.length > 0
        ? Math.round(totalRevenue / myBookedAppts.length) : 0,
    };
  });

  // Sort by revenue per call descending
  staffMetrics.sort((a, b) => b.revenuePerCall - a.revenuePerCall);

  // Practice-wide totals
  const practiceTotal = {
    totalCalls: staffMetrics.reduce((s, m) => s + m.totalCalls, 0),
    totalRevenue: staffMetrics.reduce((s, m) => s + m.totalRevenue, 0),
    totalBooked: staffMetrics.reduce((s, m) => s + m.appointmentsBooked, 0),
    revenuePerCall: 0,
    revenuePerBookedAppt: 0,
  };
  practiceTotal.revenuePerCall = practiceTotal.totalCalls > 0
    ? Math.round(practiceTotal.totalRevenue / practiceTotal.totalCalls) : 0;
  practiceTotal.revenuePerBookedAppt = practiceTotal.totalBooked > 0
    ? Math.round(practiceTotal.totalRevenue / practiceTotal.totalBooked) : 0;

  return NextResponse.json({
    period: daysBack,
    staff: staffMetrics,
    practice: practiceTotal,
  });
}

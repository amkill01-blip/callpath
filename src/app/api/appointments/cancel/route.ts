import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { matchASAPToGap } from "@/lib/scheduling";

// POST - cancel an appointment and suggest ASAP list matches
export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const user = session.user as any;

  const { appointmentId, reason = "" } = await req.json();

  const appointment = await prisma.appointment.update({
    where: { id: appointmentId },
    data: { status: "cancelled", notes: reason ? `Cancelled: ${reason}` : "Cancelled" },
  });

  // Increment patient cancel count
  if (appointment.patientId) {
    await prisma.patient.update({
      where: { id: appointment.patientId },
      data: { cancelCount: { increment: 1 } },
    });
  }

  // Find ASAP matches for the gap
  const asapEntries = await prisma.aSAPListEntry.findMany({
    where: { practiceId: user.practiceId, active: true },
  });

  const matches = matchASAPToGap(
    appointment.startTime,
    appointment.endTime,
    appointment.operatoryId,
    asapEntries.map(e => ({
      id: e.id,
      patientName: e.patientName,
      procedureName: e.procedureName,
      duration: e.duration,
      productionValue: e.productionValue,
      preferredTimes: e.preferredTimes,
      category: e.category,
    }))
  );

  // Get full ASAP entry details for matches
  const matchedEntries = matches.slice(0, 5).map(m => {
    const entry = asapEntries.find(e => e.id === m.entryId);
    return { ...entry, score: m.score, reason: m.reason };
  });

  return NextResponse.json({
    cancelled: appointment,
    asapMatches: matchedEntries,
    productionLoss: appointment.productionValue,
  });
}

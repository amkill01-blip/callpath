import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const PRIORITY_ORDER: Record<string, number> = {
  new_patient: 1,
  emergency: 2,
  recall_hygiene: 3,
  treatment_followup: 4,
  cancel_reschedule: 5,
  missed_callback: 6,
  insurance_billing: 7,
  prescription_clinical: 8,
  general_inquiry: 9,
};

export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const user = session.user as any;

    const callbacks = await prisma.callRecord.findMany({
      where: {
        practiceId: user.practiceId,
        OR: [
          { outcome: "callback_needed" },
          { outcome: "no_action" },
          { followUpRequired: true },
        ],
      },
      include: {
        user: { select: { name: true } },
        patient: { select: { firstName: true, lastName: true, phone: true } },
      },
      orderBy: { callStart: "desc" },
      take: 50,
    });

    const sorted = callbacks.sort(
      (a, b) =>
        (PRIORITY_ORDER[a.callType] || 99) - (PRIORITY_ORDER[b.callType] || 99)
    );

    return NextResponse.json(sorted);
  } catch (error) {
    return NextResponse.json(
      { error: "Failed to fetch callbacks" },
      { status: 500 }
    );
  }
}

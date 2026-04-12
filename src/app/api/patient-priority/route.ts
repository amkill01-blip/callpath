import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";

// GET - Ranked patient list for outbound calls
// Scores patients by: unscheduled treatment value, time since last visit,
// insurance year-end proximity, no future appointment
export async function GET(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const user = session.user as any;

  const limit = parseInt(req.nextUrl.searchParams.get("limit") || "25");
  const callType = req.nextUrl.searchParams.get("type"); // recall | reactivation | treatment_followup

  const today = new Date().toISOString().split("T")[0];

  // Get all patients for this practice
  const patients = await prisma.patient.findMany({
    where: { practiceId: user.practiceId },
    include: {
      appointments: {
        where: { status: { notIn: ["cancelled", "no_show"] } },
        orderBy: { date: "desc" },
        take: 5,
        select: {
          id: true, date: true, status: true, procedureName: true,
          productionValue: true, category: true,
        },
      },
      callRecords: {
        orderBy: { createdAt: "desc" },
        take: 3,
        select: {
          id: true, callType: true, outcome: true, createdAt: true,
          appointmentType: true, notes: true,
        },
      },
      outboundCalls: {
        orderBy: { createdAt: "desc" },
        take: 3,
        select: { id: true, callType: true, result: true, createdAt: true },
      },
    },
  });

  const now = new Date();
  const monthsLeftInYear = 12 - now.getMonth(); // insurance benefit urgency

  const scored = patients.map(patient => {
    let score = 0;
    let reasons: string[] = [];
    let suggestedCallType = "recall";

    // --- Factor 1: Has future appointment? ---
    const futureAppts = patient.appointments.filter(a => a.date >= today && a.status !== "completed");
    if (futureAppts.length > 0) {
      // Already scheduled — very low priority
      return null;
    }

    // --- Factor 2: Time since last visit ---
    const pastAppts = patient.appointments.filter(a => a.date < today || a.status === "completed");
    const lastVisit = pastAppts.length > 0 ? pastAppts[0] : null;

    if (lastVisit) {
      const daysSinceVisit = Math.floor(
        (now.getTime() - new Date(lastVisit.date).getTime()) / (1000 * 60 * 60 * 24)
      );

      if (daysSinceVisit > 365) {
        // Reactivation candidate (>1 year)
        score += 30;
        reasons.push(`Last visit ${Math.floor(daysSinceVisit / 30)} months ago`);
        suggestedCallType = "reactivation";
      } else if (daysSinceVisit > 150) {
        // Recall due (5+ months)
        score += 25;
        reasons.push(`Due for recall (${Math.floor(daysSinceVisit / 30)}mo since last visit)`);
        suggestedCallType = "recall";
      } else if (daysSinceVisit > 90) {
        score += 10;
        reasons.push(`${Math.floor(daysSinceVisit / 30)} months since last visit`);
        suggestedCallType = "recall";
      } else {
        // Recent visit, low recall priority
        score += 2;
      }
    } else {
      // No visit history at all — new patient who never showed?
      score += 15;
      reasons.push("No visit history");
      suggestedCallType = "reactivation";
    }

    // --- Factor 3: Unscheduled treatment value ---
    // Look at call records for treatment mentioned but not booked
    const treatmentCalls = patient.callRecords.filter(
      c => c.outcome !== "appointment_booked" &&
        (c.callType === "treatment_plan" || c.appointmentType || c.notes)
    );
    if (treatmentCalls.length > 0) {
      score += 20;
      reasons.push("Has unscheduled treatment");
      suggestedCallType = "treatment_followup";
    }

    // Check for high-production past appointments (indicates high-value patient)
    const totalPastProduction = pastAppts.reduce((sum, a) => sum + a.productionValue, 0);
    if (totalPastProduction > 2000) {
      score += 15;
      reasons.push(`High-value patient ($${totalPastProduction.toLocaleString()} history)`);
    } else if (totalPastProduction > 500) {
      score += 8;
    }

    // --- Factor 4: Insurance benefits urgency ---
    // Patients lose unused benefits at year-end; higher urgency later in year
    if (patient.insuranceCarrier && monthsLeftInYear <= 4) {
      score += 15;
      reasons.push(`${monthsLeftInYear} months left to use insurance benefits`);
    } else if (patient.insuranceCarrier && monthsLeftInYear <= 6) {
      score += 8;
      reasons.push("Insurance benefits expiring soon");
    }

    // --- Factor 5: Cancel/no-show history penalty ---
    if (patient.cancelCount >= 3) {
      score -= 10;
      reasons.push(`⚠ ${patient.cancelCount} past cancellations`);
    } else if (patient.cancelCount >= 1) {
      score -= 3;
    }

    // --- Factor 6: Recent outbound call cooldown ---
    const recentOutbound = patient.outboundCalls.find(c => {
      const daysSince = Math.floor(
        (now.getTime() - new Date(c.createdAt).getTime()) / (1000 * 60 * 60 * 24)
      );
      return daysSince < 7;
    });
    if (recentOutbound) {
      score -= 20;
      reasons.push("Called within last 7 days");
    }

    return {
      id: patient.id,
      firstName: patient.firstName,
      lastName: patient.lastName,
      phone: patient.phone,
      email: patient.email,
      insuranceCarrier: patient.insuranceCarrier,
      cancelCount: patient.cancelCount,
      lastVisitDate: lastVisit?.date || null,
      lastVisitProcedure: lastVisit?.procedureName || null,
      pastProduction: totalPastProduction,
      score,
      reasons,
      suggestedCallType,
    };
  });

  // Filter nulls (patients with future appointments), then sort by score desc
  let ranked = scored
    .filter((p): p is NonNullable<typeof p> => p !== null && p.score > 0)
    .sort((a, b) => b.score - a.score);

  // Filter by call type if requested
  if (callType) {
    ranked = ranked.filter(p => p.suggestedCallType === callType);
  }

  return NextResponse.json({
    patients: ranked.slice(0, limit),
    total: ranked.length,
    monthsLeftInYear,
  });
}

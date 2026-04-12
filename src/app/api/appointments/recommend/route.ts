import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { recommendSlots } from "@/lib/scheduling";

// GET - recommend top 4 slots for a procedure on a date
export async function GET(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const user = session.user as any;

  const date = req.nextUrl.searchParams.get("date");
  const procedureId = req.nextUrl.searchParams.get("procedureId");
  const duration = parseInt(req.nextUrl.searchParams.get("duration") || "30");
  const category = (req.nextUrl.searchParams.get("category") || "wave") as "anchor" | "wave";
  const productionValue = parseInt(req.nextUrl.searchParams.get("productionValue") || "0");
  const isNewPatient = req.nextUrl.searchParams.get("isNewPatient") === "true";

  if (!date) {
    return NextResponse.json({ error: "date required" }, { status: 400 });
  }

  // Get config
  let config = await prisma.scheduleConfig.findUnique({
    where: { practiceId: user.practiceId },
  });
  if (!config) {
    config = await prisma.scheduleConfig.create({
      data: { practiceId: user.practiceId },
    });
  }

  // Get operatories
  const operatories = await prisma.operatory.findMany({
    where: { practiceId: user.practiceId, active: true },
    orderBy: { sortOrder: "asc" },
  });

  // Get existing appointments for this date
  const existing = await prisma.appointment.findMany({
    where: {
      practiceId: user.practiceId,
      date,
      status: { notIn: ["cancelled", "no_show"] },
    },
  });

  const recommendations = recommendSlots(
    duration,
    category,
    productionValue,
    isNewPatient,
    operatories.map(o => ({ id: o.id, name: o.name, type: o.type })),
    existing.map(a => ({
      id: a.id,
      operatoryId: a.operatoryId,
      startTime: a.startTime,
      endTime: a.endTime,
      duration: a.duration,
      category: a.category,
      productionValue: a.productionValue,
      status: a.status,
    })),
    config
  );

  return NextResponse.json(recommendations);
}

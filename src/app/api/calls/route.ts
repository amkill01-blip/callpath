import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function POST(request: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { callType, patientId } = await request.json();
    const user = session.user as any;

    const call = await prisma.callRecord.create({
      data: {
        practiceId: user.practiceId,
        userId: user.id,
        callType,
        patientId: patientId || null,
        callStart: new Date(),
      },
    });

    return NextResponse.json(call);
  } catch (error) {
    console.error("Create call error:", error);
    return NextResponse.json(
      { error: "Failed to create call" },
      { status: 500 }
    );
  }
}

export async function GET(request: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const user = session.user as any;
    const { searchParams } = new URL(request.url);
    const dateFrom = searchParams.get("from");
    const dateTo = searchParams.get("to");
    const callType = searchParams.get("type");
    const staffId = searchParams.get("staff");
    const outcome = searchParams.get("outcome");
    const limit = parseInt(searchParams.get("limit") || "50");

    const where: any = { practiceId: user.practiceId };
    if (callType) where.callType = callType;
    if (staffId) where.userId = staffId;
    if (outcome) where.outcome = outcome;
    if (dateFrom || dateTo) {
      where.callStart = {};
      if (dateFrom) where.callStart.gte = new Date(dateFrom);
      if (dateTo) where.callStart.lte = new Date(dateTo);
    }

    const calls = await prisma.callRecord.findMany({
      where,
      include: {
        user: { select: { name: true } },
        patient: { select: { firstName: true, lastName: true } },
      },
      orderBy: { callStart: "desc" },
      take: limit,
    });

    return NextResponse.json(calls);
  } catch (error) {
    console.error("Fetch calls error:", error);
    return NextResponse.json(
      { error: "Failed to fetch calls" },
      { status: 500 }
    );
  }
}

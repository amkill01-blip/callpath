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

    const user = session.user as any;
    const body = await request.json();

    const patient = await prisma.patient.create({
      data: {
        practiceId: user.practiceId,
        firstName: body.firstName,
        lastName: body.lastName,
        dob: body.dob || "",
        phone: body.phone || "",
        email: body.email || "",
        address: body.address || "",
        insuranceCarrier: body.insuranceCarrier || "",
        insuranceId: body.insuranceId || "",
        groupNumber: body.groupNumber || "",
        subscriberName: body.subscriberName || "",
        referralSource: body.referralSource || "",
      },
    });

    return NextResponse.json(patient);
  } catch (error) {
    console.error("Create patient error:", error);
    return NextResponse.json(
      { error: "Failed to create patient" },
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
    const patients = await prisma.patient.findMany({
      where: { practiceId: user.practiceId },
      orderBy: { lastName: "asc" },
      take: 100,
    });

    return NextResponse.json(patients);
  } catch (error) {
    return NextResponse.json(
      { error: "Failed to fetch patients" },
      { status: 500 }
    );
  }
}

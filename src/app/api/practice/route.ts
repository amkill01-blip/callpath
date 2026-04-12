import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { CALL_TYPES } from "@/lib/scripts";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { practiceName, address, phone, hours, managerName, email, password } =
      body;

    if (!practiceName || !managerName || !email || !password) {
      return NextResponse.json(
        { error: "Missing required fields" },
        { status: 400 }
      );
    }

    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return NextResponse.json(
        { error: "Email already registered" },
        { status: 400 }
      );
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const practice = await prisma.practice.create({
      data: {
        name: practiceName,
        address: address || "",
        phone: phone || "",
        hours: hours || "",
        users: {
          create: {
            name: managerName,
            email,
            password: hashedPassword,
            role: "manager",
          },
        },
        scripts: {
          create: CALL_TYPES.map((ct) => ({
            callType: ct.id,
            steps: JSON.stringify(ct.steps),
            language: "en",
            active: true,
          })),
        },
      },
    });

    return NextResponse.json({ success: true, practiceId: practice.id });
  } catch (error: any) {
    console.error("Practice setup error:", error?.message || error);
    return NextResponse.json(
      { error: error?.message || "Failed to create practice" },
      { status: 500 }
    );
  }
}

export async function GET(request: Request) {
  try {
    // Get practice info for quick reference panel
    const { searchParams } = new URL(request.url);
    const practiceId = searchParams.get("id");
    if (!practiceId) {
      return NextResponse.json({ error: "Missing practice ID" }, { status: 400 });
    }

    const practice = await prisma.practice.findUnique({
      where: { id: practiceId },
      select: { id: true, name: true, address: true, phone: true, hours: true, faqs: true, insuranceList: true },
    });

    return NextResponse.json(practice);
  } catch {
    return NextResponse.json({ error: "Failed to fetch practice" }, { status: 500 });
  }
}

import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    const body = await request.json();

    const call = await prisma.callRecord.update({
      where: { id },
      data: {
        ...body,
        callEnd: body.callEnd ? new Date(body.callEnd) : undefined,
      },
    });

    return NextResponse.json(call);
  } catch (error) {
    console.error("Update call error:", error);
    return NextResponse.json(
      { error: "Failed to update call" },
      { status: 500 }
    );
  }
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    const call = await prisma.callRecord.findUnique({
      where: { id },
      include: {
        user: { select: { name: true } },
        patient: true,
        actionItems: true,
      },
    });

    return NextResponse.json(call);
  } catch (error) {
    return NextResponse.json(
      { error: "Failed to fetch call" },
      { status: 500 }
    );
  }
}

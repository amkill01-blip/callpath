import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { CALL_TYPES } from "@/lib/scripts";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ callType: string }> }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { callType } = await params;
    const user = session.user as any;

    // Try practice-specific script first, then system default
    let script = await prisma.script.findFirst({
      where: {
        practiceId: user.practiceId,
        callType,
        active: true,
      },
    });

    if (!script) {
      script = await prisma.script.findFirst({
        where: {
          practiceId: null,
          callType,
          active: true,
        },
      });
    }

    if (script) {
      return NextResponse.json({
        id: script.id,
        callType: script.callType,
        steps: JSON.parse(script.steps),
        language: script.language,
      });
    }

    // Fallback to hardcoded scripts
    const defaultScript = CALL_TYPES.find((ct) => ct.id === callType);
    if (defaultScript) {
      return NextResponse.json({
        callType: defaultScript.id,
        steps: defaultScript.steps,
        language: "en",
      });
    }

    return NextResponse.json({ error: "Script not found" }, { status: 404 });
  } catch (error) {
    return NextResponse.json(
      { error: "Failed to fetch script" },
      { status: 500 }
    );
  }
}

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ callType: string }> }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const user = session.user as any;
    if (user.role !== "manager") {
      return NextResponse.json({ error: "Managers only" }, { status: 403 });
    }

    const { callType } = await params;
    const { steps } = await request.json();

    // Upsert practice-specific script
    const existing = await prisma.script.findFirst({
      where: { practiceId: user.practiceId, callType },
    });

    let script;
    if (existing) {
      script = await prisma.script.update({
        where: { id: existing.id },
        data: { steps: JSON.stringify(steps) },
      });
    } else {
      script = await prisma.script.create({
        data: {
          practiceId: user.practiceId,
          callType,
          steps: JSON.stringify(steps),
          language: "en",
          active: true,
        },
      });
    }

    return NextResponse.json(script);
  } catch (error) {
    return NextResponse.json(
      { error: "Failed to update script" },
      { status: 500 }
    );
  }
}

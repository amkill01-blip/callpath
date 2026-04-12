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

    const items = body.items as {
      description: string;
      dueDate?: string;
    }[];

    const created = await Promise.all(
      items.map((item) =>
        prisma.actionItem.create({
          data: {
            callRecordId: body.callRecordId,
            practiceId: user.practiceId,
            description: item.description,
            dueDate: item.dueDate || "",
          },
        })
      )
    );

    return NextResponse.json(created);
  } catch (error) {
    return NextResponse.json(
      { error: "Failed to create action items" },
      { status: 500 }
    );
  }
}

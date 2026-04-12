import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";

export async function GET(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const user = session.user as any;

  const period = req.nextUrl.searchParams.get("period") || "week"; // day | week

  const now = new Date();
  let startDate: string;

  if (period === "day") {
    startDate = now.toISOString().split("T")[0];
  } else {
    // Start of current week (Monday)
    const dayOfWeek = now.getDay();
    const monday = new Date(now);
    monday.setDate(now.getDate() - (dayOfWeek === 0 ? 6 : dayOfWeek - 1));
    startDate = monday.toISOString().split("T")[0];
  }

  const endDate = now.toISOString().split("T")[0];

  // Get all staff scores for the period
  const scores = await prisma.staffScore.findMany({
    where: {
      practiceId: user.practiceId,
      date: { gte: startDate, lte: endDate },
    },
    include: {
      user: { select: { id: true, name: true, role: true } },
    },
  });

  // Aggregate by user
  const userScores: Record<string, {
    userId: string;
    name: string;
    role: string;
    totalPoints: number;
    appointmentsBooked: number;
    outboundCalls: number;
    outboundScheduled: number;
    confirmationsMade: number;
    anchorsPlaced: number;
    wavesOptimal: number;
    nextApptBooked: number;
    conversionRate: number;
  }> = {};

  for (const s of scores) {
    if (!userScores[s.userId]) {
      userScores[s.userId] = {
        userId: s.userId,
        name: s.user.name,
        role: s.user.role,
        totalPoints: 0,
        appointmentsBooked: 0,
        outboundCalls: 0,
        outboundScheduled: 0,
        confirmationsMade: 0,
        anchorsPlaced: 0,
        wavesOptimal: 0,
        nextApptBooked: 0,
        conversionRate: 0,
      };
    }
    const u = userScores[s.userId];
    u.totalPoints += s.totalPoints;
    u.appointmentsBooked += s.appointmentsBooked;
    u.outboundCalls += s.outboundCalls;
    u.outboundScheduled += s.outboundScheduled;
    u.confirmationsMade += s.confirmationsMade;
    u.anchorsPlaced += s.anchorsPlaced;
    u.wavesOptimal += s.wavesOptimal;
    u.nextApptBooked += s.nextApptBooked;
  }

  // Calculate conversion rates
  const leaderboard = Object.values(userScores)
    .map(u => ({
      ...u,
      conversionRate: u.outboundCalls > 0
        ? Math.round((u.outboundScheduled / u.outboundCalls) * 100)
        : 0,
    }))
    .sort((a, b) => b.totalPoints - a.totalPoints);

  // Add rank
  const ranked = leaderboard.map((entry, i) => ({ ...entry, rank: i + 1 }));

  return NextResponse.json({
    period,
    startDate,
    endDate,
    leaderboard: ranked,
  });
}

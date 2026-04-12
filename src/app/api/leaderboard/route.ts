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
      isAI: false,
      conversionRate: u.outboundCalls > 0
        ? Math.round((u.outboundScheduled / u.outboundCalls) * 100)
        : 0,
    }));

  // Add AI agents to leaderboard
  const aiAgents = await prisma.aIAgent.findMany({
    where: { practiceId: user.practiceId, active: true },
  });

  const startDateTime = new Date(startDate + "T00:00:00");

  for (const agent of aiAgents) {
    const aiCalls = await prisma.aICallRecord.findMany({
      where: {
        aiAgentId: agent.id,
        createdAt: { gte: startDateTime },
      },
      select: {
        appointmentBooked: true,
        transferred: true,
        productionValue: true,
        isNewPatient: true,
      },
    });

    if (aiCalls.length === 0) continue;

    const booked = aiCalls.filter(c => c.appointmentBooked).length;
    const totalCalls = aiCalls.length;

    // AI scoring: same rules as human staff
    // 5 pts per appointment booked, 2 pts per call handled, 10 pts per new patient booked
    const aiPoints = (booked * 5) + (totalCalls * 2) + (aiCalls.filter(c => c.isNewPatient && c.appointmentBooked).length * 10);

    leaderboard.push({
      userId: `ai_${agent.id}`,
      name: `${agent.name} 🤖`,
      role: "ai_agent",
      totalPoints: aiPoints,
      appointmentsBooked: booked,
      outboundCalls: totalCalls, // repurposed as "calls handled"
      outboundScheduled: booked,
      confirmationsMade: 0,
      anchorsPlaced: 0,
      wavesOptimal: 0,
      nextApptBooked: 0,
      isAI: true,
      conversionRate: totalCalls > 0 ? Math.round((booked / totalCalls) * 100) : 0,
    });
  }

  // Sort and rank
  leaderboard.sort((a, b) => b.totalPoints - a.totalPoints);
  const ranked = leaderboard.map((entry, i) => ({ ...entry, rank: i + 1 }));

  return NextResponse.json({
    period,
    startDate,
    endDate,
    leaderboard: ranked,
  });
}

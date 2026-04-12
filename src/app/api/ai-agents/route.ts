import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { buildDentalSystemPrompt, getTelephonyProvider } from "@/lib/telephony";

// GET - List AI agents for this practice
export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const user = session.user as any;

  const agents = await prisma.aIAgent.findMany({
    where: { practiceId: user.practiceId },
    include: {
      _count: { select: { calls: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  // Get performance stats for each agent (last 30 days)
  const thirtyDaysAgo = new Date();
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

  const agentsWithStats = await Promise.all(
    agents.map(async (agent) => {
      const calls = await prisma.aICallRecord.findMany({
        where: {
          aiAgentId: agent.id,
          createdAt: { gte: thirtyDaysAgo },
        },
        select: {
          outcome: true,
          appointmentBooked: true,
          duration: true,
          transferred: true,
          isNewPatient: true,
          productionValue: true,
          sentiment: true,
        },
      });

      const totalCalls = calls.length;
      const booked = calls.filter(c => c.appointmentBooked).length;
      const transferred = calls.filter(c => c.transferred).length;
      const avgDuration = totalCalls > 0
        ? Math.round(calls.reduce((s, c) => s + c.duration, 0) / totalCalls)
        : 0;
      const newPatients = calls.filter(c => c.isNewPatient).length;
      const totalProduction = calls.reduce((s, c) => s + c.productionValue, 0);
      const positive = calls.filter(c => c.sentiment === "positive").length;

      return {
        ...agent,
        stats: {
          totalCalls,
          appointmentsBooked: booked,
          conversionRate: totalCalls > 0 ? Math.round((booked / totalCalls) * 100) : 0,
          transferred,
          transferRate: totalCalls > 0 ? Math.round((transferred / totalCalls) * 100) : 0,
          avgDuration,
          newPatients,
          totalProduction,
          satisfactionRate: totalCalls > 0 ? Math.round((positive / totalCalls) * 100) : 0,
        },
      };
    })
  );

  return NextResponse.json(agentsWithStats);
}

// POST - Create a new AI agent
export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const user = session.user as any;

  if (user.role !== "manager") {
    return NextResponse.json({ error: "Only managers can create AI agents" }, { status: 403 });
  }

  const data = await req.json();

  // Create the agent in our database
  const agent = await prisma.aIAgent.create({
    data: {
      practiceId: user.practiceId,
      name: data.name || "AI Receptionist",
      voiceId: data.voiceId || "",
      provider: data.provider || "vapi",
      greeting: data.greeting || "Thank you for calling! How can I help you today?",
      personality: data.personality || "friendly, professional, helpful dental receptionist",
      language: data.language || "en",
      escalateEmergency: data.escalateEmergency ?? true,
      escalateOnRequest: data.escalateOnRequest ?? true,
      escalateComplaint: data.escalateComplaint ?? true,
      maxAttempts: data.maxAttempts || 3,
      transferNumbers: JSON.stringify(data.transferNumbers || []),
      afterHoursEnabled: data.afterHoursEnabled ?? true,
      afterHoursMessage: data.afterHoursMessage || "",
    },
  });

  // If API key is configured, create agent on provider too
  const apiKey = process.env.VAPI_API_KEY;
  if (apiKey && data.provider !== "manual") {
    try {
      const practice = await prisma.practice.findUnique({
        where: { id: user.practiceId },
      });
      const procedures = await prisma.procedureTemplate.findMany({
        where: { practiceId: user.practiceId, active: true },
      });

      const provider = getTelephonyProvider(agent.provider, apiKey);
      const systemPrompt = buildDentalSystemPrompt(
        practice!,
        procedures.map(p => ({
          name: p.name,
          duration: p.defaultDuration,
          productionValue: p.productionValue,
        }))
      );

      const result = await provider.createAgent({
        name: agent.name,
        greeting: agent.greeting,
        personality: agent.personality,
        voiceId: agent.voiceId,
        language: agent.language,
        systemPrompt,
        transferNumbers: JSON.parse(agent.transferNumbers || "[]"),
        afterHoursEnabled: agent.afterHoursEnabled,
        afterHoursMessage: agent.afterHoursMessage,
        escalateEmergency: agent.escalateEmergency,
        escalateOnRequest: agent.escalateOnRequest,
        escalateComplaint: agent.escalateComplaint,
        maxAttempts: agent.maxAttempts,
        webhookUrl: `${process.env.NEXTAUTH_URL}/api/webhooks/vapi`,
      });

      // Update with provider IDs
      await prisma.aIAgent.update({
        where: { id: agent.id },
        data: {
          providerId: result.agentId,
          phoneNumber: result.phoneNumber || "",
        },
      });
    } catch (e) {
      console.error("Failed to create agent on provider:", e);
      // Agent still created locally — can connect to provider later
    }
  }

  return NextResponse.json(agent);
}

// PUT - Update an AI agent
export async function PUT(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const user = session.user as any;

  if (user.role !== "manager") {
    return NextResponse.json({ error: "Only managers can update AI agents" }, { status: 403 });
  }

  const data = await req.json();

  const agent = await prisma.aIAgent.update({
    where: { id: data.id },
    data: {
      name: data.name,
      greeting: data.greeting,
      personality: data.personality,
      voiceId: data.voiceId,
      active: data.active,
      escalateEmergency: data.escalateEmergency,
      escalateOnRequest: data.escalateOnRequest,
      escalateComplaint: data.escalateComplaint,
      maxAttempts: data.maxAttempts,
      transferNumbers: data.transferNumbers ? JSON.stringify(data.transferNumbers) : undefined,
      afterHoursEnabled: data.afterHoursEnabled,
      afterHoursMessage: data.afterHoursMessage,
    },
  });

  return NextResponse.json(agent);
}

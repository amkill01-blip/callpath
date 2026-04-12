import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

// POST - Vapi webhook handler
// Receives call lifecycle events: call-started, call-ended, function-call, transcript, etc.
export async function POST(req: NextRequest) {
  const body = await req.json();
  const event = body.message?.type || body.type;

  try {
    switch (event) {
      case "assistant-request":
        // Vapi asking for assistant config — return dynamic config
        return handleAssistantRequest(body);

      case "status-update":
        return handleStatusUpdate(body);

      case "end-of-call-report":
        return handleEndOfCall(body);

      case "function-call":
        return handleFunctionCall(body);

      case "transcript":
        // Real-time transcript updates — could store for live monitoring
        return NextResponse.json({ ok: true });

      default:
        console.log(`Unhandled Vapi webhook event: ${event}`);
        return NextResponse.json({ ok: true });
    }
  } catch (error) {
    console.error("Vapi webhook error:", error);
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}

async function handleAssistantRequest(body: any) {
  // Vapi is asking what assistant config to use for this call
  // We can dynamically return different configs based on the caller
  return NextResponse.json({ ok: true });
}

async function handleStatusUpdate(body: any) {
  const call = body.message?.call || body.call;
  if (!call) return NextResponse.json({ ok: true });

  const status = body.message?.status || body.status;
  const providerCallId = call.id;

  if (status === "in-progress") {
    // Call just started — find the agent and create a record
    const assistantId = call.assistantId;
    const agent = await prisma.aIAgent.findFirst({
      where: { providerId: assistantId },
    });

    if (agent) {
      // Check if we already have a record for this call
      const existing = await prisma.aICallRecord.findFirst({
        where: { providerCallId },
      });

      if (!existing) {
        await prisma.aICallRecord.create({
          data: {
            practiceId: agent.practiceId,
            aiAgentId: agent.id,
            providerCallId,
            callerPhone: call.customer?.number || "",
            status: "in_progress",
            startedAt: new Date(),
          },
        });
      }
    }
  }

  return NextResponse.json({ ok: true });
}

async function handleEndOfCall(body: any) {
  const call = body.message?.call || body.call;
  if (!call) return NextResponse.json({ ok: true });

  const providerCallId = call.id;
  const transcript = body.message?.transcript || body.transcript || "";
  const summary = body.message?.summary || body.summary || "";
  const duration = call.duration || 0;

  // Find the call record
  const record = await prisma.aICallRecord.findFirst({
    where: { providerCallId },
  });

  if (!record) {
    // Create a new record if we missed the start event
    const assistantId = call.assistantId;
    const agent = await prisma.aIAgent.findFirst({
      where: { providerId: assistantId },
    });
    if (!agent) return NextResponse.json({ ok: true });

    await createCallRecord(agent, call, transcript, summary, duration);
    return NextResponse.json({ ok: true });
  }

  // Analyze the transcript to determine outcome
  const analysis = analyzeTranscript(transcript, summary);

  // Try to match caller to existing patient
  let patientId: string | null = null;
  if (call.customer?.number) {
    const patient = await prisma.patient.findFirst({
      where: {
        practiceId: record.practiceId,
        phone: { contains: call.customer.number.replace(/\D/g, "").slice(-10) },
      },
    });
    if (patient) patientId = patient.id;
  }

  // Update the record
  await prisma.aICallRecord.update({
    where: { id: record.id },
    data: {
      status: "completed",
      endedAt: new Date(),
      duration,
      transcript: typeof transcript === "string" ? transcript : JSON.stringify(transcript),
      summary,
      callType: analysis.callType,
      outcome: analysis.outcome,
      sentiment: analysis.sentiment,
      appointmentBooked: analysis.appointmentBooked,
      isNewPatient: analysis.isNewPatient,
      transferred: call.forwardedPhoneNumber ? true : false,
      transferReason: call.endedReason === "forwarded" ? "patient_request" : "",
      transferredTo: call.forwardedPhoneNumber || "",
      patientId,
      callerName: analysis.callerName || record.callerName,
      dataCollected: JSON.stringify(analysis.dataCollected),
      confidenceScore: analysis.confidence,
    },
  });

  return NextResponse.json({ ok: true });
}

async function handleFunctionCall(body: any) {
  const functionName = body.message?.functionCall?.name || body.functionCall?.name;
  const params = body.message?.functionCall?.parameters || body.functionCall?.parameters;

  switch (functionName) {
    case "bookAppointment":
      // AI wants to book an appointment
      return NextResponse.json({
        result: `Appointment request noted for ${params?.patientName || "the patient"} on ${params?.date || "the requested date"}. Our team will confirm this booking.`,
      });

    case "transferCall":
      return NextResponse.json({
        result: "Transferring the call now.",
      });

    case "takeMessage":
      return NextResponse.json({
        result: `Message recorded: ${params?.message || "No message provided"}`,
      });

    default:
      return NextResponse.json({ result: "Function not recognized." });
  }
}

async function createCallRecord(
  agent: any,
  call: any,
  transcript: string,
  summary: string,
  duration: number
) {
  const analysis = analyzeTranscript(transcript, summary);

  await prisma.aICallRecord.create({
    data: {
      practiceId: agent.practiceId,
      aiAgentId: agent.id,
      providerCallId: call.id,
      callerPhone: call.customer?.number || "",
      callerName: analysis.callerName || "",
      callType: analysis.callType,
      status: "completed",
      startedAt: new Date(call.startedAt || call.createdAt),
      endedAt: new Date(),
      duration,
      outcome: analysis.outcome,
      sentiment: analysis.sentiment,
      appointmentBooked: analysis.appointmentBooked,
      isNewPatient: analysis.isNewPatient,
      transferred: call.forwardedPhoneNumber ? true : false,
      transcript: typeof transcript === "string" ? transcript : JSON.stringify(transcript),
      summary,
      dataCollected: JSON.stringify(analysis.dataCollected),
      confidenceScore: analysis.confidence,
    },
  });
}

// Simple transcript analysis to extract call metadata
function analyzeTranscript(transcript: string, summary: string) {
  const text = `${transcript} ${summary}`.toLowerCase();

  // Determine call type
  let callType = "other";
  if (text.includes("new patient") || text.includes("first time") || text.includes("never been")) {
    callType = "new_patient";
  } else if (text.includes("recall") || text.includes("cleaning") || text.includes("checkup") || text.includes("check-up")) {
    callType = "recall";
  } else if (text.includes("emergency") || text.includes("pain") || text.includes("swelling") || text.includes("broken")) {
    callType = "emergency";
  } else if (text.includes("schedule") || text.includes("appointment") || text.includes("book")) {
    callType = "inquiry";
  }

  // Determine outcome
  let outcome = "info_provided";
  let appointmentBooked = false;
  if (text.includes("appointment") && (text.includes("booked") || text.includes("scheduled") || text.includes("confirmed"))) {
    outcome = "appointment_booked";
    appointmentBooked = true;
  } else if (text.includes("transfer") || text.includes("connect you")) {
    outcome = "transferred";
  } else if (text.includes("message") || text.includes("call you back") || text.includes("follow up")) {
    outcome = "message_taken";
  } else if (text.includes("voicemail")) {
    outcome = "voicemail";
  }

  // Sentiment
  let sentiment = "neutral";
  const positiveWords = ["thank", "great", "wonderful", "appreciate", "perfect", "awesome", "excellent"];
  const negativeWords = ["frustrated", "angry", "upset", "terrible", "horrible", "worst", "complaint"];
  const posCount = positiveWords.filter(w => text.includes(w)).length;
  const negCount = negativeWords.filter(w => text.includes(w)).length;
  if (posCount > negCount) sentiment = "positive";
  else if (negCount > posCount) sentiment = "negative";

  // Is new patient?
  const isNewPatient = text.includes("new patient") || text.includes("first visit") || text.includes("first time");

  // Try to extract caller name (simple heuristic)
  let callerName = "";
  const nameMatch = text.match(/(?:my name is|this is|i'm|i am)\s+([a-z]+(?:\s+[a-z]+)?)/i);
  if (nameMatch) callerName = nameMatch[1];

  // Confidence (rough estimate based on conversation length and resolution)
  let confidence = 0.7;
  if (appointmentBooked) confidence = 0.9;
  if (outcome === "transferred") confidence = 0.5;
  if (text.length < 100) confidence = 0.4;

  return {
    callType,
    outcome,
    sentiment,
    appointmentBooked,
    isNewPatient,
    callerName,
    confidence,
    dataCollected: {},
  };
}

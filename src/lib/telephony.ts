// Telephony Abstraction Layer
// Provider-agnostic interface for AI phone answering.
// Default implementation: Vapi. Swap providers by implementing the TelephonyProvider interface.

export interface TelephonyProvider {
  name: string;
  createAgent(config: AgentConfig): Promise<{ agentId: string; phoneNumber?: string }>;
  updateAgent(agentId: string, config: Partial<AgentConfig>): Promise<void>;
  deleteAgent(agentId: string): Promise<void>;
  getCallStatus(callId: string): Promise<CallStatus>;
  listCalls(agentId: string, options?: { limit?: number; since?: Date }): Promise<CallStatus[]>;
}

export interface AgentConfig {
  name: string;
  greeting: string;
  personality: string;
  voiceId: string;
  language: string;
  // Call handling
  systemPrompt: string;
  transferNumbers: TransferTarget[];
  afterHoursEnabled: boolean;
  afterHoursMessage: string;
  // Escalation
  escalateEmergency: boolean;
  escalateOnRequest: boolean;
  escalateComplaint: boolean;
  maxAttempts: number;
  // Webhooks
  webhookUrl: string;
}

export interface TransferTarget {
  name: string;
  phone: string;
  role: string; // "front_desk" | "manager" | "doctor"
}

export interface CallStatus {
  callId: string;
  agentId: string;
  status: "ringing" | "in_progress" | "completed" | "transferred" | "failed";
  callerPhone: string;
  duration: number;
  startedAt: Date;
  endedAt?: Date;
  transcript?: string;
  summary?: string;
  outcome?: string;
}

// Build the system prompt that makes the AI follow CallPath scripts
export function buildDentalSystemPrompt(practice: {
  name: string;
  phone: string;
  address: string;
  hours: string;
  insuranceList: string;
  faqs: string;
}, procedures: { name: string; duration: number; productionValue: number }[]): string {
  const procedureList = procedures
    .filter(p => p.productionValue > 0)
    .map(p => `- ${p.name} (~${p.duration} min)`)
    .join("\n");

  return `You are a friendly, professional AI receptionist for ${practice.name}, a dental office.

## Your Role
You answer incoming calls, help callers with scheduling, answer common questions, and collect information from new patients. You speak naturally and warmly — like an experienced dental receptionist who genuinely cares about patients.

## Practice Information
- Name: ${practice.name}
- Phone: ${practice.phone || "Not set"}
- Address: ${practice.address || "Not set"}
- Hours: ${practice.hours || "Monday-Friday 7:30 AM to 5:00 PM"}
- Accepted Insurance: ${practice.insuranceList || "Most major insurance plans accepted. Please ask about your specific plan."}

## Available Procedures
${procedureList || "Please ask the office for specific procedure information."}

## FAQs
${practice.faqs || "No FAQs configured yet."}

## Call Flow Rules

### 1. Greeting
Always start warm and professional: "Thank you for calling ${practice.name}! This is your AI assistant. How can I help you today?"

### 2. Identify Call Type
Determine what the caller needs:
- **New Patient**: Wants to schedule their first visit
- **Existing Patient Scheduling**: Needs to book, reschedule, or cancel
- **Recall Reminder Response**: Returning a recall reminder call
- **Emergency**: In pain, swelling, trauma, bleeding
- **Insurance Question**: Asking about coverage
- **General Inquiry**: Directions, hours, services offered

### 3. For New Patients — COLLECT:
- Full name (first and last)
- Phone number (confirm the one they're calling from)
- Email address
- Date of birth
- Insurance carrier and member ID (if insured)
- Reason for visit / chief concern
- Preferred appointment time (morning/afternoon)
- How they heard about us (referral source)

### 4. For Scheduling
- Ask what procedure or type of visit they need
- Offer available time slots (morning or afternoon)
- Confirm: patient name, date, time, procedure
- Let them know they'll receive a confirmation call

### 5. For Emergencies — ALWAYS ESCALATE
Say: "I understand you're experiencing an emergency. Let me connect you with our team right away."
Then transfer immediately. Do NOT try to handle emergencies yourself.

### 6. For Cancellations
- Ask the reason (helps the practice)
- Try to reschedule: "I'd hate for you to lose your spot. Would another day this week work?"
- If they insist on canceling, confirm and let them know we'll follow up

## Behavioral Rules
- NEVER diagnose or give medical advice
- NEVER quote specific prices — say "I'd be happy to have our team provide a detailed estimate"
- If asked something you don't know, say "That's a great question — let me have someone from our team get back to you on that"
- If the caller asks to speak with a person, say "Of course! Let me transfer you now" and escalate
- If the caller seems frustrated or upset after 2 attempts to help, offer to transfer
- Be concise but not rushed — dental patients are often anxious
- Always confirm information back to the caller
- End calls warmly: "Thank you for calling ${practice.name}! We look forward to seeing you."

## Data to Always Capture
No matter the call type, try to get:
1. Caller's name
2. Phone number
3. Reason for calling
4. Outcome (booked, message taken, transferred, info provided)`;
}

// ===== VAPI PROVIDER =====

export class VapiProvider implements TelephonyProvider {
  name = "vapi";
  private apiKey: string;
  private baseUrl = "https://api.vapi.ai";

  constructor(apiKey: string) {
    this.apiKey = apiKey;
  }

  private async request(path: string, options: RequestInit = {}) {
    const res = await fetch(`${this.baseUrl}${path}`, {
      ...options,
      headers: {
        "Authorization": `Bearer ${this.apiKey}`,
        "Content-Type": "application/json",
        ...options.headers,
      },
    });
    if (!res.ok) {
      const err = await res.text();
      throw new Error(`Vapi API error ${res.status}: ${err}`);
    }
    return res.json();
  }

  async createAgent(config: AgentConfig) {
    const assistant = await this.request("/assistant", {
      method: "POST",
      body: JSON.stringify({
        name: config.name,
        model: {
          provider: "anthropic",
          model: "claude-sonnet-4-20250514",
          systemMessage: config.systemPrompt,
        },
        voice: {
          provider: "11labs",
          voiceId: config.voiceId || "21m00Tcm4TlvDq8ikWAM", // Rachel - warm female
        },
        firstMessage: config.greeting,
        transcriber: {
          provider: "deepgram",
          model: "nova-2",
          language: config.language,
        },
        serverUrl: config.webhookUrl,
        endCallFunctionEnabled: true,
        forwardingPhoneNumber: config.transferNumbers[0]?.phone || undefined,
      }),
    });

    return {
      agentId: assistant.id,
      phoneNumber: assistant.phoneNumber,
    };
  }

  async updateAgent(agentId: string, config: Partial<AgentConfig>) {
    const update: any = {};
    if (config.greeting) update.firstMessage = config.greeting;
    if (config.systemPrompt) {
      update.model = { systemMessage: config.systemPrompt };
    }
    if (config.voiceId) {
      update.voice = { provider: "11labs", voiceId: config.voiceId };
    }

    await this.request(`/assistant/${agentId}`, {
      method: "PATCH",
      body: JSON.stringify(update),
    });
  }

  async deleteAgent(agentId: string) {
    await this.request(`/assistant/${agentId}`, { method: "DELETE" });
  }

  async getCallStatus(callId: string): Promise<CallStatus> {
    const call = await this.request(`/call/${callId}`);
    return this.mapCall(call);
  }

  async listCalls(agentId: string, options?: { limit?: number; since?: Date }): Promise<CallStatus[]> {
    const params = new URLSearchParams({ assistantId: agentId });
    if (options?.limit) params.set("limit", String(options.limit));
    const calls = await this.request(`/call?${params}`);
    return (calls || []).map((c: any) => this.mapCall(c));
  }

  private mapCall(call: any): CallStatus {
    return {
      callId: call.id,
      agentId: call.assistantId,
      status: call.status === "ended" ? "completed" : call.status,
      callerPhone: call.customer?.number || "",
      duration: call.duration || 0,
      startedAt: new Date(call.startedAt || call.createdAt),
      endedAt: call.endedAt ? new Date(call.endedAt) : undefined,
      transcript: call.transcript,
      summary: call.summary,
    };
  }
}

// Factory
export function getTelephonyProvider(provider: string, apiKey: string): TelephonyProvider {
  switch (provider) {
    case "vapi":
      return new VapiProvider(apiKey);
    default:
      throw new Error(`Unsupported telephony provider: ${provider}`);
  }
}

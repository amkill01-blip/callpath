import { CallTypeConfig } from "@/types";

export const CALL_TYPES: CallTypeConfig[] = [
  {
    id: "new_patient",
    name: "New Patient",
    icon: "⭐",
    color: "text-white",
    bgColor: "bg-emerald-600",
    borderColor: "border-emerald-600",
    priority: "HIGH",
    description: "Book first exam/cleaning — highest revenue priority",
    steps: [
      {
        stepNumber: 1,
        title: "Identify & Welcome",
        scriptText:
          "\"We'd love to welcome you to [Practice Name]! Have you been in to see us before, or will this be your first visit?\"",
        promptText: "Warm greeting. Confirm this is a new patient.",
        fields: [],
      },
      {
        stepNumber: 2,
        title: "Understand the Need",
        scriptText:
          "\"Wonderful! What brings you in — are you looking for a routine cleaning and exam, or is there something specific going on that we can help with?\"",
        promptText:
          "Identify: routine vs. specific concern. If pain/emergency, switch to Emergency flow.",
        fields: [
          {
            name: "chiefConcern",
            label: "Chief Concern",
            type: "textarea",
            required: false,
            placeholder: "Reason for visit in their own words",
            notes: "Note verbatim",
          },
        ],
      },
      {
        stepNumber: 3,
        title: "Collect Patient Information",
        scriptText:
          "\"Perfect! I'd love to get a few details from you so we can set everything up before your visit. May I start with your full name?\"",
        promptText: "Collect key details. Confirm spelling of name. Read back phone number.",
        fields: [
          {
            name: "firstName",
            label: "First Name",
            type: "text",
            required: true,
            placeholder: "First name",
          },
          {
            name: "lastName",
            label: "Last Name",
            type: "text",
            required: true,
            placeholder: "Last name",
          },
          {
            name: "dob",
            label: "Date of Birth",
            type: "date",
            required: true,
          },
          {
            name: "phone",
            label: "Phone Number",
            type: "tel",
            required: true,
            placeholder: "(555) 555-5555",
            notes: "Read back to confirm",
          },
          {
            name: "email",
            label: "Email Address",
            type: "email",
            required: false,
            placeholder: "For confirmations and reminders",
          },
          {
            name: "address",
            label: "Address",
            type: "text",
            required: false,
            placeholder: "Can complete at first visit",
          },
          {
            name: "referralSource",
            label: "How Did You Hear About Us?",
            type: "text",
            required: false,
            placeholder: "Referral, Google, etc.",
          },
          {
            name: "insuranceCarrier",
            label: "Insurance Provider",
            type: "text",
            required: true,
            placeholder: "Carrier name",
            notes: "\"Do you have dental insurance with us today?\"",
          },
          {
            name: "insuranceId",
            label: "Insurance ID / Group",
            type: "text",
            required: false,
            placeholder: "If card available; otherwise collect at visit",
          },
          {
            name: "subscriberName",
            label: "Subscriber Name",
            type: "text",
            required: false,
            placeholder: "If different from patient",
          },
        ],
      },
      {
        stepNumber: 4,
        title: "Schedule the Appointment",
        scriptText:
          "\"Great, we have you all set! Let me check what's available for you. Do mornings or afternoons work better?\"\n\nOffer 2 specific options:\n\"I have [Day] at [Time] or [Day] at [Time] — which of those works better for you?\"",
        promptText:
          "Never ask open-ended 'when are you free?' Always offer 2 specific options.",
        fields: [
          {
            name: "appointmentDatetime",
            label: "Appointment Date & Time",
            type: "text",
            required: true,
            placeholder: "e.g., Tuesday 3/15 at 2:00 PM",
          },
          {
            name: "appointmentType",
            label: "Appointment Type",
            type: "select",
            required: true,
            options: [
              "New Patient Comprehensive Exam + Cleaning",
              "New Patient Exam Only",
              "Consultation",
            ],
          },
          {
            name: "provider",
            label: "Provider",
            type: "text",
            required: false,
            placeholder: "Doctor/Hygienist name",
          },
        ],
      },
      {
        stepNumber: 5,
        title: "Confirm & Close",
        scriptText:
          "\"Perfect! You're all set for [Day, Date] at [Time] with [Doctor/Hygienist]. We'll send you a confirmation to [email/phone]. Is there anything else I can help you with before we wrap up?\"\n\n\"We're looking forward to meeting you, [Patient Name]! Have a great [day/evening].\"",
        promptText: "Confirm all details. End with warmth and the patient's name.",
        fields: [],
      },
    ],
  },
  {
    id: "recall_hygiene",
    name: "Recall / Hygiene",
    icon: "📅",
    color: "text-white",
    bgColor: "bg-blue-600",
    borderColor: "border-blue-600",
    priority: "HIGH",
    description: "Existing patient due for 6-month cleaning",
    steps: [
      {
        stepNumber: 1,
        title: "Confirm Identity",
        scriptText:
          "\"Of course! Let me pull up your account. May I have your name and date of birth?\"",
        promptText:
          "Pull up record. Confirm last visit date and services due.",
        fields: [
          {
            name: "firstName",
            label: "First Name",
            type: "text",
            required: true,
            placeholder: "First name",
          },
          {
            name: "lastName",
            label: "Last Name",
            type: "text",
            required: true,
            placeholder: "Last name",
          },
          {
            name: "dob",
            label: "Date of Birth",
            type: "date",
            required: true,
          },
        ],
      },
      {
        stepNumber: 2,
        title: "Verify Contact & Insurance",
        scriptText:
          "\"We still have [phone number] as your best number — is that still correct? And is your insurance still [carrier name]?\"",
        promptText: "Verify current contact info and insurance status.",
        fields: [
          {
            name: "phone",
            label: "Phone Number",
            type: "tel",
            required: true,
            placeholder: "Verify current number",
          },
          {
            name: "insuranceCarrier",
            label: "Insurance (Confirm)",
            type: "text",
            required: true,
            placeholder: "Same carrier / still active?",
          },
          {
            name: "insuranceChanges",
            label: "Insurance Changes",
            type: "text",
            required: false,
            placeholder: "New carrier info if changed",
          },
          {
            name: "perioStatus",
            label: "Perio Status",
            type: "select",
            required: false,
            options: ["Standard Prophy", "Perio Maintenance (3-month)"],
          },
        ],
      },
      {
        stepNumber: 3,
        title: "Schedule",
        scriptText:
          "\"You're due for your [cleaning / perio maintenance] — great that you're calling! I have [two options]. Which works for you?\"\n\n\"Wonderful, you're all confirmed for [Day, Date] at [Time] with [Hygienist Name]. We'll see you then, [Patient Name]!\"",
        promptText: "Offer 2 time options. Confirm with date, time, and hygienist name.",
        fields: [
          {
            name: "appointmentDatetime",
            label: "Appointment Date & Time",
            type: "text",
            required: true,
            placeholder: "e.g., Thursday 3/20 at 10:00 AM",
          },
          {
            name: "provider",
            label: "Hygienist",
            type: "text",
            required: false,
            placeholder: "Hygienist name",
          },
        ],
      },
    ],
  },
  {
    id: "emergency",
    name: "Emergency / Pain",
    icon: "🚨",
    color: "text-white",
    bgColor: "bg-red-600",
    borderColor: "border-red-600",
    priority: "CRITICAL",
    description: "Same-day or urgent triage; empathy-first",
    steps: [
      {
        stepNumber: 1,
        title: "Empathy First",
        scriptText:
          "\"Oh, I'm so sorry to hear you're in pain — let's take good care of you. Can you tell me a little about what's going on?\"",
        promptText:
          "Lead with empathy. NEVER minimize pain. Listen fully. Note description of pain.",
        fields: [
          {
            name: "firstName",
            label: "Patient Name",
            type: "text",
            required: true,
            placeholder: "First name",
          },
          {
            name: "lastName",
            label: "Last Name",
            type: "text",
            required: true,
            placeholder: "Last name",
          },
          {
            name: "phone",
            label: "Phone",
            type: "tel",
            required: true,
            placeholder: "Callback number",
          },
        ],
      },
      {
        stepNumber: 2,
        title: "Triage Questions",
        scriptText:
          "Ask in a conversational, caring tone (not a checklist):\n\n- Where is the pain?\n- What does it feel like? (throbbing, sharp, constant?)\n- When did it start?\n- How bad on a scale of 1-10?\n- Any swelling or fever?\n- Did something happen? (fall, crack?)\n- Taking any pain relievers?",
        promptText:
          "RED FLAG: If swelling of face/neck, difficulty swallowing/breathing, high fever, or inability to open mouth — advise ER immediately. Do NOT schedule.",
        fields: [
          {
            name: "painLocation",
            label: "Pain Location",
            type: "text",
            required: true,
            placeholder: "Which tooth/area? Upper, lower, front, back?",
          },
          {
            name: "painType",
            label: "Pain Type",
            type: "select",
            required: true,
            options: ["Throbbing", "Sharp", "Constant", "Hot/Cold Triggered", "Other"],
          },
          {
            name: "painOnset",
            label: "Onset",
            type: "text",
            required: true,
            placeholder: "When did it start? Sudden or gradual?",
          },
          {
            name: "painScore",
            label: "Severity (1-10)",
            type: "number",
            required: true,
            placeholder: "Patient self-report",
          },
          {
            name: "swellingFever",
            label: "Swelling / Fever?",
            type: "select",
            required: false,
            options: ["None", "Mild Swelling", "Significant Swelling", "Fever Present"],
          },
          {
            name: "trauma",
            label: "Trauma / Broken Tooth?",
            type: "text",
            required: false,
            placeholder: "Fall, crack, pop?",
          },
          {
            name: "medications",
            label: "Current Medications / Pain Relievers",
            type: "text",
            required: false,
            placeholder: "What have they taken?",
          },
        ],
      },
      {
        stepNumber: 3,
        title: "Schedule Urgently",
        scriptText:
          "\"I'm going to get you in as soon as possible. Let me check right now what we have open today — hold with me just one moment.\"\n\n\"I can get you in at [Time] today — does that work for you? In the meantime, you can take [OTC pain reliever] if that helps. Please don't put anything hot on it.\"",
        promptText:
          "Check for same-day openings. Always offer today first, then tomorrow AM.",
        fields: [
          {
            name: "appointmentDatetime",
            label: "Appointment Date & Time",
            type: "text",
            required: true,
            placeholder: "Same-day preferred",
          },
        ],
      },
      {
        stepNumber: 4,
        title: "Prep Clinical Team",
        scriptText: "Before ending the call, flag the appointment with the clinical details collected.",
        promptText:
          "Ensure chief complaint, pain score, swelling/fever/trauma, and new vs. existing patient status are noted.",
        fields: [
          {
            name: "chiefConcern",
            label: "Chief Complaint Summary",
            type: "textarea",
            required: true,
            placeholder: "Summarize pain description and triage findings",
          },
        ],
      },
    ],
  },
  {
    id: "treatment_followup",
    name: "Treatment Follow-up",
    icon: "💎",
    color: "text-white",
    bgColor: "bg-purple-600",
    borderColor: "border-purple-600",
    priority: "HIGH",
    description: "Patient has existing treatment plan to schedule",
    steps: [
      {
        stepNumber: 1,
        title: "Identify the Treatment",
        scriptText:
          "\"Absolutely! Let me pull up your treatment plan. You're scheduled for [procedure] — is that what you're calling to get on the calendar?\"",
        promptText: "Confirm procedure from treatment plan. Verify correct tooth/quadrant.",
        fields: [
          {
            name: "firstName",
            label: "First Name",
            type: "text",
            required: true,
            placeholder: "First name",
          },
          {
            name: "lastName",
            label: "Last Name",
            type: "text",
            required: true,
            placeholder: "Last name",
          },
          {
            name: "dob",
            label: "Date of Birth",
            type: "date",
            required: true,
          },
          {
            name: "procedure",
            label: "Procedure(s)",
            type: "text",
            required: true,
            placeholder: "From treatment plan",
          },
          {
            name: "estimatedCost",
            label: "Estimated Patient Cost",
            type: "text",
            required: false,
            placeholder: "Share if known",
          },
          {
            name: "preauthStatus",
            label: "Pre-auth Status",
            type: "select",
            required: false,
            options: ["Obtained", "Pending", "Not Required", "Unknown"],
          },
        ],
      },
      {
        stepNumber: 2,
        title: "Address Cost Concerns",
        scriptText:
          "If the patient hesitates on cost:\n\n\"I completely understand — let me see what your insurance covers so we can give you a clearer picture. Would you like me to look into that and call you back, or I can also go over our flexible payment options if that would help?\"",
        promptText:
          "Do NOT push. Offer to verify benefits, mention payment plans, invite them in for conversation. Never quote specific out-of-pocket without insurance verification.",
        fields: [
          {
            name: "costConcern",
            label: "Cost Concern Notes",
            type: "textarea",
            required: false,
            placeholder: "Any hesitations or questions about cost",
          },
        ],
      },
      {
        stepNumber: 3,
        title: "Schedule",
        scriptText:
          "\"Let me find the best time for your [procedure]. Some procedures need longer blocks, so let me check what's available.\"\n\nOffer 2 specific options.",
        promptText: "Some procedures require long blocks or specific provider. Check scheduling needs.",
        fields: [
          {
            name: "appointmentDatetime",
            label: "Appointment Date & Time",
            type: "text",
            required: true,
            placeholder: "Date and time",
          },
          {
            name: "provider",
            label: "Provider",
            type: "text",
            required: false,
            placeholder: "Treating doctor",
          },
        ],
      },
    ],
  },
  {
    id: "cancel_reschedule",
    name: "Cancel / Reschedule",
    icon: "📆",
    color: "text-white",
    bgColor: "bg-amber-600",
    borderColor: "border-amber-600",
    priority: "MEDIUM",
    description: "Save the appointment; rebook rather than cancel",
    steps: [
      {
        stepNumber: 1,
        title: "Acknowledge, Then Save",
        scriptText:
          "\"Of course, life happens! I do want to make sure we get you rescheduled — is there a day that works better for you, or shall I look at what we have open this week?\"",
        promptText:
          "NEVER just say 'OK, I will cancel you.' Always pivot to rescheduling on the same call.",
        fields: [
          {
            name: "firstName",
            label: "First Name",
            type: "text",
            required: true,
            placeholder: "First name",
          },
          {
            name: "lastName",
            label: "Last Name",
            type: "text",
            required: true,
            placeholder: "Last name",
          },
          {
            name: "cancelledAppointment",
            label: "Cancelled Appointment Date/Time",
            type: "text",
            required: true,
            placeholder: "Original appointment being cancelled",
          },
        ],
      },
      {
        stepNumber: 2,
        title: "Understand the Reason",
        scriptText:
          "\"Is everything OK? I just want to make sure there's nothing we can help with — sometimes patients have questions or concerns we can address.\"",
        promptText: "Log reason for cancellation for manager review.",
        fields: [
          {
            name: "cancelReason",
            label: "Reason for Cancel",
            type: "select",
            required: false,
            options: [
              "Scheduling Conflict",
              "Cost Concern",
              "Anxiety/Fear",
              "Illness",
              "Transportation",
              "No Longer Needs Treatment",
              "Other",
            ],
          },
          {
            name: "cancelNotes",
            label: "Additional Notes",
            type: "textarea",
            required: false,
            placeholder: "Any details about the cancellation",
          },
        ],
      },
      {
        stepNumber: 3,
        title: "Rebook",
        scriptText:
          "\"I have [Day] at [Time] — would that work? We want to make sure we keep your dental health on track!\"",
        promptText:
          "If patient cannot commit: place on cancellation list, set 48-hour follow-up task.",
        fields: [
          {
            name: "rebooked",
            label: "Rebooked?",
            type: "select",
            required: true,
            options: ["Yes", "No - Call-back Needed", "No - Patient Declined"],
          },
          {
            name: "appointmentDatetime",
            label: "New Appointment Date & Time",
            type: "text",
            required: false,
            placeholder: "If rebooked on this call",
          },
          {
            name: "followUpFlag",
            label: "Follow-up Needed?",
            type: "select",
            required: false,
            options: ["No", "48-hour follow-up", "1-week follow-up"],
          },
        ],
      },
    ],
  },
  {
    id: "insurance_billing",
    name: "Insurance / Billing",
    icon: "💳",
    color: "text-white",
    bgColor: "bg-teal",
    borderColor: "border-teal",
    priority: "MEDIUM",
    description: "Answer or route to billing; capture concern",
    steps: [
      {
        stepNumber: 1,
        title: "Identify & Assess",
        scriptText:
          "\"I'd be happy to help with that. May I have your name and date of birth so I can pull up your account?\"",
        promptText: "Get account info. Assess complexity of question.",
        fields: [
          {
            name: "firstName",
            label: "First Name",
            type: "text",
            required: true,
            placeholder: "First name",
          },
          {
            name: "lastName",
            label: "Last Name",
            type: "text",
            required: true,
            placeholder: "Last name",
          },
          {
            name: "dob",
            label: "Date of Birth",
            type: "date",
            required: true,
          },
          {
            name: "questionNature",
            label: "Nature of Question",
            type: "select",
            required: true,
            options: [
              "Billing Dispute",
              "EOB Question",
              "Coverage Check",
              "Prior Authorization",
              "Payment Plan",
              "Other",
            ],
          },
        ],
      },
      {
        stepNumber: 2,
        title: "Answer or Route",
        scriptText:
          "If complex or requires verification:\n\n\"That's a great question — let me look into that for you and call you back within [timeframe]. What's the best number to reach you?\"",
        promptText:
          "Never quote specific dollar amounts without verifying with insurance first. Route clinical billing disputes to office manager.",
        fields: [
          {
            name: "phone",
            label: "Callback Number",
            type: "tel",
            required: false,
            placeholder: "If routing to billing team",
          },
          {
            name: "urgency",
            label: "Urgency",
            type: "select",
            required: false,
            options: ["Not Urgent", "Time-Sensitive (pre-auth deadline)", "Urgent"],
          },
          {
            name: "notes",
            label: "Question Details",
            type: "textarea",
            required: false,
            placeholder: "Details of the billing/insurance question",
          },
        ],
      },
    ],
  },
  {
    id: "prescription_clinical",
    name: "Prescription / Clinical",
    icon: "🩺",
    color: "text-white",
    bgColor: "bg-indigo-600",
    borderColor: "border-indigo-600",
    priority: "LOW",
    description: "Route to clinical team; do not give clinical advice",
    steps: [
      {
        stepNumber: 1,
        title: "Take Message",
        scriptText:
          "\"That's a great question for the doctor or our clinical team. Let me take down your information and have someone from our clinical team call you back shortly. Is this urgent?\"",
        promptText:
          "Staff must NOT provide clinical advice. Route ALL clinical questions to dentist or clinical coordinator.",
        fields: [
          {
            name: "firstName",
            label: "First Name",
            type: "text",
            required: true,
            placeholder: "First name",
          },
          {
            name: "lastName",
            label: "Last Name",
            type: "text",
            required: true,
            placeholder: "Last name",
          },
          {
            name: "dob",
            label: "Date of Birth",
            type: "date",
            required: true,
          },
          {
            name: "medicationName",
            label: "Medication Name",
            type: "text",
            required: false,
            placeholder: "Exact name if asking about prescription",
          },
          {
            name: "question",
            label: "Question / Concern",
            type: "textarea",
            required: true,
            placeholder: "Verbatim description — do not interpret",
          },
          {
            name: "urgency",
            label: "Urgency",
            type: "select",
            required: true,
            options: ["Routine", "Needs answer today", "Urgent"],
          },
          {
            name: "phone",
            label: "Callback Number",
            type: "tel",
            required: true,
            placeholder: "Best number for clinical team",
          },
          {
            name: "treatingProvider",
            label: "Treating Provider",
            type: "text",
            required: false,
            placeholder: "Which dentist/hygienist if relevant",
          },
        ],
      },
    ],
  },
  {
    id: "general_inquiry",
    name: "General Inquiry",
    icon: "ℹ️",
    color: "text-white",
    bgColor: "bg-gray-600",
    borderColor: "border-gray-600",
    priority: "LOW",
    description: "Hours, location, services — quick answer + invite",
    steps: [
      {
        stepNumber: 1,
        title: "Answer & Invite",
        scriptText:
          "\"Great question! [Answer the question.]\n\nIs there anything else I can help you with? We'd love to get you scheduled if you're looking for a new dental home!\"",
        promptText:
          "Common inquiries: hours, location, services, new patient process, parking, payment options. Always close with an invitation to schedule.",
        fields: [
          {
            name: "firstName",
            label: "Caller Name",
            type: "text",
            required: false,
            placeholder: "If provided",
          },
          {
            name: "phone",
            label: "Phone",
            type: "tel",
            required: false,
            placeholder: "If provided",
          },
          {
            name: "inquiryTopic",
            label: "Inquiry Topic",
            type: "select",
            required: true,
            options: [
              "Hours / Location",
              "Services Offered",
              "New Patient Process",
              "Parking / Directions",
              "Payment Options",
              "Insurance Accepted",
              "Other",
            ],
          },
          {
            name: "notes",
            label: "Notes",
            type: "textarea",
            required: false,
            placeholder: "Details of the inquiry",
          },
        ],
      },
    ],
  },
  {
    id: "missed_callback",
    name: "Missed Call / Call-back",
    icon: "🔄",
    color: "text-white",
    bgColor: "bg-orange-600",
    borderColor: "border-orange-600",
    priority: "HIGH",
    description: "Outbound follow-up script for missed inbound calls",
    steps: [
      {
        stepNumber: 1,
        title: "Outbound Call",
        scriptText:
          "\"Hi, this is [Your Name] calling from [Practice Name]. I see we missed a call from this number earlier today — I wanted to make sure we could help you! Is this a good time to chat?\"",
        promptText:
          "Call back missed calls within 60 minutes. Conversion rate drops significantly after 1 hour.",
        fields: [
          {
            name: "firstName",
            label: "Caller Name",
            type: "text",
            required: false,
            placeholder: "If known",
          },
          {
            name: "phone",
            label: "Phone Number",
            type: "tel",
            required: true,
            placeholder: "Number being called back",
          },
          {
            name: "reached",
            label: "Reached?",
            type: "select",
            required: true,
            options: ["Yes - Answered", "No - Left Voicemail", "No - No Answer"],
          },
        ],
      },
      {
        stepNumber: 2,
        title: "If Voicemail",
        scriptText:
          "\"Hi, this message is for [Name if known] — this is [Your Name] from [Practice Name]. We saw a missed call from you earlier and wanted to make sure we could help. Please give us a call back at [number] — we'd love to hear from you. Have a great day!\"",
        promptText: "Leave a warm, brief voicemail. Include practice name and callback number.",
        fields: [
          {
            name: "voicemailLeft",
            label: "Voicemail Left?",
            type: "select",
            required: false,
            options: ["Yes", "No"],
          },
          {
            name: "callbackNeeded",
            label: "Follow-up Needed?",
            type: "select",
            required: false,
            options: ["No - Resolved", "Yes - Try again later", "Yes - Patient will call back"],
          },
          {
            name: "notes",
            label: "Notes",
            type: "textarea",
            required: false,
            placeholder: "Outcome of callback attempt",
          },
        ],
      },
    ],
  },
];

export function getCallType(id: string): CallTypeConfig | undefined {
  return CALL_TYPES.find((ct) => ct.id === id);
}

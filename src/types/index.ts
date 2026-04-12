export interface ScriptStep {
  stepNumber: number;
  title: string;
  scriptText: string;
  promptText: string;
  fields: FormField[];
}

export interface FormField {
  name: string;
  label: string;
  type: "text" | "tel" | "email" | "date" | "select" | "textarea" | "number";
  required: boolean;
  placeholder?: string;
  options?: string[];
  notes?: string;
}

export interface CallTypeConfig {
  id: string;
  name: string;
  icon: string;
  color: string;
  bgColor: string;
  borderColor: string;
  priority: string;
  description: string;
  steps: ScriptStep[];
}

export interface CallOutcome {
  value: string;
  label: string;
}

export const CALL_OUTCOMES: CallOutcome[] = [
  { value: "appointment_booked", label: "Appointment Booked" },
  { value: "rescheduled", label: "Rescheduled" },
  { value: "cancelled_no_rebook", label: "Cancelled (No Rebook)" },
  { value: "routed_clinical", label: "Routed to Clinical" },
  { value: "routed_billing", label: "Routed to Billing" },
  { value: "callback_needed", label: "Call-back Needed" },
  { value: "information_only", label: "Information Only" },
  { value: "no_action", label: "No Action / Hangup" },
];

export const SENTIMENT_OPTIONS = [
  { value: "happy", label: "Happy", icon: "😊" },
  { value: "neutral", label: "Neutral", icon: "😐" },
  { value: "frustrated", label: "Frustrated", icon: "😤" },
  { value: "concerned", label: "Concerned", icon: "😟" },
];

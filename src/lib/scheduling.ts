// Wave & Anchor Scheduling Intelligence Engine
// Maximizes daily production by strategically placing anchor (high-production)
// procedures in prime slots and filling gaps with wave (shorter) appointments.

export interface TimeSlot {
  startTime: string; // HH:mm
  endTime: string;   // HH:mm
  operatoryId: string;
  operatoryName: string;
  category: "anchor" | "wave" | "emergency";
  score: number; // production optimization score (higher = better choice)
  reason: string; // why this slot is recommended
}

export interface ScheduleSlot {
  id?: string;
  operatoryId: string;
  operatoryName: string;
  startTime: string;
  endTime: string;
  duration: number;
  category: string;
  status: string;
  patientName: string;
  procedureName: string;
  productionValue: number;
  appointmentId?: string;
}

export interface DaySchedule {
  date: string;
  operatories: {
    id: string;
    name: string;
    type: string;
    slots: ScheduleSlot[];
  }[];
  totalProduction: number;
  targetProduction: number;
  utilization: number;
}

interface ScheduleConfig {
  startTime: string;
  endTime: string;
  slotDuration: number;
  anchorMorningStart: string;
  anchorMorningEnd: string;
  anchorAfternoonStart: string;
  anchorAfternoonEnd: string;
  emergencySlotTime: string;
  maxPerHalfDay: number;
  dailyProductionTarget: number;
}

interface ExistingAppointment {
  id: string;
  operatoryId: string;
  startTime: string;
  endTime: string;
  duration: number;
  category: string;
  productionValue: number;
  status: string;
}

// Convert HH:mm to minutes since midnight
export function timeToMinutes(time: string): number {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
}

// Convert minutes since midnight to HH:mm
export function minutesToTime(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${h.toString().padStart(2, "0")}:${m.toString().padStart(2, "0")}`;
}

// Check if two time ranges overlap
function timesOverlap(
  start1: string, end1: string,
  start2: string, end2: string
): boolean {
  const s1 = timeToMinutes(start1), e1 = timeToMinutes(end1);
  const s2 = timeToMinutes(start2), e2 = timeToMinutes(end2);
  return s1 < e2 && s2 < e1;
}

// Check if a time falls within anchor window
function isInAnchorWindow(time: string, config: ScheduleConfig): boolean {
  const t = timeToMinutes(time);
  const morningStart = timeToMinutes(config.anchorMorningStart);
  const morningEnd = timeToMinutes(config.anchorMorningEnd);
  const afternoonStart = timeToMinutes(config.anchorAfternoonStart);
  const afternoonEnd = timeToMinutes(config.anchorAfternoonEnd);
  return (t >= morningStart && t < morningEnd) || (t >= afternoonStart && t < afternoonEnd);
}

// Count appointments in a half-day for an operatory
function countInHalfDay(
  appointments: ExistingAppointment[],
  operatoryId: string,
  isAfternoon: boolean
): number {
  const noon = timeToMinutes("12:00");
  return appointments.filter(a => {
    if (a.operatoryId !== operatoryId) return false;
    if (a.status === "cancelled" || a.status === "no_show") return false;
    const t = timeToMinutes(a.startTime);
    return isAfternoon ? t >= noon : t < noon;
  }).length;
}

// Find available gaps in a day for a given operatory
function findGaps(
  appointments: ExistingAppointment[],
  operatoryId: string,
  config: ScheduleConfig,
  requiredDuration: number
): { startTime: string; endTime: string }[] {
  const dayStart = timeToMinutes(config.startTime);
  const dayEnd = timeToMinutes(config.endTime);

  // Get sorted appointments for this operatory
  const opAppts = appointments
    .filter(a => a.operatoryId === operatoryId && a.status !== "cancelled" && a.status !== "no_show")
    .sort((a, b) => timeToMinutes(a.startTime) - timeToMinutes(b.startTime));

  const gaps: { startTime: string; endTime: string }[] = [];
  let cursor = dayStart;

  for (const appt of opAppts) {
    const apptStart = timeToMinutes(appt.startTime);
    const apptEnd = timeToMinutes(appt.endTime);

    if (apptStart - cursor >= requiredDuration) {
      gaps.push({
        startTime: minutesToTime(cursor),
        endTime: minutesToTime(apptStart),
      });
    }
    cursor = Math.max(cursor, apptEnd);
  }

  // Gap after last appointment
  if (dayEnd - cursor >= requiredDuration) {
    gaps.push({
      startTime: minutesToTime(cursor),
      endTime: minutesToTime(dayEnd),
    });
  }

  return gaps;
}

/**
 * The core recommendation engine.
 * Given a procedure to book, returns the top 4 time slots ranked by
 * production optimization score.
 *
 * Scoring factors:
 * - Anchor in anchor window: +50 points
 * - Wave filling a gap between anchors: +40 points
 * - Minimizes dead time (tight fit): +30 points
 * - Higher production operatory utilization: +20 points
 * - Morning preference for new patients: +10 points
 * - Respects 4+1 overbooking limit: required (excluded if over)
 */
export function recommendSlots(
  procedureDuration: number,
  procedureCategory: "anchor" | "wave",
  productionValue: number,
  isNewPatient: boolean,
  operatories: { id: string; name: string; type: string }[],
  existingAppointments: ExistingAppointment[],
  config: ScheduleConfig
): TimeSlot[] {
  const candidates: TimeSlot[] = [];

  for (const op of operatories) {
    const gaps = findGaps(existingAppointments, op.id, config, procedureDuration);

    for (const gap of gaps) {
      const gapStart = timeToMinutes(gap.startTime);
      const gapEnd = timeToMinutes(gap.endTime);

      // Generate possible start times within this gap (every slotDuration minutes)
      for (let start = gapStart; start + procedureDuration <= gapEnd; start += config.slotDuration) {
        const startTime = minutesToTime(start);
        const endTime = minutesToTime(start + procedureDuration);
        const isAfternoon = start >= timeToMinutes("12:00");

        // Check 4+1 overbooking rule
        const halfDayCount = countInHalfDay(existingAppointments, op.id, isAfternoon);
        if (halfDayCount >= config.maxPerHalfDay + 1) continue;

        let score = 0;
        const reasons: string[] = [];

        // Anchor in anchor window = best placement
        if (procedureCategory === "anchor" && isInAnchorWindow(startTime, config)) {
          score += 50;
          reasons.push("Prime anchor slot");
        }

        // Wave filling gap between appointments = good utilization
        if (procedureCategory === "wave") {
          const gapSize = gapEnd - gapStart;
          const fitRatio = procedureDuration / gapSize;
          if (fitRatio > 0.7) {
            score += 40;
            reasons.push("Tight gap fill");
          } else if (fitRatio > 0.4) {
            score += 25;
            reasons.push("Good gap fill");
          } else {
            score += 10;
            reasons.push("Available slot");
          }
        }

        // Tight fit bonus - less dead time after this appointment
        const remainingGap = gapEnd - (start + procedureDuration);
        if (remainingGap === 0) {
          score += 30;
          reasons.push("No dead time");
        } else if (remainingGap <= 20) {
          score += 15;
          reasons.push("Minimal gap after");
        }

        // Production density bonus: prefer operatories that already have
        // high-value appointments (keeps production concentrated)
        const opProduction = existingAppointments
          .filter(a => a.operatoryId === op.id && a.status !== "cancelled")
          .reduce((sum, a) => sum + a.productionValue, 0);
        if (opProduction > 0) {
          score += Math.min(20, Math.floor(opProduction / 200));
          reasons.push("High-production chair");
        }

        // New patient morning preference
        if (isNewPatient && start < timeToMinutes("12:00")) {
          score += 10;
          reasons.push("Morning (new patient)");
        }

        // Penalize anchor in non-anchor window
        if (procedureCategory === "anchor" && !isInAnchorWindow(startTime, config)) {
          score -= 15;
          reasons.push("Outside anchor window");
        }

        // Bonus for production value
        score += Math.floor(productionValue / 100);

        candidates.push({
          startTime,
          endTime,
          operatoryId: op.id,
          operatoryName: op.name,
          category: procedureCategory,
          score,
          reason: reasons.join(" | "),
        });
      }
    }
  }

  // Sort by score descending, return top 4
  candidates.sort((a, b) => b.score - a.score);
  return candidates.slice(0, 4);
}

/**
 * Calculate ASAP list matches when a cancellation creates a gap.
 * Returns ASAP entries ranked by how well they fill the gap.
 */
export function matchASAPToGap(
  gapStart: string,
  gapEnd: string,
  operatoryId: string,
  asapEntries: {
    id: string;
    patientName: string;
    procedureName: string;
    duration: number;
    productionValue: number;
    preferredTimes: string;
    category: string;
  }[]
): { entryId: string; score: number; reason: string }[] {
  const gapDuration = timeToMinutes(gapEnd) - timeToMinutes(gapStart);
  const isAfternoon = timeToMinutes(gapStart) >= timeToMinutes("12:00");

  return asapEntries
    .filter(e => e.duration <= gapDuration)
    .map(entry => {
      let score = 0;
      const reasons: string[] = [];

      // Production value priority
      score += Math.floor(entry.productionValue / 50);
      reasons.push(`$${entry.productionValue}`);

      // Tight fit
      const fitRatio = entry.duration / gapDuration;
      if (fitRatio > 0.8) {
        score += 30;
        reasons.push("Perfect fit");
      } else if (fitRatio > 0.5) {
        score += 15;
        reasons.push("Good fit");
      }

      // Time preference match
      if (entry.preferredTimes === "any" ||
          (entry.preferredTimes === "morning" && !isAfternoon) ||
          (entry.preferredTimes === "afternoon" && isAfternoon)) {
        score += 10;
        reasons.push("Time match");
      }

      // Anchor bonus in anchor-appropriate gaps
      if (entry.category === "anchor") {
        score += 20;
        reasons.push("Anchor procedure");
      }

      return { entryId: entry.id, score, reason: reasons.join(" | ") };
    })
    .sort((a, b) => b.score - a.score);
}

/**
 * Calculate daily production forecast from scheduled appointments.
 */
export function calculateProductionForecast(
  appointments: { productionValue: number; status: string }[],
  target: number
): {
  scheduled: number;
  completed: number;
  gap: number;
  percentOfTarget: number;
} {
  const active = appointments.filter(a => a.status !== "cancelled" && a.status !== "no_show");
  const scheduled = active.reduce((sum, a) => sum + a.productionValue, 0);
  const completed = active
    .filter(a => a.status === "completed")
    .reduce((sum, a) => sum + a.productionValue, 0);

  return {
    scheduled,
    completed,
    gap: Math.max(0, target - scheduled),
    percentOfTarget: target > 0 ? Math.round((scheduled / target) * 100) : 0,
  };
}

/**
 * Calculate staff gamification score for a day.
 */
export const SCORING_RULES = {
  ANCHOR_CORRECT_SLOT: 15,    // Placed anchor in anchor window
  WAVE_TIGHT_FIT: 10,         // Wave fills >70% of gap
  APPOINTMENT_BOOKED: 5,      // Any appointment booked from a call
  OUTBOUND_CALL_MADE: 2,      // Made an outbound call
  OUTBOUND_RESULTED_APPT: 10, // Outbound call → appointment
  CONFIRMATION_MADE: 3,       // Completed a confirmation task
  NEXT_APPT_BOOKED: 8,        // Booked next appointment during call
  NO_SHOW_PENALTY: -5,        // Patient no-showed (if booked by this staff)
};

export function calculateDailyScore(stats: {
  anchorsInWindow: number;
  waveTightFits: number;
  appointmentsBooked: number;
  outboundCalls: number;
  outboundScheduled: number;
  confirmationsMade: number;
  nextApptBooked: number;
  noShows: number;
}): { total: number; breakdown: Record<string, number> } {
  const breakdown = {
    "Anchor Placement": stats.anchorsInWindow * SCORING_RULES.ANCHOR_CORRECT_SLOT,
    "Wave Optimization": stats.waveTightFits * SCORING_RULES.WAVE_TIGHT_FIT,
    "Appointments Booked": stats.appointmentsBooked * SCORING_RULES.APPOINTMENT_BOOKED,
    "Outbound Calls": stats.outboundCalls * SCORING_RULES.OUTBOUND_CALL_MADE,
    "Calls → Appointments": stats.outboundScheduled * SCORING_RULES.OUTBOUND_RESULTED_APPT,
    "Confirmations": stats.confirmationsMade * SCORING_RULES.CONFIRMATION_MADE,
    "Next Appt Booked": stats.nextApptBooked * SCORING_RULES.NEXT_APPT_BOOKED,
    "No-Shows": stats.noShows * SCORING_RULES.NO_SHOW_PENALTY,
  };

  const total = Object.values(breakdown).reduce((sum, v) => sum + v, 0);
  return { total: Math.max(0, total), breakdown };
}

// Standard dental procedures with production values and durations
export const DEFAULT_PROCEDURES = [
  // Anchors - high production
  { name: "Crown Prep", code: "D2740", category: "anchor", defaultDuration: 60, productionValue: 1200, color: "#1A355E" },
  { name: "Root Canal (Anterior)", code: "D3310", category: "anchor", defaultDuration: 60, productionValue: 900, color: "#1A355E" },
  { name: "Root Canal (Molar)", code: "D3330", category: "anchor", defaultDuration: 90, productionValue: 1400, color: "#1A355E" },
  { name: "Extraction (Surgical)", code: "D7210", category: "anchor", defaultDuration: 45, productionValue: 350, color: "#1A355E" },
  { name: "SRP (Per Quadrant)", code: "D4341", category: "anchor", defaultDuration: 60, productionValue: 300, color: "#1A355E" },
  { name: "Implant Placement", code: "D6010", category: "anchor", defaultDuration: 90, productionValue: 2200, color: "#1A355E" },
  { name: "Bridge Prep (3-Unit)", code: "D6750", category: "anchor", defaultDuration: 90, productionValue: 3600, color: "#1A355E" },
  { name: "Denture Delivery", code: "D5110", category: "anchor", defaultDuration: 60, productionValue: 1800, color: "#1A355E" },
  // Waves - shorter, flexible
  { name: "Prophylaxis (Adult)", code: "D1110", category: "wave", defaultDuration: 30, productionValue: 150, color: "#00888A" },
  { name: "Prophylaxis (Child)", code: "D1120", category: "wave", defaultDuration: 20, productionValue: 100, color: "#00888A" },
  { name: "Periodic Exam", code: "D0120", category: "wave", defaultDuration: 15, productionValue: 60, color: "#00888A" },
  { name: "Comprehensive Exam", code: "D0150", category: "wave", defaultDuration: 30, productionValue: 100, color: "#00888A" },
  { name: "Limited Exam", code: "D0140", category: "wave", defaultDuration: 15, productionValue: 55, color: "#00888A" },
  { name: "Filling (1 Surface)", code: "D2391", category: "wave", defaultDuration: 30, productionValue: 200, color: "#00888A" },
  { name: "Filling (2 Surface)", code: "D2392", category: "wave", defaultDuration: 40, productionValue: 275, color: "#00888A" },
  { name: "Filling (3 Surface)", code: "D2393", category: "wave", defaultDuration: 50, productionValue: 350, color: "#00888A" },
  { name: "Simple Extraction", code: "D7140", category: "wave", defaultDuration: 30, productionValue: 200, color: "#00888A" },
  { name: "Crown Seat", code: "D2740S", category: "wave", defaultDuration: 30, productionValue: 0, color: "#00888A" },
  { name: "Consultation", code: "D9310", category: "wave", defaultDuration: 20, productionValue: 75, color: "#00888A" },
  { name: "X-Rays (FMX)", code: "D0210", category: "wave", defaultDuration: 15, productionValue: 150, color: "#00888A" },
  { name: "X-Rays (BWX)", code: "D0274", category: "wave", defaultDuration: 10, productionValue: 60, color: "#00888A" },
  { name: "Fluoride Treatment", code: "D1206", category: "wave", defaultDuration: 5, productionValue: 35, color: "#00888A" },
  { name: "Sealant (Per Tooth)", code: "D1351", category: "wave", defaultDuration: 10, productionValue: 50, color: "#00888A" },
  { name: "Emergency Visit", code: "D0140E", category: "wave", defaultDuration: 30, productionValue: 150, color: "#DC2626" },
];

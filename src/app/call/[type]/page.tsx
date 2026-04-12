"use client";

import { useSession } from "next-auth/react";
import { useRouter, useSearchParams, useParams } from "next/navigation";
import { useState, useEffect, useCallback, useRef } from "react";
import Sidebar from "@/components/Sidebar";
import { getCallType, CALL_TYPES } from "@/lib/scripts";
import { CALL_OUTCOMES, SENTIMENT_OPTIONS, ScriptStep, FormField } from "@/types";

export default function CallFlowPage() {
  const { data: session } = useSession();
  const router = useRouter();
  const searchParams = useSearchParams();
  const params = useParams();
  const callType = params.type as string;
  const callId = searchParams.get("callId");

  const config = getCallType(callType);
  const [currentStep, setCurrentStep] = useState(0);
  const [formData, setFormData] = useState<Record<string, string>>({});
  const [showEndCall, setShowEndCall] = useState(false);
  const [outcome, setOutcome] = useState("");
  const [sentiment, setSentiment] = useState("");
  const [notes, setNotes] = useState("");
  const [followUp, setFollowUp] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [patientResults, setPatientResults] = useState<any[]>([]);
  const [selectedPatient, setSelectedPatient] = useState<any>(null);
  const [saving, setSaving] = useState(false);
  const [showReference, setShowReference] = useState(false);
  const [practiceInfo, setPracticeInfo] = useState<any>(null);
  const startTime = useRef(Date.now());
  const autoSaveTimer = useRef<NodeJS.Timeout>(null);

  // Timer
  useEffect(() => {
    const timer = setInterval(() => {
      setElapsed(Math.floor((Date.now() - startTime.current) / 1000));
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  // Auto-save every 30 seconds
  const autoSave = useCallback(async () => {
    if (!callId) return;
    try {
      await fetch(`/api/calls/${callId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          collectedData: JSON.stringify(formData),
          currentStep,
          patientId: selectedPatient?.id || null,
        }),
      });
    } catch {}
  }, [callId, formData, currentStep, selectedPatient]);

  useEffect(() => {
    autoSaveTimer.current = setInterval(autoSave, 30000);
    return () => { if (autoSaveTimer.current) clearInterval(autoSaveTimer.current); };
  }, [autoSave]);

  // Load practice info
  useEffect(() => {
    const user = session?.user as any;
    if (user?.practiceId) {
      fetch(`/api/practice?id=${user.practiceId}`)
        .then((r) => r.json())
        .then(setPracticeInfo)
        .catch(() => {});
    }
  }, [session]);

  // Patient search
  async function searchPatients(query: string) {
    if (query.length < 2) {
      setPatientResults([]);
      return;
    }
    try {
      const res = await fetch(
        `/api/patients/search?q=${encodeURIComponent(query)}`
      );
      const data = await res.json();
      setPatientResults(data);
    } catch {}
  }

  function selectPatient(patient: any) {
    setSelectedPatient(patient);
    setPatientResults([]);
    setFormData((prev) => ({
      ...prev,
      firstName: patient.firstName,
      lastName: patient.lastName,
      dob: patient.dob,
      phone: patient.phone,
      email: patient.email,
      insuranceCarrier: patient.insuranceCarrier,
      insuranceId: patient.insuranceId,
    }));
  }

  function updateField(name: string, value: string) {
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (name === "firstName" || name === "lastName" || name === "phone") {
      searchPatients(value);
    }
  }

  async function endCall() {
    if (!callId || !outcome) return;
    setSaving(true);

    try {
      // Create patient if new
      let patientId = selectedPatient?.id;
      if (
        !patientId &&
        formData.firstName &&
        formData.lastName &&
        (callType === "new_patient" || callType === "emergency")
      ) {
        const patientRes = await fetch("/api/patients", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            firstName: formData.firstName,
            lastName: formData.lastName,
            dob: formData.dob || "",
            phone: formData.phone || "",
            email: formData.email || "",
            address: formData.address || "",
            insuranceCarrier: formData.insuranceCarrier || "",
            insuranceId: formData.insuranceId || "",
            referralSource: formData.referralSource || "",
          }),
        });
        const patient = await patientRes.json();
        patientId = patient.id;
      }

      // Update call record
      await fetch(`/api/calls/${callId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          callEnd: new Date().toISOString(),
          outcome,
          sentimentTag: sentiment,
          notes,
          followUpRequired: followUp,
          isNewPatient: callType === "new_patient",
          chiefConcern: formData.chiefConcern || "",
          appointmentDatetime: formData.appointmentDatetime || "",
          appointmentType: formData.appointmentType || "",
          painScore: formData.painScore || "",
          painLocation: formData.painLocation || "",
          painDescription:
            formData.painType
              ? `${formData.painType} - ${formData.painOnset || ""}`
              : "",
          cancelReason: formData.cancelReason || "",
          collectedData: JSON.stringify(formData),
          patientId: patientId || null,
        }),
      });

      // Generate action items based on call type
      const actionItems: { description: string }[] = [];
      if (callType === "new_patient" && outcome === "appointment_booked") {
        actionItems.push({ description: "Send new patient forms" });
        actionItems.push({ description: "Verify insurance eligibility" });
        if (formData.insuranceCarrier) {
          actionItems.push({
            description: `Check benefits with ${formData.insuranceCarrier}`,
          });
        }
      }
      if (callType === "treatment_followup" && formData.preauthStatus === "Pending") {
        actionItems.push({ description: "Follow up on pre-authorization" });
      }
      if (callType === "emergency") {
        actionItems.push({ description: "Alert clinical team of emergency patient" });
      }
      if (followUp) {
        actionItems.push({ description: "Follow-up call required" });
      }

      if (actionItems.length > 0 && callId) {
        await fetch("/api/action-items", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ callRecordId: callId, items: actionItems }),
        });
      }

      // If appointment was booked, go to smart booking to place it on the schedule
      if (outcome === "appointment_booked") {
        const bookParams = new URLSearchParams({
          callId: callId,
          date: formData.appointmentDatetime ? formData.appointmentDatetime.split("T")[0] : new Date().toISOString().split("T")[0],
          ...(patientId ? { patientId } : {}),
          ...(formData.firstName ? { patientName: `${formData.firstName} ${formData.lastName || ""}`.trim() } : {}),
          ...(formData.phone ? { patientPhone: formData.phone } : {}),
        });
        router.push(`/schedule/book?${bookParams.toString()}`);
      } else {
        router.push("/call");
      }
    } catch (error) {
      console.error("Failed to end call:", error);
      setSaving(false);
    }
  }

  if (!config || !session) return null;

  const steps = config.steps;
  const step = steps[currentStep];
  const isEmergency = callType === "emergency";
  const minutes = Math.floor(elapsed / 60);
  const seconds = elapsed % 60;

  return (
    <div className="flex h-screen">
      <Sidebar />
      <main
        className={`flex-1 flex flex-col overflow-hidden ${
          isEmergency ? "bg-red-50" : "bg-gray-50"
        }`}
      >
        {/* Top bar */}
        <div
          className={`flex items-center justify-between px-6 py-3 ${
            isEmergency
              ? "bg-red-600 text-white"
              : `${config.bgColor} text-white`
          }`}
        >
          <div className="flex items-center gap-4">
            <span className="text-xl">{config.icon}</span>
            <div>
              <h1 className="text-lg font-bold">{config.name}</h1>
              <p className="text-sm opacity-90">{config.priority} Priority</p>
            </div>
          </div>
          <div className="flex items-center gap-6">
            <div className="text-right">
              <div className="text-xs opacity-75">Call Time</div>
              <div className="text-xl font-mono font-bold">
                {minutes.toString().padStart(2, "0")}:
                {seconds.toString().padStart(2, "0")}
              </div>
            </div>
            <div className="text-sm font-medium bg-white/20 px-3 py-1 rounded-full">
              Step {currentStep + 1} of {steps.length}
            </div>
            <button
              onClick={() => setShowReference(!showReference)}
              className="text-sm bg-white/20 px-3 py-1.5 rounded-lg hover:bg-white/30 transition"
            >
              Quick Ref
            </button>
            <button
              onClick={() => setShowEndCall(true)}
              className="bg-white text-red-600 font-bold px-4 py-1.5 rounded-lg hover:bg-red-50 transition"
            >
              End Call
            </button>
          </div>
        </div>

        {/* Emergency banner */}
        {isEmergency && (
          <div className="bg-red-100 border-b-2 border-red-300 px-6 py-2 text-red-800 text-sm font-medium">
            🔴 RED FLAG: If swelling of face/neck, difficulty breathing, high
            fever, or inability to open mouth — advise ER immediately. Do NOT
            schedule.
          </div>
        )}

        {/* Progress bar */}
        <div className="px-6 pt-4">
          <div className="flex gap-2">
            {steps.map((_, i) => (
              <div
                key={i}
                className={`h-2 rounded-full flex-1 transition-colors ${
                  i < currentStep
                    ? "bg-teal"
                    : i === currentStep
                    ? isEmergency
                      ? "bg-red-500"
                      : "bg-teal"
                    : "bg-gray-200"
                }`}
              />
            ))}
          </div>
        </div>

        <div className="flex-1 flex overflow-hidden">
          {/* Script panel - 60% */}
          <div className="w-[60%] p-6 overflow-auto">
            {/* Previous steps - collapsed */}
            {currentStep > 0 && (
              <div className="mb-4 space-y-2">
                {steps.slice(0, currentStep).map((s, i) => (
                  <button
                    key={i}
                    onClick={() => setCurrentStep(i)}
                    className="w-full text-left bg-white/60 rounded-lg px-4 py-2 text-sm text-gray-500 hover:bg-white/80 transition flex items-center gap-2"
                  >
                    <span className="text-teal">✓</span>
                    <span className="font-medium">
                      Step {s.stepNumber}: {s.title}
                    </span>
                  </button>
                ))}
              </div>
            )}

            {/* Current step */}
            <div
              className={`bg-white rounded-xl shadow-sm border-2 ${
                isEmergency ? "border-red-300" : "border-teal/30"
              } p-6`}
            >
              <h2
                className={`text-2xl font-bold mb-1 ${
                  isEmergency ? "text-red-700" : "text-navy"
                }`}
              >
                {step.title}
              </h2>
              <p className="text-sm text-gray-500 mb-4">
                Step {step.stepNumber} of {steps.length}
              </p>

              {/* Script text */}
              <div
                className={`rounded-lg p-4 mb-4 text-base leading-relaxed whitespace-pre-line ${
                  isEmergency ? "bg-red-50 text-red-900" : "bg-teal-light text-navy"
                }`}
              >
                {step.scriptText}
              </div>

              {/* Prompt/coaching text */}
              {step.promptText && (
                <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 text-sm text-amber-800">
                  💡 {step.promptText}
                </div>
              )}
            </div>

            {/* Navigation */}
            <div className="flex gap-3 mt-4">
              {currentStep > 0 && (
                <button
                  onClick={() => setCurrentStep((s) => s - 1)}
                  className="px-6 py-3 border border-gray-300 rounded-lg text-gray-700 font-medium hover:bg-white transition"
                >
                  ← Previous
                </button>
              )}
              {currentStep < steps.length - 1 ? (
                <button
                  onClick={() => setCurrentStep((s) => s + 1)}
                  className={`flex-1 px-6 py-3 rounded-lg text-white font-bold text-lg transition hover:opacity-90 ${
                    isEmergency ? "bg-red-600" : "bg-teal"
                  }`}
                >
                  Next Step →
                </button>
              ) : (
                <button
                  onClick={() => setShowEndCall(true)}
                  className="flex-1 px-6 py-3 bg-navy rounded-lg text-white font-bold text-lg transition hover:opacity-90"
                >
                  Complete Call
                </button>
              )}
            </div>
          </div>

          {/* Data panel - 40% */}
          <div className="w-[40%] border-l border-gray-200 bg-white p-6 overflow-auto">
            {/* Patient search */}
            {currentStep === 0 && (
              <div className="mb-6">
                <label className="block text-sm font-semibold text-navy mb-2">
                  Search Existing Patient
                </label>
                <input
                  type="text"
                  placeholder="Name or phone number..."
                  onChange={(e) => searchPatients(e.target.value)}
                  className="w-full px-4 py-3 rounded-lg border border-gray-300 text-base"
                />
                {patientResults.length > 0 && (
                  <div className="mt-2 border rounded-lg divide-y max-h-40 overflow-auto">
                    {patientResults.map((p) => (
                      <button
                        key={p.id}
                        onClick={() => selectPatient(p)}
                        className="w-full text-left px-3 py-2 hover:bg-teal-light transition text-sm"
                      >
                        <span className="font-medium">
                          {p.firstName} {p.lastName}
                        </span>
                        <span className="text-gray-400 ml-2">{p.phone}</span>
                      </button>
                    ))}
                  </div>
                )}
                {selectedPatient && (
                  <div className="mt-2 bg-teal-light rounded-lg px-3 py-2 text-sm flex items-center justify-between">
                    <span>
                      ✓ {selectedPatient.firstName} {selectedPatient.lastName}
                    </span>
                    <button
                      onClick={() => setSelectedPatient(null)}
                      className="text-gray-500 hover:text-red-500"
                    >
                      ✕
                    </button>
                  </div>
                )}
              </div>
            )}

            <h3 className="text-sm font-semibold text-navy mb-3 uppercase tracking-wide">
              Information to Collect
            </h3>

            {step.fields.length === 0 ? (
              <p className="text-gray-400 text-sm italic">
                No data fields for this step
              </p>
            ) : (
              <div className="space-y-4">
                {step.fields.map((field: FormField) => (
                  <div key={field.name}>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      {field.label}
                      {field.required && (
                        <span className="text-red-500 ml-1">*</span>
                      )}
                    </label>
                    {field.notes && (
                      <p className="text-xs text-gray-400 mb-1">
                        {field.notes}
                      </p>
                    )}
                    {field.type === "select" ? (
                      <select
                        value={formData[field.name] || ""}
                        onChange={(e) =>
                          updateField(field.name, e.target.value)
                        }
                        className="w-full px-4 py-3 rounded-lg border border-gray-300 text-base bg-white"
                      >
                        <option value="">Select...</option>
                        {field.options?.map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>
                    ) : field.type === "textarea" ? (
                      <textarea
                        value={formData[field.name] || ""}
                        onChange={(e) =>
                          updateField(field.name, e.target.value)
                        }
                        placeholder={field.placeholder}
                        rows={3}
                        className="w-full px-4 py-3 rounded-lg border border-gray-300 text-base resize-none"
                      />
                    ) : (
                      <input
                        type={field.type}
                        value={formData[field.name] || ""}
                        onChange={(e) =>
                          updateField(field.name, e.target.value)
                        }
                        placeholder={field.placeholder}
                        className="w-full px-4 py-3 rounded-lg border border-gray-300 text-base"
                      />
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Quick Reference panel */}
          {showReference && (
            <div className="w-72 border-l border-gray-200 bg-white p-4 overflow-auto">
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-bold text-navy">Quick Reference</h3>
                <button
                  onClick={() => setShowReference(false)}
                  className="text-gray-400 hover:text-gray-600"
                >
                  ✕
                </button>
              </div>
              {practiceInfo ? (
                <div className="space-y-4 text-sm">
                  <div>
                    <div className="font-semibold text-gray-700">
                      Practice Name
                    </div>
                    <div>{practiceInfo.name}</div>
                  </div>
                  <div>
                    <div className="font-semibold text-gray-700">Address</div>
                    <div>{practiceInfo.address || "Not set"}</div>
                  </div>
                  <div>
                    <div className="font-semibold text-gray-700">Phone</div>
                    <div>{practiceInfo.phone || "Not set"}</div>
                  </div>
                  <div>
                    <div className="font-semibold text-gray-700">Hours</div>
                    <div>{practiceInfo.hours || "Not set"}</div>
                  </div>
                </div>
              ) : (
                <p className="text-gray-400 text-sm">Loading...</p>
              )}
            </div>
          )}
        </div>

        {/* End Call Modal */}
        {showEndCall && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
            <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg p-6 m-4">
              <h2 className="text-2xl font-bold text-navy mb-4">End Call</h2>

              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">
                    Call Outcome *
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {CALL_OUTCOMES.map((o) => (
                      <button
                        key={o.value}
                        onClick={() => setOutcome(o.value)}
                        className={`px-3 py-2 rounded-lg text-sm font-medium border transition ${
                          outcome === o.value
                            ? "bg-teal text-white border-teal"
                            : "bg-white text-gray-700 border-gray-300 hover:border-teal"
                        }`}
                      >
                        {o.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">
                    Patient Sentiment
                  </label>
                  <div className="flex gap-2">
                    {SENTIMENT_OPTIONS.map((s) => (
                      <button
                        key={s.value}
                        onClick={() => setSentiment(s.value)}
                        className={`flex-1 px-3 py-2 rounded-lg text-sm border transition text-center ${
                          sentiment === s.value
                            ? "bg-teal text-white border-teal"
                            : "bg-white text-gray-700 border-gray-300 hover:border-teal"
                        }`}
                      >
                        <span className="text-lg block">{s.icon}</span>
                        {s.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-1">
                    Notes
                  </label>
                  <textarea
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    rows={3}
                    className="w-full px-4 py-3 rounded-lg border border-gray-300 text-base resize-none"
                    placeholder="Any additional notes about this call..."
                  />
                </div>

                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={followUp}
                    onChange={(e) => setFollowUp(e.target.checked)}
                    className="rounded"
                  />
                  <span>Follow-up required</span>
                </label>
              </div>

              <div className="flex gap-3 mt-6">
                <button
                  onClick={() => setShowEndCall(false)}
                  className="flex-1 py-3 border border-gray-300 rounded-lg font-medium text-gray-700 hover:bg-gray-50"
                >
                  Back to Call
                </button>
                <button
                  onClick={endCall}
                  disabled={!outcome || saving}
                  className="flex-1 py-3 bg-navy text-white font-bold rounded-lg hover:opacity-90 transition disabled:opacity-50"
                >
                  {saving ? "Saving..." : "End & Save"}
                </button>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

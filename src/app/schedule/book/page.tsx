"use client";

import { useSession } from "next-auth/react";
import { useState, useEffect, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Sidebar from "@/components/Sidebar";

interface Procedure {
  id: string;
  name: string;
  code: string;
  category: string;
  defaultDuration: number;
  productionValue: number;
}

interface SlotRecommendation {
  startTime: string;
  endTime: string;
  operatoryId: string;
  operatoryName: string;
  category: string;
  score: number;
  reason: string;
}

function formatTime(time: string): string {
  const [h, m] = time.split(":");
  const hour = parseInt(h);
  const ampm = hour >= 12 ? "PM" : "AM";
  const display = hour > 12 ? hour - 12 : hour === 0 ? 12 : hour;
  return `${display}:${m} ${ampm}`;
}

export default function BookAppointmentPageWrapper() {
  return (
    <Suspense fallback={<div className="flex h-screen"><Sidebar /><main className="flex-1 bg-gray-50 flex items-center justify-center text-gray-400">Loading...</main></div>}>
      <BookAppointmentPage />
    </Suspense>
  );
}

function BookAppointmentPage() {
  const { data: session } = useSession();
  const router = useRouter();
  const searchParams = useSearchParams();

  const presetDate = searchParams.get("date") || new Date().toISOString().split("T")[0];
  const presetOperatory = searchParams.get("operatory") || "";
  const presetTime = searchParams.get("time") || "";
  const presetCallId = searchParams.get("callId") || "";
  const presetPatientId = searchParams.get("patientId") || "";
  const presetPatientName = searchParams.get("patientName") || "";
  const presetPatientPhone = searchParams.get("patientPhone") || "";

  const [step, setStep] = useState(1); // 1: patient, 2: procedure, 3: slot selection, 4: confirm
  const [procedures, setProcedures] = useState<Procedure[]>([]);
  const [recommendations, setRecommendations] = useState<SlotRecommendation[]>([]);
  const [patientSearch, setPatientSearch] = useState(presetPatientName);
  const [patientResults, setPatientResults] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  // Form data
  const [patientId, setPatientId] = useState(presetPatientId);
  const [patientName, setPatientName] = useState(presetPatientName);
  const [patientPhone, setPatientPhone] = useState(presetPatientPhone);
  const [isNewPatient, setIsNewPatient] = useState(false);
  const [selectedProcedure, setSelectedProcedure] = useState<Procedure | null>(null);
  const [selectedDate, setSelectedDate] = useState(presetDate);
  const [selectedSlot, setSelectedSlot] = useState<SlotRecommendation | null>(null);
  const [notes, setNotes] = useState("");

  // If we have preset info, skip to step 2
  useEffect(() => {
    if (presetPatientName) setStep(2);
  }, []);

  useEffect(() => {
    fetch("/api/procedures").then(r => r.json()).then(setProcedures).catch(() => {});
  }, []);

  async function searchPatients(q: string) {
    setPatientSearch(q);
    if (q.length < 2) { setPatientResults([]); return; }
    const res = await fetch(`/api/patients/search?q=${encodeURIComponent(q)}`);
    const data = await res.json();
    setPatientResults(data);
  }

  function selectPatient(p: any) {
    setPatientId(p.id);
    setPatientName(`${p.firstName} ${p.lastName}`);
    setPatientPhone(p.phone);
    setPatientResults([]);
    setPatientSearch(`${p.firstName} ${p.lastName}`);
    setStep(2);
  }

  function selectProcedure(proc: Procedure) {
    setSelectedProcedure(proc);
    setStep(3);
    loadRecommendations(proc);
  }

  async function loadRecommendations(proc: Procedure) {
    setLoading(true);
    const params = new URLSearchParams({
      date: selectedDate,
      procedureId: proc.id,
      duration: proc.defaultDuration.toString(),
      category: proc.category,
      productionValue: proc.productionValue.toString(),
      isNewPatient: isNewPatient.toString(),
    });
    const res = await fetch(`/api/appointments/recommend?${params}`);
    const data = await res.json();
    setRecommendations(data);
    setLoading(false);
  }

  function selectSlot(slot: SlotRecommendation) {
    setSelectedSlot(slot);
    setStep(4);
  }

  async function bookAppointment() {
    if (!selectedSlot || !selectedProcedure) return;
    setSaving(true);

    try {
      const res = await fetch("/api/appointments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          patientId: patientId || null,
          operatoryId: selectedSlot.operatoryId,
          procedureId: selectedProcedure.id,
          callRecordId: presetCallId || null,
          date: selectedDate,
          startTime: selectedSlot.startTime,
          endTime: selectedSlot.endTime,
          duration: selectedProcedure.defaultDuration,
          procedureName: selectedProcedure.name,
          category: selectedProcedure.category,
          productionValue: selectedProcedure.productionValue,
          patientName,
          patientPhone,
          notes,
        }),
      });

      if (res.ok) {
        router.push(`/schedule?date=${selectedDate}`);
      }
    } catch (e) {
      console.error("Failed to book", e);
    }
    setSaving(false);
  }

  if (!session) return null;

  const anchors = procedures.filter(p => p.category === "anchor");
  const waves = procedures.filter(p => p.category === "wave");

  return (
    <div className="flex h-screen">
      <Sidebar />
      <main className="flex-1 bg-gray-50 overflow-auto">
        <div className="max-w-3xl mx-auto p-8">
          <h1 className="text-2xl font-bold text-navy mb-2">Book Appointment</h1>

          {/* Progress steps */}
          <div className="flex items-center gap-2 mb-8">
            {["Patient", "Procedure", "Time Slot", "Confirm"].map((label, i) => (
              <div key={i} className="flex items-center gap-2">
                <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold ${
                  step > i + 1 ? "bg-teal text-white" :
                  step === i + 1 ? "bg-navy text-white" :
                  "bg-gray-200 text-gray-500"
                }`}>{i + 1}</div>
                <span className={`text-sm ${step === i + 1 ? "font-semibold text-navy" : "text-gray-400"}`}>{label}</span>
                {i < 3 && <div className="w-8 h-px bg-gray-300" />}
              </div>
            ))}
          </div>

          {/* Step 1: Patient */}
          {step === 1 && (
            <div className="bg-white rounded-xl shadow-sm border p-6">
              <h2 className="text-lg font-semibold text-navy mb-4">Who is this appointment for?</h2>
              <input type="text" value={patientSearch} onChange={(e) => searchPatients(e.target.value)}
                placeholder="Search patient by name or phone..."
                className="w-full px-4 py-3 rounded-lg border border-gray-300 text-base mb-3" />
              {patientResults.length > 0 && (
                <div className="border rounded-lg divide-y max-h-48 overflow-auto mb-4">
                  {patientResults.map((p: any) => (
                    <button key={p.id} onClick={() => selectPatient(p)}
                      className="w-full text-left px-4 py-3 hover:bg-teal-light transition">
                      <span className="font-medium">{p.firstName} {p.lastName}</span>
                      <span className="text-gray-400 ml-3">{p.phone}</span>
                    </button>
                  ))}
                </div>
              )}
              <div className="border-t pt-4 mt-4">
                <p className="text-sm text-gray-500 mb-3">Or enter patient info manually:</p>
                <div className="grid grid-cols-2 gap-3">
                  <input type="text" placeholder="Patient Name" value={patientName}
                    onChange={(e) => setPatientName(e.target.value)}
                    className="px-4 py-3 rounded-lg border border-gray-300" />
                  <input type="tel" placeholder="Phone" value={patientPhone}
                    onChange={(e) => setPatientPhone(e.target.value)}
                    className="px-4 py-3 rounded-lg border border-gray-300" />
                </div>
                <label className="flex items-center gap-2 mt-3 text-sm">
                  <input type="checkbox" checked={isNewPatient} onChange={(e) => setIsNewPatient(e.target.checked)} className="rounded" />
                  New Patient
                </label>
                <button onClick={() => { if (patientName) setStep(2); }}
                  disabled={!patientName}
                  className="mt-4 w-full py-3 bg-teal text-white rounded-lg font-bold hover:opacity-90 disabled:opacity-50">
                  Continue
                </button>
              </div>
            </div>
          )}

          {/* Step 2: Procedure */}
          {step === 2 && (
            <div className="bg-white rounded-xl shadow-sm border p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-semibold text-navy">Select Procedure</h2>
                <button onClick={() => setStep(1)} className="text-sm text-gray-500 hover:text-teal">
                  &larr; Back
                </button>
              </div>
              <div className="text-sm text-gray-500 mb-4">
                Patient: <span className="font-medium text-navy">{patientName}</span>
              </div>

              <div className="flex items-center gap-3 mb-4">
                <label className="text-sm font-medium text-gray-700">Date:</label>
                <input type="date" value={selectedDate} onChange={(e) => setSelectedDate(e.target.value)}
                  className="px-3 py-2 rounded-lg border border-gray-300 text-sm" />
              </div>

              {anchors.length > 0 && (
                <>
                  <h3 className="text-sm font-bold text-navy uppercase tracking-wide mb-2 flex items-center gap-2">
                    <span className="w-3 h-3 rounded bg-navy inline-block" /> Anchor Procedures (High Production)
                  </h3>
                  <div className="grid grid-cols-2 gap-2 mb-6">
                    {anchors.map(proc => (
                      <button key={proc.id} onClick={() => selectProcedure(proc)}
                        className="text-left p-3 rounded-lg border-2 border-navy/20 hover:border-navy hover:bg-navy/5 transition">
                        <div className="font-medium text-navy">{proc.name}</div>
                        <div className="text-xs text-gray-500 flex items-center gap-3 mt-1">
                          <span>{proc.code}</span>
                          <span>{proc.defaultDuration}min</span>
                          <span className="font-bold text-navy">${proc.productionValue}</span>
                        </div>
                      </button>
                    ))}
                  </div>
                </>
              )}

              {waves.length > 0 && (
                <>
                  <h3 className="text-sm font-bold text-teal-dark uppercase tracking-wide mb-2 flex items-center gap-2">
                    <span className="w-3 h-3 rounded bg-teal inline-block" /> Wave Procedures
                  </h3>
                  <div className="grid grid-cols-2 gap-2">
                    {waves.map(proc => (
                      <button key={proc.id} onClick={() => selectProcedure(proc)}
                        className="text-left p-3 rounded-lg border-2 border-teal/20 hover:border-teal hover:bg-teal-light/30 transition">
                        <div className="font-medium text-navy">{proc.name}</div>
                        <div className="text-xs text-gray-500 flex items-center gap-3 mt-1">
                          <span>{proc.code}</span>
                          <span>{proc.defaultDuration}min</span>
                          <span className="font-bold text-teal">${proc.productionValue}</span>
                        </div>
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>
          )}

          {/* Step 3: Smart Slot Selection */}
          {step === 3 && selectedProcedure && (
            <div className="bg-white rounded-xl shadow-sm border p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-semibold text-navy">Best Available Slots</h2>
                <button onClick={() => setStep(2)} className="text-sm text-gray-500 hover:text-teal">
                  &larr; Back
                </button>
              </div>
              <div className="text-sm text-gray-500 mb-2">
                {patientName} &middot; {selectedProcedure.name} ({selectedProcedure.defaultDuration}min) &middot; ${selectedProcedure.productionValue}
              </div>
              <div className="flex items-center gap-3 mb-4">
                <label className="text-sm font-medium text-gray-700">Date:</label>
                <input type="date" value={selectedDate}
                  onChange={(e) => { setSelectedDate(e.target.value); loadRecommendations(selectedProcedure); }}
                  className="px-3 py-2 rounded-lg border border-gray-300 text-sm" />
              </div>

              {loading ? (
                <div className="text-center py-12 text-gray-400">Finding optimal slots...</div>
              ) : recommendations.length > 0 ? (
                <div className="space-y-3">
                  <p className="text-sm text-gray-500 mb-2">Top recommendations ranked by production optimization:</p>
                  {recommendations.map((slot, i) => (
                    <button key={i} onClick={() => selectSlot(slot)}
                      className={`w-full text-left p-4 rounded-xl border-2 transition hover:shadow-md ${
                        i === 0 ? "border-teal bg-teal-light/20" : "border-gray-200 hover:border-teal"
                      }`}>
                      <div className="flex items-center justify-between">
                        <div>
                          <div className="flex items-center gap-3">
                            <span className={`text-lg font-bold ${i === 0 ? "text-teal" : "text-navy"}`}>
                              #{i + 1}
                            </span>
                            <span className="font-semibold text-navy text-lg">
                              {formatTime(slot.startTime)} - {formatTime(slot.endTime)}
                            </span>
                          </div>
                          <div className="text-sm text-gray-500 mt-1">
                            {slot.operatoryName}
                          </div>
                        </div>
                        <div className="text-right">
                          <div className={`text-sm font-bold px-3 py-1 rounded-full ${
                            slot.score >= 60 ? "bg-emerald-100 text-emerald-700" :
                            slot.score >= 30 ? "bg-amber-100 text-amber-700" :
                            "bg-gray-100 text-gray-600"
                          }`}>
                            Score: {slot.score}
                          </div>
                        </div>
                      </div>
                      <div className="mt-2 flex flex-wrap gap-2">
                        {slot.reason.split(" | ").map((r, j) => (
                          <span key={j} className="text-xs bg-gray-100 text-gray-600 px-2 py-0.5 rounded-full">
                            {r}
                          </span>
                        ))}
                      </div>
                      {i === 0 && (
                        <div className="mt-2 text-xs font-medium text-teal">
                          Recommended - Best for production optimization
                        </div>
                      )}
                    </button>
                  ))}
                </div>
              ) : (
                <div className="text-center py-12">
                  <div className="text-gray-400 text-lg mb-2">No available slots on this date</div>
                  <p className="text-gray-400 text-sm">Try a different date or check for open operatories.</p>
                </div>
              )}
            </div>
          )}

          {/* Step 4: Confirm */}
          {step === 4 && selectedProcedure && selectedSlot && (
            <div className="bg-white rounded-xl shadow-sm border p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-semibold text-navy">Confirm Appointment</h2>
                <button onClick={() => setStep(3)} className="text-sm text-gray-500 hover:text-teal">
                  &larr; Back
                </button>
              </div>

              <div className="bg-teal-light rounded-xl p-5 mb-6">
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <div className="text-gray-500">Patient</div>
                    <div className="font-semibold text-navy text-lg">{patientName}</div>
                    {patientPhone && <div className="text-gray-500">{patientPhone}</div>}
                  </div>
                  <div>
                    <div className="text-gray-500">Procedure</div>
                    <div className="font-semibold text-navy text-lg">{selectedProcedure.name}</div>
                    <div className="text-gray-500">{selectedProcedure.code} &middot; {selectedProcedure.defaultDuration}min</div>
                  </div>
                  <div>
                    <div className="text-gray-500">Date & Time</div>
                    <div className="font-semibold text-navy text-lg">
                      {new Date(selectedDate + "T12:00:00").toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" })}
                    </div>
                    <div className="text-gray-500">{formatTime(selectedSlot.startTime)} - {formatTime(selectedSlot.endTime)}</div>
                  </div>
                  <div>
                    <div className="text-gray-500">Chair</div>
                    <div className="font-semibold text-navy text-lg">{selectedSlot.operatoryName}</div>
                    <div className="font-bold text-teal text-lg">${selectedProcedure.productionValue}</div>
                  </div>
                </div>
              </div>

              <textarea value={notes} onChange={(e) => setNotes(e.target.value)}
                placeholder="Notes (optional)..." rows={2}
                className="w-full px-4 py-3 rounded-lg border border-gray-300 text-sm resize-none mb-4" />

              <div className="flex gap-3">
                <button onClick={() => setStep(3)}
                  className="flex-1 py-3 border border-gray-300 rounded-lg font-medium text-gray-700 hover:bg-gray-50">
                  Change Slot
                </button>
                <button onClick={bookAppointment} disabled={saving}
                  className="flex-1 py-3 bg-teal text-white rounded-lg font-bold text-lg hover:opacity-90 disabled:opacity-50">
                  {saving ? "Booking..." : "Confirm Booking"}
                </button>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}

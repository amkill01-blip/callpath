"use client";

import { useSession } from "next-auth/react";
import { useState, useEffect } from "react";
import Sidebar from "@/components/Sidebar";

interface OutboundCallData {
  calls: any[];
  todayTotal: number;
  todayTarget: number;
  todayScheduled: number;
  conversionRate: number;
}

interface PriorityPatient {
  id: string;
  firstName: string;
  lastName: string;
  phone: string;
  email: string;
  insuranceCarrier: string;
  cancelCount: number;
  lastVisitDate: string | null;
  lastVisitProcedure: string | null;
  pastProduction: number;
  score: number;
  reasons: string[];
  suggestedCallType: string;
}

const CALL_TYPES = [
  { value: "confirmation", label: "Confirmation", icon: "check", color: "bg-amber-100 text-amber-700" },
  { value: "recall", label: "Recall Reminder", icon: "calendar", color: "bg-blue-100 text-blue-700" },
  { value: "reactivation", label: "Reactivation", icon: "refresh", color: "bg-purple-100 text-purple-700" },
  { value: "treatment_followup", label: "Treatment Follow-up", icon: "clipboard", color: "bg-teal-light text-teal" },
];

const RESULTS = [
  { value: "scheduled", label: "Appointment Scheduled" },
  { value: "confirmed", label: "Confirmed" },
  { value: "no_answer", label: "No Answer" },
  { value: "left_message", label: "Left Message" },
  { value: "declined", label: "Declined" },
  { value: "rescheduled", label: "Rescheduled" },
  { value: "wrong_number", label: "Wrong Number" },
];

const CALL_TYPE_COLORS: Record<string, string> = {
  recall: "bg-blue-100 text-blue-700",
  reactivation: "bg-purple-100 text-purple-700",
  treatment_followup: "bg-teal-light text-teal",
  confirmation: "bg-amber-100 text-amber-700",
};

export default function OutboundPage() {
  const { data: session } = useSession();
  const [data, setData] = useState<OutboundCallData | null>(null);
  const [loading, setLoading] = useState(true);
  const [showLog, setShowLog] = useState(false);
  const [logSaving, setLogSaving] = useState(false);
  const [activeTab, setActiveTab] = useState<"calls" | "priority">("priority");
  const [priorityFilter, setPriorityFilter] = useState<string>("");

  // Priority patients
  const [priorityPatients, setPriorityPatients] = useState<PriorityPatient[]>([]);
  const [priorityTotal, setPriorityTotal] = useState(0);
  const [priorityLoading, setPriorityLoading] = useState(true);

  // Log form
  const [logType, setLogType] = useState("confirmation");
  const [logResult, setLogResult] = useState("");
  const [logPatientSearch, setLogPatientSearch] = useState("");
  const [logPatientResults, setLogPatientResults] = useState<any[]>([]);
  const [logPatientId, setLogPatientId] = useState("");
  const [logPatientName, setLogPatientName] = useState("");
  const [logNotes, setLogNotes] = useState("");
  const [logDuration, setLogDuration] = useState(0);
  const [callTimer, setCallTimer] = useState(0);
  const [timerRunning, setTimerRunning] = useState(false);

  useEffect(() => {
    loadData();
    loadPriorityPatients();
  }, []);

  useEffect(() => {
    loadPriorityPatients();
  }, [priorityFilter]);

  useEffect(() => {
    let interval: any;
    if (timerRunning) {
      interval = setInterval(() => setCallTimer(t => t + 1), 1000);
    }
    return () => { if (interval) clearInterval(interval); };
  }, [timerRunning]);

  async function loadData() {
    setLoading(true);
    try {
      const res = await fetch("/api/outbound-calls");
      const d = await res.json();
      setData(d);
    } catch (e) { console.error(e); }
    setLoading(false);
  }

  async function loadPriorityPatients() {
    setPriorityLoading(true);
    try {
      const url = priorityFilter
        ? `/api/patient-priority?type=${priorityFilter}&limit=30`
        : "/api/patient-priority?limit=30";
      const res = await fetch(url);
      const d = await res.json();
      setPriorityPatients(d.patients || []);
      setPriorityTotal(d.total || 0);
    } catch (e) { console.error(e); }
    setPriorityLoading(false);
  }

  async function searchPatient(q: string) {
    setLogPatientSearch(q);
    if (q.length < 2) { setLogPatientResults([]); return; }
    const res = await fetch(`/api/patients/search?q=${encodeURIComponent(q)}`);
    setLogPatientResults(await res.json());
  }

  function selectPatient(p: any) {
    setLogPatientId(p.id);
    setLogPatientName(`${p.firstName} ${p.lastName}`);
    setLogPatientSearch(`${p.firstName} ${p.lastName}`);
    setLogPatientResults([]);
  }

  function startCallForPatient(patient: PriorityPatient) {
    setLogType(patient.suggestedCallType);
    setLogPatientId(patient.id);
    setLogPatientName(`${patient.firstName} ${patient.lastName}`);
    setLogPatientSearch(`${patient.firstName} ${patient.lastName}`);
    setShowLog(true);
    setTimerRunning(true);
  }

  async function saveCall() {
    if (!logResult) return;
    setLogSaving(true);
    try {
      await fetch("/api/outbound-calls", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          callType: logType,
          result: logResult,
          patientId: logPatientId || null,
          duration: callTimer || logDuration,
          notes: logNotes,
        }),
      });
      setShowLog(false);
      setLogResult("");
      setLogPatientId("");
      setLogPatientName("");
      setLogPatientSearch("");
      setLogNotes("");
      setCallTimer(0);
      setTimerRunning(false);
      loadData();
      loadPriorityPatients();
    } catch (e) { console.error(e); }
    setLogSaving(false);
  }

  if (!session) return null;

  const progressPct = data ? Math.min(100, Math.round((data.todayTotal / data.todayTarget) * 100)) : 0;

  return (
    <div className="flex h-screen">
      <Sidebar />
      <main className="flex-1 bg-gray-50 overflow-auto">
        <div className="p-8">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h1 className="text-3xl font-bold text-navy">Outbound Calls</h1>
              <p className="text-gray-500 mt-1">Track confirmations, recalls, reactivations, and treatment follow-ups</p>
            </div>
            <button onClick={() => { setShowLog(true); setTimerRunning(true); }}
              className="px-6 py-3 bg-teal text-white rounded-lg font-bold text-lg hover:opacity-90">
              + Log Call
            </button>
          </div>

          {loading ? (
            <div className="text-gray-400 text-center py-20">Loading...</div>
          ) : data ? (
            <>
              {/* Progress toward daily target */}
              <div className={`rounded-2xl p-6 mb-6 ${progressPct >= 100 ? "bg-emerald-50 border-2 border-emerald-200" : "bg-white border"}`}>
                <div className="flex items-center justify-between mb-3">
                  <div>
                    <div className="text-sm text-gray-500">Daily Call Target</div>
                    <div className="text-3xl font-bold text-navy">
                      {data.todayTotal} / {data.todayTarget}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-sm text-gray-500">Resulted in Appointment</div>
                    <div className="text-3xl font-bold text-teal">{data.todayScheduled}</div>
                    <div className="text-sm text-gray-500">
                      Conversion: <span className="font-bold text-navy">{data.conversionRate}%</span>
                    </div>
                  </div>
                </div>
                <div className="h-4 bg-gray-100 rounded-full overflow-hidden">
                  <div className={`h-full rounded-full transition-all ${progressPct >= 100 ? "bg-emerald-500" : progressPct >= 50 ? "bg-teal" : "bg-amber-500"}`}
                    style={{ width: `${progressPct}%` }} />
                </div>
                {progressPct >= 100 && (
                  <div className="mt-2 text-sm font-medium text-emerald-600">Target reached! Great work!</div>
                )}
              </div>

              {/* Call type quick buttons */}
              <div className="grid grid-cols-4 gap-4 mb-6">
                {CALL_TYPES.map(ct => {
                  const count = data.calls.filter((c: any) => c.callType === ct.value).length;
                  return (
                    <button key={ct.value} onClick={() => { setLogType(ct.value); setShowLog(true); setTimerRunning(true); }}
                      className="bg-white rounded-xl p-4 shadow-sm border hover:shadow-md transition text-left">
                      <div className={`text-xs font-medium px-2 py-0.5 rounded-full inline-block mb-2 ${ct.color}`}>
                        {ct.label}
                      </div>
                      <div className="text-2xl font-bold text-navy">{count}</div>
                      <div className="text-xs text-gray-400">calls today</div>
                    </button>
                  );
                })}
              </div>

              {/* Tab switcher */}
              <div className="flex gap-1 mb-4 bg-gray-100 rounded-lg p-1 w-fit">
                <button onClick={() => setActiveTab("priority")}
                  className={`px-4 py-2 rounded-md text-sm font-medium transition ${activeTab === "priority" ? "bg-white shadow-sm text-navy" : "text-gray-500 hover:text-gray-700"}`}>
                  Who to Call Next
                </button>
                <button onClick={() => setActiveTab("calls")}
                  className={`px-4 py-2 rounded-md text-sm font-medium transition ${activeTab === "calls" ? "bg-white shadow-sm text-navy" : "text-gray-500 hover:text-gray-700"}`}>
                  Today&apos;s Call Log
                </button>
              </div>

              {activeTab === "priority" ? (
                /* Priority Patient List */
                <div className="bg-white rounded-xl shadow-sm border overflow-hidden">
                  <div className="px-5 py-3 border-b bg-gray-50 flex items-center justify-between">
                    <div>
                      <h2 className="font-semibold text-navy">Priority Call List</h2>
                      <p className="text-xs text-gray-400">AI-ranked by treatment value, visit recency, and insurance urgency</p>
                    </div>
                    <div className="flex gap-2">
                      <button onClick={() => setPriorityFilter("")}
                        className={`px-3 py-1.5 rounded-full text-xs font-medium transition ${!priorityFilter ? "bg-navy text-white" : "bg-gray-100 text-gray-600 hover:bg-gray-200"}`}>
                        All ({priorityTotal})
                      </button>
                      <button onClick={() => setPriorityFilter("recall")}
                        className={`px-3 py-1.5 rounded-full text-xs font-medium transition ${priorityFilter === "recall" ? "bg-blue-600 text-white" : "bg-blue-50 text-blue-700 hover:bg-blue-100"}`}>
                        Recall
                      </button>
                      <button onClick={() => setPriorityFilter("reactivation")}
                        className={`px-3 py-1.5 rounded-full text-xs font-medium transition ${priorityFilter === "reactivation" ? "bg-purple-600 text-white" : "bg-purple-50 text-purple-700 hover:bg-purple-100"}`}>
                        Reactivation
                      </button>
                      <button onClick={() => setPriorityFilter("treatment_followup")}
                        className={`px-3 py-1.5 rounded-full text-xs font-medium transition ${priorityFilter === "treatment_followup" ? "bg-teal text-white" : "bg-teal-light text-teal hover:bg-teal/20"}`}>
                        Treatment F/U
                      </button>
                    </div>
                  </div>

                  {priorityLoading ? (
                    <div className="text-center py-12 text-gray-400">Loading priority list...</div>
                  ) : priorityPatients.length > 0 ? (
                    <div className="divide-y">
                      {priorityPatients.map((patient, idx) => (
                        <div key={patient.id} className="px-5 py-4 hover:bg-gray-50 flex items-center gap-4">
                          {/* Rank */}
                          <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold ${
                            idx < 3 ? "bg-amber-100 text-amber-700" : "bg-gray-100 text-gray-500"
                          }`}>
                            {idx + 1}
                          </div>

                          {/* Patient Info */}
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="font-semibold text-navy">
                                {patient.firstName} {patient.lastName}
                              </span>
                              <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${CALL_TYPE_COLORS[patient.suggestedCallType] || "bg-gray-100"}`}>
                                {patient.suggestedCallType.replace(/_/g, " ")}
                              </span>
                              {patient.cancelCount >= 2 && (
                                <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-600">
                                  {patient.cancelCount} cancels
                                </span>
                              )}
                            </div>
                            <div className="flex items-center gap-3 mt-1 text-xs text-gray-500">
                              {patient.phone && <span>{patient.phone}</span>}
                              {patient.lastVisitDate && (
                                <span>Last visit: {new Date(patient.lastVisitDate + "T12:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}</span>
                              )}
                              {patient.insuranceCarrier && <span>{patient.insuranceCarrier}</span>}
                              {patient.pastProduction > 0 && (
                                <span className="font-medium text-navy">${patient.pastProduction.toLocaleString()} history</span>
                              )}
                            </div>
                            {/* Reasons */}
                            <div className="flex flex-wrap gap-1 mt-1">
                              {patient.reasons.map((r, i) => (
                                <span key={i} className="text-xs text-gray-400 italic">{r}</span>
                              ))}
                            </div>
                          </div>

                          {/* Score & Actions */}
                          <div className="text-right flex items-center gap-3">
                            <div>
                              <div className="text-lg font-bold text-navy">{patient.score}</div>
                              <div className="text-xs text-gray-400">priority</div>
                            </div>
                            <div className="flex gap-2">
                              {patient.phone && (
                                <a href={`tel:${patient.phone}`}
                                  className="px-3 py-2 bg-gray-100 text-gray-700 rounded-lg text-sm font-medium hover:bg-gray-200">
                                  Dial
                                </a>
                              )}
                              <button onClick={() => startCallForPatient(patient)}
                                className="px-3 py-2 bg-teal text-white rounded-lg text-sm font-medium hover:opacity-90">
                                Log Call
                              </button>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="text-center py-12 text-gray-400">
                      {priorityFilter
                        ? `No ${priorityFilter.replace(/_/g, " ")} patients to call right now.`
                        : "All patients are currently scheduled. Great job!"}
                    </div>
                  )}
                </div>
              ) : (
                /* Call log table */
                <div className="bg-white rounded-xl shadow-sm border overflow-hidden">
                  <div className="px-5 py-3 border-b bg-gray-50">
                    <h2 className="font-semibold text-navy">Today&apos;s Call Log</h2>
                  </div>
                  {data.calls.length > 0 ? (
                    <table className="w-full">
                      <thead>
                        <tr className="text-left text-sm text-gray-500 border-b">
                          <th className="px-5 py-2 font-medium">Time</th>
                          <th className="px-5 py-2 font-medium">Type</th>
                          <th className="px-5 py-2 font-medium">Patient</th>
                          <th className="px-5 py-2 font-medium">Result</th>
                          <th className="px-5 py-2 font-medium">Staff</th>
                          <th className="px-5 py-2 font-medium text-right">Duration</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y">
                        {data.calls.map((call: any) => (
                          <tr key={call.id} className="hover:bg-gray-50">
                            <td className="px-5 py-3 text-sm">
                              {new Date(call.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                            </td>
                            <td className="px-5 py-3 text-sm">
                              <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                                CALL_TYPES.find(t => t.value === call.callType)?.color || "bg-gray-100"
                              }`}>
                                {CALL_TYPES.find(t => t.value === call.callType)?.label || call.callType}
                              </span>
                            </td>
                            <td className="px-5 py-3 text-sm font-medium">
                              {call.patient ? `${call.patient.firstName} ${call.patient.lastName}` : "—"}
                            </td>
                            <td className="px-5 py-3 text-sm">
                              <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                                call.result === "scheduled" ? "bg-emerald-100 text-emerald-700" :
                                call.result === "confirmed" ? "bg-teal-light text-teal" :
                                call.result === "no_answer" ? "bg-gray-100 text-gray-600" :
                                "bg-gray-100 text-gray-600"
                              }`}>
                                {call.result.replace(/_/g, " ")}
                              </span>
                            </td>
                            <td className="px-5 py-3 text-sm text-gray-500">{call.user?.name}</td>
                            <td className="px-5 py-3 text-sm text-right text-gray-500">
                              {call.duration > 0 ? `${Math.floor(call.duration / 60)}:${(call.duration % 60).toString().padStart(2, "0")}` : "—"}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  ) : (
                    <div className="text-center py-12 text-gray-400">
                      No outbound calls yet today. Start calling!
                    </div>
                  )}
                </div>
              )}
            </>
          ) : null}
        </div>

        {/* Log Call Modal */}
        {showLog && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
            <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg p-6 m-4">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-2xl font-bold text-navy">Log Outbound Call</h2>
                {timerRunning && (
                  <div className="text-lg font-mono font-bold text-teal bg-teal-light px-3 py-1 rounded-lg">
                    {Math.floor(callTimer / 60)}:{(callTimer % 60).toString().padStart(2, "0")}
                  </div>
                )}
              </div>

              <div className="space-y-4">
                {/* Call Type */}
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">Call Type</label>
                  <div className="grid grid-cols-2 gap-2">
                    {CALL_TYPES.map(ct => (
                      <button key={ct.value} onClick={() => setLogType(ct.value)}
                        className={`px-3 py-2 rounded-lg text-sm font-medium border transition ${
                          logType === ct.value ? "bg-teal text-white border-teal" : "bg-white text-gray-700 border-gray-300 hover:border-teal"
                        }`}>{ct.label}</button>
                    ))}
                  </div>
                </div>

                {/* Patient */}
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">Patient</label>
                  <input type="text" value={logPatientSearch} onChange={(e) => searchPatient(e.target.value)}
                    placeholder="Search patient..." className="w-full px-4 py-3 rounded-lg border border-gray-300" />
                  {logPatientResults.length > 0 && (
                    <div className="mt-1 border rounded-lg divide-y max-h-32 overflow-auto">
                      {logPatientResults.map((p: any) => (
                        <button key={p.id} onClick={() => selectPatient(p)}
                          className="w-full text-left px-3 py-2 hover:bg-teal-light text-sm">
                          {p.firstName} {p.lastName} <span className="text-gray-400 ml-2">{p.phone}</span>
                        </button>
                      ))}
                    </div>
                  )}
                  {logPatientName && (
                    <div className="mt-1 text-sm text-teal font-medium">Selected: {logPatientName}</div>
                  )}
                </div>

                {/* Result */}
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">Result *</label>
                  <div className="grid grid-cols-2 gap-2">
                    {RESULTS.map(r => (
                      <button key={r.value} onClick={() => setLogResult(r.value)}
                        className={`px-3 py-2 rounded-lg text-sm font-medium border transition ${
                          logResult === r.value ? "bg-teal text-white border-teal" : "bg-white text-gray-700 border-gray-300 hover:border-teal"
                        }`}>{r.label}</button>
                    ))}
                  </div>
                </div>

                {/* Notes */}
                <textarea value={logNotes} onChange={(e) => setLogNotes(e.target.value)}
                  placeholder="Notes..." rows={2}
                  className="w-full px-4 py-3 rounded-lg border border-gray-300 text-sm resize-none" />
              </div>

              <div className="flex gap-3 mt-6">
                <button onClick={() => { setShowLog(false); setTimerRunning(false); setCallTimer(0); }}
                  className="flex-1 py-3 border border-gray-300 rounded-lg font-medium text-gray-700 hover:bg-gray-50">
                  Cancel
                </button>
                <button onClick={saveCall} disabled={!logResult || logSaving}
                  className="flex-1 py-3 bg-teal text-white font-bold rounded-lg hover:opacity-90 disabled:opacity-50">
                  {logSaving ? "Saving..." : "Save Call"}
                </button>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

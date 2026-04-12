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

export default function OutboundPage() {
  const { data: session } = useSession();
  const [data, setData] = useState<OutboundCallData | null>(null);
  const [loading, setLoading] = useState(true);
  const [showLog, setShowLog] = useState(false);
  const [logSaving, setLogSaving] = useState(false);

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
  }, []);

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
      // Reset form
      setShowLog(false);
      setLogResult("");
      setLogPatientId("");
      setLogPatientName("");
      setLogPatientSearch("");
      setLogNotes("");
      setCallTimer(0);
      setTimerRunning(false);
      loadData();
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

              {/* Call log table */}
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

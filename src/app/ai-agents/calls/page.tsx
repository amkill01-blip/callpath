"use client";

import { useSession } from "next-auth/react";
import { useState, useEffect, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Sidebar from "@/components/Sidebar";
import Link from "next/link";

interface AICall {
  id: string;
  callerPhone: string;
  callerName: string;
  callType: string;
  status: string;
  outcome: string;
  sentiment: string;
  duration: number;
  appointmentBooked: boolean;
  transferred: boolean;
  transferReason: string;
  isNewPatient: boolean;
  productionValue: number;
  summary: string;
  transcript: string;
  confidenceScore: number;
  startedAt: string;
  aiAgent: { name: string };
  patient: { id: string; firstName: string; lastName: string } | null;
}

interface CallStats {
  totalCalls: number;
  appointmentsBooked: number;
  conversionRate: number;
  transferred: number;
  newPatients: number;
  totalProduction: number;
  avgDuration: number;
  byType: Record<string, number>;
  byOutcome: Record<string, number>;
  sentiment: { positive: number; neutral: number; negative: number };
}

const OUTCOME_COLORS: Record<string, string> = {
  appointment_booked: "bg-emerald-100 text-emerald-700",
  message_taken: "bg-blue-100 text-blue-700",
  transferred: "bg-amber-100 text-amber-700",
  info_provided: "bg-gray-100 text-gray-600",
  voicemail: "bg-purple-100 text-purple-700",
  abandoned: "bg-red-100 text-red-700",
};

const TYPE_COLORS: Record<string, string> = {
  new_patient: "bg-emerald-100 text-emerald-700",
  recall: "bg-blue-100 text-blue-700",
  inquiry: "bg-gray-100 text-gray-600",
  emergency: "bg-red-100 text-red-700",
  other: "bg-gray-100 text-gray-500",
};

function AICallsContent() {
  const { data: session } = useSession();
  const searchParams = useSearchParams();
  const agentId = searchParams.get("agentId") || "";

  const [calls, setCalls] = useState<AICall[]>([]);
  const [stats, setStats] = useState<CallStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [period, setPeriod] = useState("7");
  const [selectedCall, setSelectedCall] = useState<AICall | null>(null);

  useEffect(() => { loadCalls(); }, [period, agentId]);

  async function loadCalls() {
    setLoading(true);
    try {
      const params = new URLSearchParams({ period, limit: "100" });
      if (agentId) params.set("agentId", agentId);
      const res = await fetch(`/api/ai-calls?${params}`);
      const data = await res.json();
      setCalls(data.calls || []);
      setStats(data.stats || null);
    } catch (e) { console.error(e); }
    setLoading(false);
  }

  if (!session) return null;

  return (
    <div className="flex h-screen">
      <Sidebar />
      <main className="flex-1 bg-gray-50 overflow-auto">
        <div className="p-8">
          <div className="flex items-center justify-between mb-6">
            <div>
              <div className="flex items-center gap-3">
                <Link href="/ai-agents" className="text-gray-400 hover:text-gray-600 text-sm">&larr; AI Agents</Link>
              </div>
              <h1 className="text-3xl font-bold text-navy mt-1">AI Call Log</h1>
              <p className="text-gray-500 mt-1">All calls handled by your AI agents</p>
            </div>
            <div className="flex bg-white rounded-lg border overflow-hidden">
              {["7", "30", "90"].map(p => (
                <button key={p} onClick={() => setPeriod(p)}
                  className={`px-4 py-2 text-sm font-medium transition ${period === p ? "bg-teal text-white" : "text-gray-600 hover:bg-gray-50"}`}>
                  {p}d
                </button>
              ))}
            </div>
          </div>

          {loading ? (
            <div className="text-gray-400 text-center py-20">Loading calls...</div>
          ) : (
            <>
              {/* Stats overview */}
              {stats && (
                <div className="grid grid-cols-6 gap-4 mb-6">
                  <div className="bg-white rounded-xl p-4 shadow-sm border text-center">
                    <div className="text-2xl font-bold text-navy">{stats.totalCalls}</div>
                    <div className="text-xs text-gray-500">Total Calls</div>
                  </div>
                  <div className="bg-emerald-50 rounded-xl p-4 shadow-sm border border-emerald-200 text-center">
                    <div className="text-2xl font-bold text-emerald-700">{stats.appointmentsBooked}</div>
                    <div className="text-xs text-gray-500">Booked</div>
                    <div className="text-xs font-medium text-emerald-600">{stats.conversionRate}%</div>
                  </div>
                  <div className="bg-white rounded-xl p-4 shadow-sm border text-center">
                    <div className="text-2xl font-bold text-blue-700">{stats.newPatients}</div>
                    <div className="text-xs text-gray-500">New Patients</div>
                  </div>
                  <div className="bg-white rounded-xl p-4 shadow-sm border text-center">
                    <div className="text-2xl font-bold text-amber-700">{stats.transferred}</div>
                    <div className="text-xs text-gray-500">Transferred</div>
                  </div>
                  <div className="bg-white rounded-xl p-4 shadow-sm border text-center">
                    <div className="text-2xl font-bold text-navy">
                      {Math.floor(stats.avgDuration / 60)}:{(stats.avgDuration % 60).toString().padStart(2, "0")}
                    </div>
                    <div className="text-xs text-gray-500">Avg Duration</div>
                  </div>
                  <div className="bg-teal-light rounded-xl p-4 shadow-sm border text-center">
                    <div className="text-2xl font-bold text-teal">${stats.totalProduction.toLocaleString()}</div>
                    <div className="text-xs text-gray-500">Production</div>
                  </div>
                </div>
              )}

              {/* Outcome breakdown */}
              {stats && stats.totalCalls > 0 && (
                <div className="grid grid-cols-2 gap-4 mb-6">
                  <div className="bg-white rounded-xl p-5 shadow-sm border">
                    <h3 className="text-sm font-semibold text-navy mb-3">By Call Type</h3>
                    <div className="space-y-2">
                      {Object.entries(stats.byType).filter(([, v]) => v > 0).map(([type, count]) => (
                        <div key={type} className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${TYPE_COLORS[type] || "bg-gray-100"}`}>
                              {type.replace(/_/g, " ")}
                            </span>
                          </div>
                          <div className="flex items-center gap-2">
                            <div className="w-24 h-2 bg-gray-100 rounded-full overflow-hidden">
                              <div className="h-full bg-navy rounded-full" style={{ width: `${(count / stats.totalCalls) * 100}%` }} />
                            </div>
                            <span className="text-sm font-medium w-8 text-right">{count}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                  <div className="bg-white rounded-xl p-5 shadow-sm border">
                    <h3 className="text-sm font-semibold text-navy mb-3">By Outcome</h3>
                    <div className="space-y-2">
                      {Object.entries(stats.byOutcome).filter(([, v]) => v > 0).map(([outcome, count]) => (
                        <div key={outcome} className="flex items-center justify-between">
                          <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${OUTCOME_COLORS[outcome] || "bg-gray-100"}`}>
                            {outcome.replace(/_/g, " ")}
                          </span>
                          <div className="flex items-center gap-2">
                            <div className="w-24 h-2 bg-gray-100 rounded-full overflow-hidden">
                              <div className="h-full bg-teal rounded-full" style={{ width: `${(count / stats.totalCalls) * 100}%` }} />
                            </div>
                            <span className="text-sm font-medium w-8 text-right">{count}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* Call list */}
              <div className="bg-white rounded-xl shadow-sm border overflow-hidden">
                <div className="px-5 py-3 border-b bg-gray-50">
                  <h2 className="font-semibold text-navy">Call History</h2>
                </div>
                {calls.length > 0 ? (
                  <table className="w-full">
                    <thead>
                      <tr className="text-left text-sm text-gray-500 border-b">
                        <th className="px-4 py-2 font-medium">Time</th>
                        <th className="px-4 py-2 font-medium">Caller</th>
                        <th className="px-4 py-2 font-medium">Type</th>
                        <th className="px-4 py-2 font-medium">Outcome</th>
                        <th className="px-4 py-2 font-medium">Sentiment</th>
                        <th className="px-4 py-2 font-medium text-right">Duration</th>
                        <th className="px-4 py-2 font-medium text-right">Production</th>
                        <th className="px-4 py-2 font-medium">Agent</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {calls.map(call => (
                        <tr key={call.id} className="hover:bg-gray-50 cursor-pointer" onClick={() => setSelectedCall(call)}>
                          <td className="px-4 py-3 text-sm">
                            {new Date(call.startedAt).toLocaleString([], {
                              month: "short", day: "numeric",
                              hour: "2-digit", minute: "2-digit",
                            })}
                          </td>
                          <td className="px-4 py-3 text-sm">
                            <div className="font-medium">{call.callerName || call.callerPhone || "Unknown"}</div>
                            {call.isNewPatient && (
                              <span className="text-xs bg-emerald-100 text-emerald-700 px-1.5 py-0.5 rounded-full">New</span>
                            )}
                          </td>
                          <td className="px-4 py-3 text-sm">
                            <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${TYPE_COLORS[call.callType] || "bg-gray-100"}`}>
                              {call.callType.replace(/_/g, " ")}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-sm">
                            <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${OUTCOME_COLORS[call.outcome] || "bg-gray-100"}`}>
                              {call.outcome.replace(/_/g, " ")}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-sm">
                            <span className={`text-xs ${
                              call.sentiment === "positive" ? "text-emerald-600" :
                              call.sentiment === "negative" ? "text-red-600" : "text-gray-400"
                            }`}>
                              {call.sentiment === "positive" ? "+" : call.sentiment === "negative" ? "-" : "~"} {call.sentiment || "—"}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-sm text-right text-gray-500">
                            {Math.floor(call.duration / 60)}:{(call.duration % 60).toString().padStart(2, "0")}
                          </td>
                          <td className="px-4 py-3 text-sm text-right font-medium">
                            {call.productionValue > 0 ? `$${call.productionValue}` : "—"}
                          </td>
                          <td className="px-4 py-3 text-sm text-gray-500">{call.aiAgent?.name}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ) : (
                  <div className="text-center py-12 text-gray-400">
                    No AI calls recorded yet. Calls will appear here once your AI agent starts handling them.
                  </div>
                )}
              </div>
            </>
          )}
        </div>

        {/* Call detail modal */}
        {selectedCall && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
            <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl p-6 m-4 max-h-[80vh] overflow-auto">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-2xl font-bold text-navy">Call Details</h2>
                <button onClick={() => setSelectedCall(null)} className="text-gray-400 hover:text-gray-600 text-2xl">&times;</button>
              </div>

              <div className="grid grid-cols-3 gap-4 mb-4">
                <div>
                  <div className="text-xs text-gray-500">Caller</div>
                  <div className="font-medium">{selectedCall.callerName || selectedCall.callerPhone || "Unknown"}</div>
                </div>
                <div>
                  <div className="text-xs text-gray-500">Type</div>
                  <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${TYPE_COLORS[selectedCall.callType] || "bg-gray-100"}`}>
                    {selectedCall.callType.replace(/_/g, " ")}
                  </span>
                </div>
                <div>
                  <div className="text-xs text-gray-500">Outcome</div>
                  <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${OUTCOME_COLORS[selectedCall.outcome] || "bg-gray-100"}`}>
                    {selectedCall.outcome.replace(/_/g, " ")}
                  </span>
                </div>
                <div>
                  <div className="text-xs text-gray-500">Duration</div>
                  <div className="font-medium">{Math.floor(selectedCall.duration / 60)}:{(selectedCall.duration % 60).toString().padStart(2, "0")}</div>
                </div>
                <div>
                  <div className="text-xs text-gray-500">AI Confidence</div>
                  <div className={`font-medium ${selectedCall.confidenceScore >= 0.8 ? "text-emerald-600" : selectedCall.confidenceScore >= 0.5 ? "text-amber-600" : "text-red-600"}`}>
                    {Math.round(selectedCall.confidenceScore * 100)}%
                  </div>
                </div>
                <div>
                  <div className="text-xs text-gray-500">Production</div>
                  <div className="font-medium">{selectedCall.productionValue > 0 ? `$${selectedCall.productionValue}` : "—"}</div>
                </div>
              </div>

              {selectedCall.transferred && (
                <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 mb-4">
                  <div className="text-sm font-medium text-amber-700">
                    Transferred — {selectedCall.transferReason.replace(/_/g, " ")}
                  </div>
                </div>
              )}

              {selectedCall.summary && (
                <div className="mb-4">
                  <div className="text-sm font-semibold text-gray-700 mb-1">AI Summary</div>
                  <div className="bg-gray-50 rounded-lg p-3 text-sm text-gray-600">{selectedCall.summary}</div>
                </div>
              )}

              {selectedCall.transcript && (
                <div>
                  <div className="text-sm font-semibold text-gray-700 mb-1">Transcript</div>
                  <div className="bg-gray-50 rounded-lg p-3 text-sm text-gray-600 whitespace-pre-wrap max-h-60 overflow-auto">
                    {selectedCall.transcript}
                  </div>
                </div>
              )}

              <div className="mt-6">
                <button onClick={() => setSelectedCall(null)}
                  className="w-full py-3 border border-gray-300 rounded-lg font-medium text-gray-700 hover:bg-gray-50">
                  Close
                </button>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

export default function AICallsPage() {
  return (
    <Suspense fallback={<div className="flex h-screen items-center justify-center text-gray-400">Loading...</div>}>
      <AICallsContent />
    </Suspense>
  );
}

"use client";

import { useSession } from "next-auth/react";
import { useEffect, useState } from "react";
import Sidebar from "@/components/Sidebar";
import { CALL_TYPES } from "@/lib/scripts";

function StatCard({
  label,
  value,
  sub,
  color = "text-navy",
}: {
  label: string;
  value: string | number;
  sub?: string;
  color?: string;
}) {
  return (
    <div className="bg-white rounded-xl p-5 shadow-sm border border-gray-100">
      <div className="text-sm text-gray-500 mb-1">{label}</div>
      <div className={`text-3xl font-bold ${color}`}>{value}</div>
      {sub && <div className="text-sm text-gray-400 mt-1">{sub}</div>}
    </div>
  );
}

export default function DashboardPage() {
  const { data: session } = useSession();
  const [stats, setStats] = useState<any>(null);
  const [forecast, setForecast] = useState<any>(null);
  const [sameDayData, setSameDayData] = useState<any>(null);
  const [aiStats, setAiStats] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      fetch("/api/dashboard").then(r => r.json()),
      fetch("/api/production-forecast").then(r => r.json()),
      fetch("/api/same-day-treatment").then(r => r.json()),
      fetch("/api/ai-calls?period=30").then(r => r.json()).catch(() => null),
    ]).then(([statsData, forecastData, sdData, aiData]) => {
      setStats(statsData);
      setForecast(forecastData);
      setSameDayData(sdData);
      setAiStats(aiData?.stats || null);
      setLoading(false);
    }).catch(() => setLoading(false));
  }, []);

  if (!session) return null;

  const callTypeMap: Record<string, string> = {};
  CALL_TYPES.forEach((ct) => {
    callTypeMap[ct.id] = ct.name;
  });

  return (
    <div className="flex h-screen">
      <Sidebar />
      <main className="flex-1 bg-gray-50 overflow-auto">
        <div className="p-8">
          <div className="mb-8">
            <h1 className="text-3xl font-bold text-navy">Dashboard</h1>
            <p className="text-gray-500 mt-1">
              {(session.user as any)?.practiceName} — Overview
            </p>
          </div>

          {loading ? (
            <div className="text-gray-400 text-center py-20">
              Loading dashboard...
            </div>
          ) : stats ? (
            <>
              {/* Today's Stats */}
              <h2 className="text-lg font-semibold text-navy mb-3">Today</h2>
              <div className="grid grid-cols-4 gap-4 mb-8">
                <StatCard label="Total Calls" value={stats.today.total} />
                <StatCard
                  label="Appointments Booked"
                  value={stats.today.booked}
                  color="text-teal"
                />
                <StatCard
                  label="Conversion Rate"
                  value={`${stats.today.conversionRate}%`}
                  color={
                    stats.today.conversionRate >= 50
                      ? "text-emerald-600"
                      : stats.today.conversionRate >= 25
                      ? "text-amber-600"
                      : "text-red-600"
                  }
                />
                <StatCard
                  label="Callbacks Needed"
                  value={
                    (stats.today.outcomes?.callback_needed || 0) +
                    (stats.today.outcomes?.no_action || 0)
                  }
                  color="text-orange-600"
                />
              </div>

              {/* Week Stats */}
              <h2 className="text-lg font-semibold text-navy mb-3">
                This Week
              </h2>
              <div className="grid grid-cols-3 gap-4 mb-8">
                <StatCard label="Total Calls" value={stats.week.total} />
                <StatCard
                  label="Appointments Booked"
                  value={stats.week.booked}
                  color="text-teal"
                />
                <StatCard
                  label="Conversion Rate"
                  value={`${stats.week.conversionRate}%`}
                />
              </div>

              {/* Production Forecast */}
              {forecast && (
                <>
                  <h2 className="text-lg font-semibold text-navy mb-3">
                    Weekly Production Forecast
                  </h2>
                  <div className={`rounded-xl p-5 mb-4 border-2 ${
                    forecast.weekly.percentOfTarget >= 85 ? "bg-emerald-50 border-emerald-200" :
                    forecast.weekly.percentOfTarget >= 60 ? "bg-amber-50 border-amber-200" :
                    "bg-red-50 border-red-200"
                  }`}>
                    <div className="flex items-center justify-between mb-3">
                      <div>
                        <div className="text-3xl font-bold text-navy">
                          ${forecast.weekly.scheduled.toLocaleString()}
                        </div>
                        <div className="text-sm text-gray-500">
                          of ${forecast.weekly.target.toLocaleString()} target
                        </div>
                      </div>
                      <div className={`text-4xl font-bold ${
                        forecast.weekly.percentOfTarget >= 85 ? "text-emerald-600" :
                        forecast.weekly.percentOfTarget >= 60 ? "text-amber-600" : "text-red-600"
                      }`}>
                        {forecast.weekly.percentOfTarget}%
                      </div>
                    </div>
                    {forecast.weekly.gap > 0 && (
                      <div className="text-sm text-red-600 font-medium">
                        Need ${forecast.weekly.gap.toLocaleString()} more to hit target
                      </div>
                    )}
                  </div>
                  <div className="grid grid-cols-5 gap-3 mb-8">
                    {forecast.daily.map((d: any) => (
                      <div key={d.date} className="bg-white rounded-xl p-4 shadow-sm border border-gray-100 text-center">
                        <div className="text-sm font-medium text-gray-500">{d.dayName}</div>
                        <div className="text-xl font-bold text-navy mt-1">${d.scheduled.toLocaleString()}</div>
                        <div className="text-xs text-gray-400">{d.appointmentCount} appts &middot; {d.anchors} anchors</div>
                        <div className="mt-2 h-2 bg-gray-100 rounded-full overflow-hidden">
                          <div className={`h-full rounded-full ${
                            d.scheduled >= d.target ? "bg-emerald-500" : d.scheduled >= d.target * 0.6 ? "bg-amber-500" : "bg-red-400"
                          }`} style={{ width: `${Math.min(100, Math.round((d.scheduled / d.target) * 100))}%` }} />
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              )}

              {/* New Patient Funnel & Revenue Per Call */}
              {forecast && (
                <div className="grid grid-cols-2 gap-4 mb-8">
                  <div className="bg-white rounded-xl p-5 shadow-sm border border-gray-100">
                    <h3 className="text-sm font-semibold text-navy mb-3">New Patient Funnel (30 Days)</h3>
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-sm text-gray-600">Calls</span>
                        <span className="text-lg font-bold text-navy">{forecast.newPatientFunnel.calls}</span>
                      </div>
                      <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
                        <div className="h-full bg-navy rounded-full" style={{ width: "100%" }} />
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-sm text-gray-600">Booked</span>
                        <span className="text-lg font-bold text-teal">{forecast.newPatientFunnel.booked}</span>
                      </div>
                      <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
                        <div className="h-full bg-teal rounded-full" style={{ width: `${forecast.newPatientFunnel.callToBookRate}%` }} />
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-sm text-gray-600">Showed Up</span>
                        <span className="text-lg font-bold text-emerald-600">{forecast.newPatientFunnel.showed}</span>
                      </div>
                      <div className="text-xs text-gray-400 mt-2">
                        Call-to-Book Rate: <span className="font-bold text-navy">{forecast.newPatientFunnel.callToBookRate}%</span>
                      </div>
                    </div>
                  </div>
                  <div className="bg-white rounded-xl p-5 shadow-sm border border-gray-100">
                    <h3 className="text-sm font-semibold text-navy mb-3">Revenue Per Call (30 Days)</h3>
                    <div className="text-4xl font-bold text-teal mb-2">
                      ${forecast.revenuePerCall.avgPerCall.toLocaleString()}
                    </div>
                    <div className="text-sm text-gray-500 mb-4">average production per call</div>
                    <div className="space-y-2 text-sm">
                      <div className="flex justify-between">
                        <span className="text-gray-500">Total calls</span>
                        <span className="font-medium">{forecast.revenuePerCall.totalCalls}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-500">Resulted in booking</span>
                        <span className="font-medium text-teal">{forecast.revenuePerCall.bookedCalls}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-500">Total production linked</span>
                        <span className="font-bold text-navy">${forecast.revenuePerCall.totalProduction.toLocaleString()}</span>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* AI Phone Agent Performance */}
              {aiStats && aiStats.totalCalls > 0 && (
                <>
                  <h2 className="text-lg font-semibold text-navy mb-3">
                    AI Phone Agent (30 Days)
                  </h2>
                  <div className="grid grid-cols-5 gap-4 mb-8">
                    <div className="bg-white rounded-xl p-5 shadow-sm border border-gray-100">
                      <div className="text-sm text-gray-500 mb-1">AI Calls Handled</div>
                      <div className="text-3xl font-bold text-navy">{aiStats.totalCalls}</div>
                      <div className="text-xs text-gray-400">auto-answered</div>
                    </div>
                    <div className="bg-emerald-50 rounded-xl p-5 shadow-sm border-2 border-emerald-200">
                      <div className="text-sm text-gray-500 mb-1">AI Bookings</div>
                      <div className="text-3xl font-bold text-emerald-700">{aiStats.appointmentsBooked}</div>
                      <div className="text-xs text-emerald-600 font-medium">{aiStats.conversionRate}% conversion</div>
                    </div>
                    <div className="bg-blue-50 rounded-xl p-5 shadow-sm border border-blue-200">
                      <div className="text-sm text-gray-500 mb-1">New Patients</div>
                      <div className="text-3xl font-bold text-blue-700">{aiStats.newPatients}</div>
                      <div className="text-xs text-gray-400">captured by AI</div>
                    </div>
                    <div className="bg-amber-50 rounded-xl p-5 shadow-sm border border-amber-200">
                      <div className="text-sm text-gray-500 mb-1">Transferred</div>
                      <div className="text-3xl font-bold text-amber-700">{aiStats.transferred}</div>
                      <div className="text-xs text-gray-400">to staff</div>
                    </div>
                    <div className="bg-teal-light rounded-xl p-5 shadow-sm border">
                      <div className="text-sm text-gray-500 mb-1">AI Production</div>
                      <div className="text-3xl font-bold text-teal">${aiStats.totalProduction.toLocaleString()}</div>
                      <div className="text-xs text-gray-400">booked by AI</div>
                    </div>
                  </div>
                </>
              )}

              {/* Same-Day Treatment Capture */}
              {sameDayData && (
                <>
                  <h2 className="text-lg font-semibold text-navy mb-3">
                    Same-Day Treatment Capture (30 Days)
                  </h2>
                  <div className="grid grid-cols-4 gap-4 mb-4">
                    <div className="bg-white rounded-xl p-5 shadow-sm border border-gray-100">
                      <div className="text-sm text-gray-500 mb-1">Captures</div>
                      <div className="text-3xl font-bold text-navy">{sameDayData.totalCaptures}</div>
                      <div className="text-xs text-gray-400">additional treatments booked</div>
                    </div>
                    <div className="bg-emerald-50 rounded-xl p-5 shadow-sm border-2 border-emerald-200">
                      <div className="text-sm text-gray-500 mb-1">Captured Production</div>
                      <div className="text-3xl font-bold text-emerald-700">
                        ${(sameDayData.totalCapturedProduction || 0).toLocaleString()}
                      </div>
                      <div className="text-xs text-gray-400">revenue from same-day adds</div>
                    </div>
                    <div className="bg-white rounded-xl p-5 shadow-sm border border-gray-100">
                      <div className="text-sm text-gray-500 mb-1">Capture Rate</div>
                      <div className={`text-3xl font-bold ${
                        sameDayData.captureRate >= 20 ? "text-emerald-600" :
                        sameDayData.captureRate >= 10 ? "text-amber-600" : "text-red-600"
                      }`}>{sameDayData.captureRate}%</div>
                      <div className="text-xs text-gray-400">of patient visits</div>
                    </div>
                    <div className="bg-white rounded-xl p-5 shadow-sm border border-gray-100">
                      <div className="text-sm text-gray-500 mb-1">Patient Visits</div>
                      <div className="text-3xl font-bold text-navy">{sameDayData.uniquePatientVisits}</div>
                      <div className="text-xs text-gray-400">completed appointments</div>
                    </div>
                  </div>
                  {sameDayData.staffCaptures?.length > 0 && (
                    <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden mb-8">
                      <div className="px-4 py-3 bg-gray-50 border-b">
                        <h3 className="text-sm font-semibold text-navy">Same-Day Captures by Staff</h3>
                      </div>
                      <div className="divide-y">
                        {sameDayData.staffCaptures.map((s: any) => (
                          <div key={s.userId} className="px-4 py-3 flex items-center justify-between">
                            <div>
                              <span className="font-medium">{s.name}</span>
                              <span className="text-sm text-gray-400 ml-2">{s.captures} captures</span>
                            </div>
                            <span className="font-bold text-emerald-700">${s.capturedProduction.toLocaleString()}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </>
              )}

              {/* Staff Performance */}
              {stats.staffPerformance?.length > 0 && (
                <>
                  <h2 className="text-lg font-semibold text-navy mb-3">
                    Staff Performance (This Week)
                  </h2>
                  <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden mb-8">
                    <table className="w-full">
                      <thead>
                        <tr className="bg-gray-50 text-left text-sm text-gray-500">
                          <th className="px-4 py-3 font-medium">Staff</th>
                          <th className="px-4 py-3 font-medium">Role</th>
                          <th className="px-4 py-3 font-medium text-right">
                            Calls
                          </th>
                          <th className="px-4 py-3 font-medium text-right">
                            Booked
                          </th>
                          <th className="px-4 py-3 font-medium text-right">
                            Conversion
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100">
                        {stats.staffPerformance.map((s: any) => (
                          <tr key={s.id}>
                            <td className="px-4 py-3 font-medium">{s.name}</td>
                            <td className="px-4 py-3 text-gray-500 capitalize text-sm">
                              {s.role}
                            </td>
                            <td className="px-4 py-3 text-right">
                              {s.totalCalls}
                            </td>
                            <td className="px-4 py-3 text-right text-teal font-medium">
                              {s.booked}
                            </td>
                            <td className="px-4 py-3 text-right font-medium">
                              {s.conversionRate}%
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}

              {/* Recent calls */}
              {stats.recentCalls?.length > 0 && (
                <>
                  <h2 className="text-lg font-semibold text-navy mb-3">
                    Recent Calls Today
                  </h2>
                  <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
                    <table className="w-full">
                      <thead>
                        <tr className="bg-gray-50 text-left text-sm text-gray-500">
                          <th className="px-4 py-3 font-medium">Time</th>
                          <th className="px-4 py-3 font-medium">Type</th>
                          <th className="px-4 py-3 font-medium">Staff</th>
                          <th className="px-4 py-3 font-medium">Outcome</th>
                          <th className="px-4 py-3 font-medium">Sentiment</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100">
                        {stats.recentCalls.map((c: any) => (
                          <tr key={c.id}>
                            <td className="px-4 py-3 text-sm">
                              {new Date(c.callStart).toLocaleTimeString([], {
                                hour: "2-digit",
                                minute: "2-digit",
                              })}
                            </td>
                            <td className="px-4 py-3 text-sm font-medium">
                              {callTypeMap[c.callType] || c.callType}
                            </td>
                            <td className="px-4 py-3 text-sm">
                              {c.staffName}
                            </td>
                            <td className="px-4 py-3 text-sm">
                              <span
                                className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                                  c.outcome === "appointment_booked"
                                    ? "bg-green-100 text-green-700"
                                    : c.outcome === "callback_needed"
                                    ? "bg-orange-100 text-orange-700"
                                    : c.outcome === "no_action"
                                    ? "bg-red-100 text-red-700"
                                    : "bg-gray-100 text-gray-600"
                                }`}
                              >
                                {c.outcome
                                  ? c.outcome.replace(/_/g, " ")
                                  : "pending"}
                              </span>
                            </td>
                            <td className="px-4 py-3 text-sm">
                              {c.sentimentTag || "-"}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </>
          ) : (
            <div className="text-center py-20 text-gray-400">
              No data yet. Start taking calls to see your dashboard.
            </div>
          )}
        </div>
      </main>
    </div>
  );
}

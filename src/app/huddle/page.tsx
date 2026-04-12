"use client";

import { useSession } from "next-auth/react";
import { useState, useEffect } from "react";
import Sidebar from "@/components/Sidebar";
import Link from "next/link";

interface HuddleData {
  date: string;
  production: { scheduled: number; target: number; gap: number; percentOfTarget: number };
  appointments: { total: number; anchors: number; waves: number; unconfirmed: number; highRiskNoShow: number };
  unconfirmedList: { id: string; patientName: string; patientPhone: string; startTime: string; procedureName: string; cancelCount: number }[];
  highRiskList: { id: string; patientName: string; startTime: string; cancelCount: number }[];
  openSlots: { operatory: string; openMinutes: number; appointmentCount: number }[];
  yesterdayScores: { name: string; points: number; appointmentsBooked: number; outboundCalls: number }[];
  pendingConfirmations: number;
  outboundProgress: { made: number; target: number };
  asapListCount: number;
  productionSuggestions: { procedure: string; count: number; totalValue: number; reason: string }[];
  productionGap: number;
}

function formatTime(time: string): string {
  const [h, m] = time.split(":");
  const hour = parseInt(h);
  const ampm = hour >= 12 ? "PM" : "AM";
  const display = hour > 12 ? hour - 12 : hour === 0 ? 12 : hour;
  return `${display}:${m} ${ampm}`;
}

function StatCard({ label, value, sub, color = "text-navy", bgColor = "bg-white" }: {
  label: string; value: string | number; sub?: string; color?: string; bgColor?: string;
}) {
  return (
    <div className={`${bgColor} rounded-xl p-5 shadow-sm border border-gray-100`}>
      <div className="text-sm text-gray-500 mb-1">{label}</div>
      <div className={`text-3xl font-bold ${color}`}>{value}</div>
      {sub && <div className="text-sm text-gray-400 mt-1">{sub}</div>}
    </div>
  );
}

export default function HuddlePage() {
  const { data: session } = useSession();
  const [data, setData] = useState<HuddleData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/huddle")
      .then(r => r.json())
      .then(d => { setData(d); setLoading(false); })
      .catch(() => setLoading(false));
  }, []);

  if (!session) return null;
  const user = session.user as any;

  return (
    <div className="flex h-screen">
      <Sidebar />
      <main className="flex-1 bg-gray-50 overflow-auto">
        <div className="p-8">
          <div className="mb-6">
            <h1 className="text-3xl font-bold text-navy">Morning Huddle</h1>
            <p className="text-gray-500 mt-1">
              {user?.practiceName} &mdash; {new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" })}
            </p>
          </div>

          {loading ? (
            <div className="text-gray-400 text-center py-20">Loading huddle data...</div>
          ) : data ? (
            <>
              {/* Production Forecast - Hero */}
              <div className={`rounded-2xl p-6 mb-6 ${data.production.percentOfTarget >= 85 ? "bg-emerald-50 border-2 border-emerald-200" : data.production.percentOfTarget >= 60 ? "bg-amber-50 border-2 border-amber-200" : "bg-red-50 border-2 border-red-200"}`}>
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-sm font-medium text-gray-600 mb-1">Today&apos;s Production Forecast</div>
                    <div className="text-4xl font-bold text-navy">
                      ${data.production.scheduled.toLocaleString()}
                    </div>
                    <div className="text-sm text-gray-500 mt-1">
                      Target: ${data.production.target.toLocaleString()}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className={`text-5xl font-bold ${data.production.percentOfTarget >= 85 ? "text-emerald-600" : data.production.percentOfTarget >= 60 ? "text-amber-600" : "text-red-600"}`}>
                      {data.production.percentOfTarget}%
                    </div>
                    {data.production.gap > 0 && (
                      <div className="text-sm text-red-600 font-medium mt-1">
                        Gap: ${data.production.gap.toLocaleString()}
                      </div>
                    )}
                  </div>
                </div>
                <div className="mt-4 h-4 bg-white/50 rounded-full overflow-hidden">
                  <div className={`h-full rounded-full transition-all ${data.production.percentOfTarget >= 85 ? "bg-emerald-500" : data.production.percentOfTarget >= 60 ? "bg-amber-500" : "bg-red-500"}`}
                    style={{ width: `${Math.min(100, data.production.percentOfTarget)}%` }} />
                </div>
              </div>

              {/* Production Needs Suggestions */}
              {data.productionGap > 0 && data.productionSuggestions.length > 0 && (
                <div className="bg-white rounded-xl shadow-sm border p-5 mb-6">
                  <div className="flex items-center gap-2 mb-3">
                    <span className="w-2 h-2 rounded-full bg-red-500" />
                    <h2 className="text-lg font-semibold text-navy">
                      To Hit Target: Need ${data.productionGap.toLocaleString()} More
                    </h2>
                  </div>
                  <p className="text-sm text-gray-500 mb-3">Suggested procedures to close the production gap:</p>
                  <div className="grid grid-cols-2 gap-3">
                    {data.productionSuggestions.map((s, i) => (
                      <div key={i} className="flex items-center justify-between p-3 rounded-lg bg-amber-50 border border-amber-100">
                        <div>
                          <div className="font-medium text-sm text-navy">
                            {s.count}x {s.procedure}
                          </div>
                          <div className="text-xs text-gray-500">{s.reason}</div>
                        </div>
                        <div className="text-lg font-bold text-amber-700">
                          +${s.totalValue.toLocaleString()}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Quick Stats */}
              <div className="grid grid-cols-5 gap-4 mb-6">
                <StatCard label="Appointments" value={data.appointments.total} sub={`${data.appointments.anchors} anchors, ${data.appointments.waves} waves`} />
                <StatCard label="Unconfirmed" value={data.appointments.unconfirmed}
                  color={data.appointments.unconfirmed > 0 ? "text-amber-600" : "text-emerald-600"} />
                <StatCard label="High Risk" value={data.appointments.highRiskNoShow}
                  color={data.appointments.highRiskNoShow > 0 ? "text-red-600" : "text-emerald-600"}
                  sub="2+ past cancels" />
                <StatCard label="Outbound Calls" value={`${data.outboundProgress.made}/${data.outboundProgress.target}`}
                  color={data.outboundProgress.made >= data.outboundProgress.target ? "text-emerald-600" : "text-navy"} />
                <StatCard label="ASAP List" value={data.asapListCount}
                  sub="Ready to fill gaps" color="text-teal" />
              </div>

              <div className="grid grid-cols-2 gap-6">
                {/* Left column */}
                <div className="space-y-6">
                  {/* Unconfirmed Patients */}
                  {data.unconfirmedList.length > 0 && (
                    <div className="bg-white rounded-xl shadow-sm border p-5">
                      <h2 className="text-lg font-semibold text-navy mb-3 flex items-center gap-2">
                        <span className="w-2 h-2 rounded-full bg-amber-500" /> Needs Confirmation ({data.unconfirmedList.length})
                      </h2>
                      <div className="space-y-2">
                        {data.unconfirmedList.map(p => (
                          <div key={p.id} className="flex items-center justify-between py-2 px-3 rounded-lg bg-amber-50 border border-amber-100">
                            <div>
                              <div className="font-medium text-sm">{p.patientName}</div>
                              <div className="text-xs text-gray-500">
                                {formatTime(p.startTime)} &middot; {p.procedureName}
                              </div>
                            </div>
                            <div className="flex items-center gap-2">
                              {p.cancelCount >= 2 && (
                                <span className="text-xs bg-red-100 text-red-600 px-2 py-0.5 rounded-full font-medium">
                                  {p.cancelCount} cancels
                                </span>
                              )}
                              <a href={`tel:${p.patientPhone}`} className="text-xs bg-teal text-white px-3 py-1 rounded-full font-medium hover:opacity-90">
                                Call
                              </a>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* High Risk No-Shows */}
                  {data.highRiskList.length > 0 && (
                    <div className="bg-white rounded-xl shadow-sm border p-5">
                      <h2 className="text-lg font-semibold text-red-600 mb-3 flex items-center gap-2">
                        <span className="w-2 h-2 rounded-full bg-red-500" /> No-Show Risk
                      </h2>
                      <div className="space-y-2">
                        {data.highRiskList.map(p => (
                          <div key={p.id} className="flex items-center justify-between py-2 px-3 rounded-lg bg-red-50 border border-red-100">
                            <div>
                              <div className="font-medium text-sm">{p.patientName}</div>
                              <div className="text-xs text-red-500">{formatTime(p.startTime)} &middot; {p.cancelCount} previous cancels</div>
                            </div>
                          </div>
                        ))}
                      </div>
                      <p className="text-xs text-gray-400 mt-3">Consider confirming these patients first and having ASAP list backups ready.</p>
                    </div>
                  )}

                  {/* Open Slots */}
                  <div className="bg-white rounded-xl shadow-sm border p-5">
                    <h2 className="text-lg font-semibold text-navy mb-3">Chair Availability</h2>
                    <div className="space-y-2">
                      {data.openSlots.map(s => {
                        const totalMinutes = 570; // ~9.5 hours
                        const utilPct = Math.round(((totalMinutes - s.openMinutes) / totalMinutes) * 100);
                        return (
                          <div key={s.operatory} className="flex items-center gap-3">
                            <div className="w-16 text-sm font-medium text-gray-700">{s.operatory}</div>
                            <div className="flex-1 h-4 bg-gray-100 rounded-full overflow-hidden">
                              <div className={`h-full rounded-full ${utilPct >= 80 ? "bg-emerald-500" : utilPct >= 50 ? "bg-teal" : "bg-gray-300"}`}
                                style={{ width: `${utilPct}%` }} />
                            </div>
                            <div className="w-16 text-right text-xs text-gray-500">
                              {s.appointmentCount} appts
                            </div>
                            <div className="w-20 text-right text-xs font-medium">
                              {s.openMinutes > 0 ? <span className="text-amber-600">{s.openMinutes}min open</span> : <span className="text-emerald-600">Full</span>}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Right column */}
                <div className="space-y-6">
                  {/* Yesterday's Scoreboard */}
                  {data.yesterdayScores.length > 0 && (
                    <div className="bg-white rounded-xl shadow-sm border p-5">
                      <h2 className="text-lg font-semibold text-navy mb-3">Yesterday&apos;s Scoreboard</h2>
                      <div className="space-y-2">
                        {data.yesterdayScores.map((s, i) => (
                          <div key={s.name} className={`flex items-center justify-between py-2 px-3 rounded-lg ${i === 0 ? "bg-amber-50 border border-amber-200" : "bg-gray-50"}`}>
                            <div className="flex items-center gap-3">
                              <span className={`text-lg font-bold ${i === 0 ? "text-amber-500" : i === 1 ? "text-gray-400" : i === 2 ? "text-amber-700" : "text-gray-500"}`}>
                                #{i + 1}
                              </span>
                              <div>
                                <div className="font-medium text-sm">{s.name}</div>
                                <div className="text-xs text-gray-500">
                                  {s.appointmentsBooked} booked &middot; {s.outboundCalls} calls
                                </div>
                              </div>
                            </div>
                            <div className="text-xl font-bold text-navy">{s.points} pts</div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Today's Action Items */}
                  <div className="bg-white rounded-xl shadow-sm border p-5">
                    <h2 className="text-lg font-semibold text-navy mb-3">Today&apos;s Priorities</h2>
                    <div className="space-y-3">
                      <Link href="/schedule/confirmations" className="block p-3 rounded-lg bg-amber-50 border border-amber-100 hover:border-amber-300 transition">
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-medium">Confirm appointments</span>
                          <span className="text-sm font-bold text-amber-600">{data.pendingConfirmations} pending</span>
                        </div>
                      </Link>
                      <Link href="/outbound" className="block p-3 rounded-lg bg-teal-light border border-teal/20 hover:border-teal transition">
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-medium">Outbound calls</span>
                          <span className="text-sm font-bold text-teal">{data.outboundProgress.made}/{data.outboundProgress.target}</span>
                        </div>
                        <div className="mt-1 h-2 bg-white/50 rounded-full overflow-hidden">
                          <div className="h-full bg-teal rounded-full" style={{ width: `${Math.min(100, (data.outboundProgress.made / data.outboundProgress.target) * 100)}%` }} />
                        </div>
                      </Link>
                      {data.asapListCount > 0 && (
                        <Link href="/schedule/asap" className="block p-3 rounded-lg bg-blue-50 border border-blue-100 hover:border-blue-300 transition">
                          <div className="flex items-center justify-between">
                            <span className="text-sm font-medium">ASAP list patients</span>
                            <span className="text-sm font-bold text-blue-600">{data.asapListCount} waiting</span>
                          </div>
                        </Link>
                      )}
                      <Link href="/schedule" className="block p-3 rounded-lg bg-navy/5 border border-navy/10 hover:border-navy/30 transition">
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-medium">View full schedule</span>
                          <span className="text-sm text-navy">&rarr;</span>
                        </div>
                      </Link>
                    </div>
                  </div>
                </div>
              </div>
            </>
          ) : (
            <div className="text-center py-20 text-gray-400">
              No data yet. Set up your schedule to see huddle data.
            </div>
          )}
        </div>
      </main>
    </div>
  );
}

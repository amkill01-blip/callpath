"use client";

import { useSession } from "next-auth/react";
import { useState, useEffect } from "react";
import Sidebar from "@/components/Sidebar";
import { SCORING_RULES } from "@/lib/scheduling";

interface LeaderboardEntry {
  rank: number;
  userId: string;
  name: string;
  role: string;
  totalPoints: number;
  appointmentsBooked: number;
  outboundCalls: number;
  outboundScheduled: number;
  confirmationsMade: number;
  anchorsPlaced: number;
  wavesOptimal: number;
  nextApptBooked: number;
  conversionRate: number;
}

interface StaffRevenue {
  userId: string;
  name: string;
  role: string;
  inboundCalls: number;
  inboundBooked: number;
  inboundConversion: number;
  outboundCalls: number;
  outboundScheduled: number;
  outboundConversion: number;
  totalCalls: number;
  appointmentsBooked: number;
  totalRevenue: number;
  revenuePerCall: number;
  revenuePerBookedAppt: number;
}

interface RevenueData {
  period: number;
  staff: StaffRevenue[];
  practice: {
    totalCalls: number;
    totalRevenue: number;
    totalBooked: number;
    revenuePerCall: number;
    revenuePerBookedAppt: number;
  };
}

export default function LeaderboardPage() {
  const { data: session } = useSession();
  const [period, setPeriod] = useState<"day" | "week">("week");
  const [activeView, setActiveView] = useState<"points" | "revenue">("points");
  const [data, setData] = useState<{ leaderboard: LeaderboardEntry[]; startDate: string; endDate: string } | null>(null);
  const [revenueData, setRevenueData] = useState<RevenueData | null>(null);
  const [revenuePeriod, setRevenuePeriod] = useState("30");
  const [loading, setLoading] = useState(true);

  useEffect(() => { loadData(); }, [period]);
  useEffect(() => { loadRevenueData(); }, [revenuePeriod]);

  async function loadData() {
    setLoading(true);
    try {
      const res = await fetch(`/api/leaderboard?period=${period}`);
      setData(await res.json());
    } catch (e) { console.error(e); }
    setLoading(false);
  }

  async function loadRevenueData() {
    try {
      const res = await fetch(`/api/revenue-per-call?period=${revenuePeriod}`);
      setRevenueData(await res.json());
    } catch (e) { console.error(e); }
  }

  if (!session) return null;
  const user = session.user as any;

  const rankColors = ["", "text-amber-500", "text-gray-400", "text-amber-700"];
  const rankBg = ["", "bg-amber-50 border-amber-200", "bg-gray-50 border-gray-200", "bg-amber-50/50 border-amber-100"];
  const rankEmoji = ["", "1st", "2nd", "3rd"];

  return (
    <div className="flex h-screen">
      <Sidebar />
      <main className="flex-1 bg-gray-50 overflow-auto">
        <div className="p-8">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h1 className="text-3xl font-bold text-navy">Leaderboard</h1>
              <p className="text-gray-500 mt-1">Competitive scoring across all scheduling activities</p>
            </div>
            <div className="flex gap-3">
              {/* View toggle */}
              <div className="flex bg-gray-100 rounded-lg p-1">
                <button onClick={() => setActiveView("points")}
                  className={`px-4 py-2 rounded-md text-sm font-medium transition ${activeView === "points" ? "bg-white shadow-sm text-navy" : "text-gray-500 hover:text-gray-700"}`}>
                  Points
                </button>
                <button onClick={() => setActiveView("revenue")}
                  className={`px-4 py-2 rounded-md text-sm font-medium transition ${activeView === "revenue" ? "bg-white shadow-sm text-navy" : "text-gray-500 hover:text-gray-700"}`}>
                  Revenue / Call
                </button>
              </div>
              {activeView === "points" ? (
                <div className="flex bg-white rounded-lg border overflow-hidden">
                  <button onClick={() => setPeriod("day")}
                    className={`px-4 py-2 text-sm font-medium transition ${period === "day" ? "bg-teal text-white" : "text-gray-600 hover:bg-gray-50"}`}>
                    Today
                  </button>
                  <button onClick={() => setPeriod("week")}
                    className={`px-4 py-2 text-sm font-medium transition ${period === "week" ? "bg-teal text-white" : "text-gray-600 hover:bg-gray-50"}`}>
                    This Week
                  </button>
                </div>
              ) : (
                <div className="flex bg-white rounded-lg border overflow-hidden">
                  <button onClick={() => setRevenuePeriod("7")}
                    className={`px-4 py-2 text-sm font-medium transition ${revenuePeriod === "7" ? "bg-teal text-white" : "text-gray-600 hover:bg-gray-50"}`}>
                    7 Days
                  </button>
                  <button onClick={() => setRevenuePeriod("30")}
                    className={`px-4 py-2 text-sm font-medium transition ${revenuePeriod === "30" ? "bg-teal text-white" : "text-gray-600 hover:bg-gray-50"}`}>
                    30 Days
                  </button>
                  <button onClick={() => setRevenuePeriod("90")}
                    className={`px-4 py-2 text-sm font-medium transition ${revenuePeriod === "90" ? "bg-teal text-white" : "text-gray-600 hover:bg-gray-50"}`}>
                    90 Days
                  </button>
                </div>
              )}
            </div>
          </div>

          {activeView === "revenue" ? (
            /* Revenue Per Call View */
            revenueData ? (
              <>
                {/* Practice-wide summary */}
                <div className="grid grid-cols-4 gap-4 mb-6">
                  <div className="bg-white rounded-xl p-5 shadow-sm border">
                    <div className="text-sm text-gray-500 mb-1">Total Calls</div>
                    <div className="text-3xl font-bold text-navy">{revenueData.practice.totalCalls}</div>
                    <div className="text-xs text-gray-400">last {revenueData.period} days</div>
                  </div>
                  <div className="bg-white rounded-xl p-5 shadow-sm border">
                    <div className="text-sm text-gray-500 mb-1">Total Revenue Booked</div>
                    <div className="text-3xl font-bold text-emerald-600">${revenueData.practice.totalRevenue.toLocaleString()}</div>
                    <div className="text-xs text-gray-400">{revenueData.practice.totalBooked} appointments</div>
                  </div>
                  <div className="bg-emerald-50 rounded-xl p-5 shadow-sm border-2 border-emerald-200">
                    <div className="text-sm text-gray-500 mb-1">Revenue Per Call</div>
                    <div className="text-3xl font-bold text-emerald-700">${revenueData.practice.revenuePerCall}</div>
                    <div className="text-xs text-gray-400">practice average</div>
                  </div>
                  <div className="bg-white rounded-xl p-5 shadow-sm border">
                    <div className="text-sm text-gray-500 mb-1">Revenue Per Booking</div>
                    <div className="text-3xl font-bold text-navy">${revenueData.practice.revenuePerBookedAppt}</div>
                    <div className="text-xs text-gray-400">avg production value</div>
                  </div>
                </div>

                {/* Staff breakdown table */}
                <div className="bg-white rounded-xl shadow-sm border overflow-hidden">
                  <div className="px-5 py-3 border-b bg-gray-50">
                    <h2 className="font-semibold text-navy">Revenue Per Call by Staff</h2>
                  </div>
                  {revenueData.staff.length > 0 ? (
                    <table className="w-full">
                      <thead>
                        <tr className="bg-gray-50 text-left text-sm text-gray-500">
                          <th className="px-4 py-3 font-medium w-12">#</th>
                          <th className="px-4 py-3 font-medium">Staff</th>
                          <th className="px-4 py-3 font-medium text-right">Inbound</th>
                          <th className="px-4 py-3 font-medium text-right">In Conv%</th>
                          <th className="px-4 py-3 font-medium text-right">Outbound</th>
                          <th className="px-4 py-3 font-medium text-right">Out Conv%</th>
                          <th className="px-4 py-3 font-medium text-right">Total Calls</th>
                          <th className="px-4 py-3 font-medium text-right">Booked</th>
                          <th className="px-4 py-3 font-medium text-right">Revenue</th>
                          <th className="px-4 py-3 font-medium text-right bg-emerald-50">$/Call</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100">
                        {revenueData.staff.map((s, i) => {
                          const isMe = s.userId === user.userId;
                          const maxRev = Math.max(...revenueData.staff.map(x => x.revenuePerCall));
                          return (
                            <tr key={s.userId} className={isMe ? "bg-teal-light/30" : "hover:bg-gray-50"}>
                              <td className={`px-4 py-3 font-bold ${i === 0 ? "text-amber-500" : i === 1 ? "text-gray-400" : i === 2 ? "text-amber-700" : "text-gray-400"}`}>
                                {i + 1}
                              </td>
                              <td className="px-4 py-3">
                                <span className="font-medium">{s.name}</span>
                                {isMe && <span className="ml-2 text-xs text-teal font-medium">(You)</span>}
                              </td>
                              <td className="px-4 py-3 text-right">{s.inboundCalls}</td>
                              <td className="px-4 py-3 text-right">
                                <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                                  s.inboundConversion >= 50 ? "bg-emerald-100 text-emerald-700" :
                                  s.inboundConversion > 0 ? "bg-amber-100 text-amber-700" :
                                  "bg-gray-100 text-gray-500"
                                }`}>{s.inboundConversion}%</span>
                              </td>
                              <td className="px-4 py-3 text-right">{s.outboundCalls}</td>
                              <td className="px-4 py-3 text-right">
                                <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                                  s.outboundConversion >= 30 ? "bg-emerald-100 text-emerald-700" :
                                  s.outboundConversion > 0 ? "bg-amber-100 text-amber-700" :
                                  "bg-gray-100 text-gray-500"
                                }`}>{s.outboundConversion}%</span>
                              </td>
                              <td className="px-4 py-3 text-right font-medium">{s.totalCalls}</td>
                              <td className="px-4 py-3 text-right text-teal font-medium">{s.appointmentsBooked}</td>
                              <td className="px-4 py-3 text-right font-medium">${s.totalRevenue.toLocaleString()}</td>
                              <td className="px-4 py-3 text-right bg-emerald-50/50">
                                <div className="flex items-center justify-end gap-2">
                                  <div className="w-16 h-2 bg-gray-100 rounded-full overflow-hidden">
                                    <div className="h-full bg-emerald-500 rounded-full"
                                      style={{ width: `${maxRev > 0 ? (s.revenuePerCall / maxRev) * 100 : 0}%` }} />
                                  </div>
                                  <span className="font-bold text-emerald-700">${s.revenuePerCall}</span>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  ) : (
                    <div className="text-center py-12 text-gray-400">No call data yet for this period.</div>
                  )}
                </div>
              </>
            ) : (
              <div className="text-gray-400 text-center py-20">Loading revenue data...</div>
            )
          ) : loading ? (
            <div className="text-gray-400 text-center py-20">Loading leaderboard...</div>
          ) : data && data.leaderboard.length > 0 ? (
            <>
              {/* Top 3 podium */}
              <div className="grid grid-cols-3 gap-4 mb-8">
                {data.leaderboard.slice(0, 3).map((entry, i) => (
                  <div key={entry.userId}
                    className={`rounded-2xl p-6 border-2 text-center ${rankBg[i + 1] || "bg-white border-gray-100"} ${i === 0 ? "transform scale-105 shadow-lg" : "shadow-sm"}`}>
                    <div className={`text-3xl font-bold mb-2 ${rankColors[i + 1]}`}>{rankEmoji[i + 1]}</div>
                    <div className="text-xl font-bold text-navy">{entry.name}</div>
                    <div className="text-xs text-gray-400 capitalize mb-3">{entry.role}</div>
                    <div className="text-4xl font-bold text-navy mb-1">{entry.totalPoints}</div>
                    <div className="text-sm text-gray-500">points</div>
                    <div className="mt-4 grid grid-cols-2 gap-2 text-xs">
                      <div className="bg-white/80 rounded-lg p-2">
                        <div className="font-bold text-teal">{entry.appointmentsBooked}</div>
                        <div className="text-gray-400">Booked</div>
                      </div>
                      <div className="bg-white/80 rounded-lg p-2">
                        <div className="font-bold text-navy">{entry.outboundCalls}</div>
                        <div className="text-gray-400">Calls</div>
                      </div>
                    </div>
                    {entry.userId === user.userId && (
                      <div className="mt-2 text-xs font-medium text-teal">That&apos;s you!</div>
                    )}
                  </div>
                ))}
              </div>

              {/* Full table */}
              <div className="bg-white rounded-xl shadow-sm border overflow-hidden">
                <table className="w-full">
                  <thead>
                    <tr className="bg-gray-50 text-left text-sm text-gray-500">
                      <th className="px-4 py-3 font-medium w-12">#</th>
                      <th className="px-4 py-3 font-medium">Staff</th>
                      <th className="px-4 py-3 font-medium text-right">Points</th>
                      <th className="px-4 py-3 font-medium text-right">Booked</th>
                      <th className="px-4 py-3 font-medium text-right">Outbound</th>
                      <th className="px-4 py-3 font-medium text-right">Scheduled</th>
                      <th className="px-4 py-3 font-medium text-right">Conversion</th>
                      <th className="px-4 py-3 font-medium text-right">Anchors</th>
                      <th className="px-4 py-3 font-medium text-right">Confirms</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {data.leaderboard.map(entry => (
                      <tr key={entry.userId} className={entry.userId === user.userId ? "bg-teal-light/30" : "hover:bg-gray-50"}>
                        <td className={`px-4 py-3 font-bold ${rankColors[entry.rank] || "text-gray-400"}`}>
                          {entry.rank}
                        </td>
                        <td className="px-4 py-3">
                          <span className="font-medium">{entry.name}</span>
                          {entry.userId === user.userId && <span className="ml-2 text-xs text-teal font-medium">(You)</span>}
                        </td>
                        <td className="px-4 py-3 text-right font-bold text-navy text-lg">{entry.totalPoints}</td>
                        <td className="px-4 py-3 text-right text-teal font-medium">{entry.appointmentsBooked}</td>
                        <td className="px-4 py-3 text-right">{entry.outboundCalls}</td>
                        <td className="px-4 py-3 text-right text-emerald-600 font-medium">{entry.outboundScheduled}</td>
                        <td className="px-4 py-3 text-right">
                          <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                            entry.conversionRate >= 30 ? "bg-emerald-100 text-emerald-700" :
                            entry.conversionRate > 0 ? "bg-amber-100 text-amber-700" :
                            "bg-gray-100 text-gray-500"
                          }`}>{entry.conversionRate}%</span>
                        </td>
                        <td className="px-4 py-3 text-right">{entry.anchorsPlaced}</td>
                        <td className="px-4 py-3 text-right">{entry.confirmationsMade}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Scoring rules reference */}
              <div className="mt-6 bg-white rounded-xl shadow-sm border p-5">
                <h3 className="font-semibold text-navy mb-3">How Points Work</h3>
                <div className="grid grid-cols-4 gap-3 text-sm">
                  <div className="flex items-center justify-between bg-gray-50 rounded-lg p-2">
                    <span className="text-gray-600">Anchor in window</span>
                    <span className="font-bold text-navy">+{SCORING_RULES.ANCHOR_CORRECT_SLOT}</span>
                  </div>
                  <div className="flex items-center justify-between bg-gray-50 rounded-lg p-2">
                    <span className="text-gray-600">Wave tight fit</span>
                    <span className="font-bold text-navy">+{SCORING_RULES.WAVE_TIGHT_FIT}</span>
                  </div>
                  <div className="flex items-center justify-between bg-gray-50 rounded-lg p-2">
                    <span className="text-gray-600">Appointment booked</span>
                    <span className="font-bold text-navy">+{SCORING_RULES.APPOINTMENT_BOOKED}</span>
                  </div>
                  <div className="flex items-center justify-between bg-gray-50 rounded-lg p-2">
                    <span className="text-gray-600">Outbound call</span>
                    <span className="font-bold text-navy">+{SCORING_RULES.OUTBOUND_CALL_MADE}</span>
                  </div>
                  <div className="flex items-center justify-between bg-gray-50 rounded-lg p-2">
                    <span className="text-gray-600">Call → Appt</span>
                    <span className="font-bold text-navy">+{SCORING_RULES.OUTBOUND_RESULTED_APPT}</span>
                  </div>
                  <div className="flex items-center justify-between bg-gray-50 rounded-lg p-2">
                    <span className="text-gray-600">Confirmation</span>
                    <span className="font-bold text-navy">+{SCORING_RULES.CONFIRMATION_MADE}</span>
                  </div>
                  <div className="flex items-center justify-between bg-gray-50 rounded-lg p-2">
                    <span className="text-gray-600">Next appt booked</span>
                    <span className="font-bold text-navy">+{SCORING_RULES.NEXT_APPT_BOOKED}</span>
                  </div>
                  <div className="flex items-center justify-between bg-red-50 rounded-lg p-2">
                    <span className="text-gray-600">No-show</span>
                    <span className="font-bold text-red-600">{SCORING_RULES.NO_SHOW_PENALTY}</span>
                  </div>
                </div>
              </div>
            </>
          ) : (
            <div className="text-center py-20 bg-white rounded-xl border">
              <div className="text-gray-400 text-lg mb-2">No scores yet for this period</div>
              <p className="text-gray-400 text-sm">Start booking appointments and making outbound calls to earn points!</p>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}

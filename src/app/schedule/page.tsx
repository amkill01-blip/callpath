"use client";

import { useSession } from "next-auth/react";
import { useState, useEffect } from "react";
import Sidebar from "@/components/Sidebar";
import Link from "next/link";
import { timeToMinutes, minutesToTime } from "@/lib/scheduling";

interface Appointment {
  id: string;
  startTime: string;
  endTime: string;
  duration: number;
  patientName: string;
  procedureName: string;
  category: string;
  productionValue: number;
  status: string;
  confirmStatus: string;
  cancelCount: number;
  bookedBy: string;
}

interface OperatoryData {
  id: string;
  name: string;
  type: string;
  appointments: Appointment[];
}

interface ScheduleData {
  date: string;
  config: {
    startTime: string;
    endTime: string;
    slotDuration: number;
    dailyProductionTarget: number;
    anchorMorningStart: string;
    anchorMorningEnd: string;
    anchorAfternoonStart: string;
    anchorAfternoonEnd: string;
    emergencySlotTime: string;
  };
  operatories: OperatoryData[];
  totalProduction: number;
  targetProduction: number;
}

function formatTime(time: string): string {
  const [h, m] = time.split(":");
  const hour = parseInt(h);
  const ampm = hour >= 12 ? "PM" : "AM";
  const display = hour > 12 ? hour - 12 : hour === 0 ? 12 : hour;
  return `${display}:${m} ${ampm}`;
}

export default function SchedulePage() {
  const { data: session } = useSession();
  const [schedule, setSchedule] = useState<ScheduleData | null>(null);
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split("T")[0]);
  const [loading, setLoading] = useState(true);
  const [initialized, setInitialized] = useState(false);

  // Appointment detail modal
  const [selectedAppt, setSelectedAppt] = useState<Appointment | null>(null);
  const [selectedOpName, setSelectedOpName] = useState("");

  // Cancel/recovery modal
  const [showCancel, setShowCancel] = useState(false);
  const [cancelReason, setCancelReason] = useState("");
  const [cancelling, setCancelling] = useState(false);
  const [recoveryData, setRecoveryData] = useState<any>(null);

  useEffect(() => {
    loadSchedule();
  }, [selectedDate]);

  async function loadSchedule() {
    setLoading(true);
    try {
      const res = await fetch(`/api/schedule?date=${selectedDate}`);
      const data = await res.json();

      if (data.operatories?.length === 0 && !initialized) {
        await fetch("/api/schedule-config", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ operatoryCount: 8 }) });
        setInitialized(true);
        const res2 = await fetch(`/api/schedule?date=${selectedDate}`);
        setSchedule(await res2.json());
      } else {
        setSchedule(data);
      }
    } catch (e) {
      console.error("Failed to load schedule", e);
    }
    setLoading(false);
  }

  function navigateDay(offset: number) {
    const d = new Date(selectedDate + "T12:00:00");
    d.setDate(d.getDate() + offset);
    setSelectedDate(d.toISOString().split("T")[0]);
  }

  function openApptDetail(appt: Appointment, opName: string) {
    setSelectedAppt(appt);
    setSelectedOpName(opName);
    setShowCancel(false);
    setRecoveryData(null);
    setCancelReason("");
  }

  async function updateApptStatus(id: string, status: string) {
    await fetch("/api/appointments", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status }),
    });
    setSelectedAppt(null);
    loadSchedule();
  }

  async function confirmAppt(id: string) {
    await fetch("/api/appointments", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, confirmStatus: "confirmed_day" }),
    });
    // Log as confirmation outbound call
    await fetch("/api/outbound-calls", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ callType: "confirmation", result: "confirmed" }),
    });
    setSelectedAppt(null);
    loadSchedule();
  }

  async function cancelAppt() {
    if (!selectedAppt) return;
    setCancelling(true);
    try {
      const res = await fetch("/api/appointments/cancel", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ appointmentId: selectedAppt.id, reason: cancelReason }),
      });
      const data = await res.json();
      setRecoveryData(data);
      setCancelling(false);
    } catch (e) {
      console.error(e);
      setCancelling(false);
    }
  }

  if (!session) return null;

  const config = schedule?.config;
  const timeSlots: string[] = [];
  if (config) {
    let t = timeToMinutes(config.startTime);
    const end = timeToMinutes(config.endTime);
    while (t < end) {
      timeSlots.push(minutesToTime(t));
      t += 30;
    }
  }

  const productionPercent = schedule
    ? Math.min(100, Math.round((schedule.totalProduction / schedule.targetProduction) * 100))
    : 0;

  return (
    <div className="flex h-screen">
      <Sidebar />
      <main className="flex-1 bg-gray-50 flex flex-col overflow-hidden">
        {/* Header */}
        <div className="bg-white border-b px-6 py-4 flex items-center justify-between flex-shrink-0">
          <div className="flex items-center gap-4">
            <h1 className="text-2xl font-bold text-navy">Schedule Board</h1>
            <div className="flex items-center gap-2">
              <button onClick={() => navigateDay(-1)} className="px-3 py-1.5 rounded-lg border border-gray-300 hover:bg-gray-50 text-sm font-medium">
                &larr;
              </button>
              <input type="date" value={selectedDate} onChange={(e) => setSelectedDate(e.target.value)}
                className="px-3 py-1.5 rounded-lg border border-gray-300 text-sm" />
              <button onClick={() => navigateDay(1)} className="px-3 py-1.5 rounded-lg border border-gray-300 hover:bg-gray-50 text-sm font-medium">
                &rarr;
              </button>
              <button onClick={() => setSelectedDate(new Date().toISOString().split("T")[0])}
                className="px-3 py-1.5 rounded-lg bg-teal text-white text-sm font-medium hover:opacity-90">
                Today
              </button>
            </div>
          </div>
          <div className="flex items-center gap-4">
            {schedule && (
              <div className="flex items-center gap-3">
                <div className="text-right">
                  <div className="text-xs text-gray-500">Production</div>
                  <div className="text-sm font-bold text-navy">
                    ${schedule.totalProduction.toLocaleString()} / ${schedule.targetProduction.toLocaleString()}
                  </div>
                </div>
                <div className="w-32 h-3 bg-gray-200 rounded-full overflow-hidden">
                  <div className={`h-full rounded-full transition-all ${productionPercent >= 85 ? "bg-emerald-500" : productionPercent >= 60 ? "bg-amber-500" : "bg-red-500"}`}
                    style={{ width: `${productionPercent}%` }} />
                </div>
                <span className={`text-sm font-bold ${productionPercent >= 85 ? "text-emerald-600" : productionPercent >= 60 ? "text-amber-600" : "text-red-600"}`}>
                  {productionPercent}%
                </span>
              </div>
            )}
            <Link href="/schedule/book" className="px-4 py-2 bg-teal text-white rounded-lg font-medium text-sm hover:opacity-90">
              + Book Appointment
            </Link>
          </div>
        </div>

        {/* Schedule Grid */}
        {loading ? (
          <div className="flex-1 flex items-center justify-center text-gray-400">Loading schedule...</div>
        ) : schedule && schedule.operatories.length > 0 ? (
          <div className="flex-1 overflow-auto">
            <div className="min-w-max">
              {/* Operatory headers */}
              <div className="flex sticky top-0 z-10 bg-white border-b">
                <div className="w-20 flex-shrink-0 bg-gray-50 border-r px-2 py-3 text-xs font-semibold text-gray-500">Time</div>
                {schedule.operatories.map(op => (
                  <div key={op.id} className="w-44 flex-shrink-0 border-r px-3 py-3 text-center">
                    <div className="font-semibold text-navy text-sm">{op.name}</div>
                    <div className="text-xs text-gray-400 capitalize">{op.type}</div>
                  </div>
                ))}
              </div>

              {/* Time rows */}
              {timeSlots.map((time, rowIdx) => {
                const isAnchorWindow = config && (
                  (timeToMinutes(time) >= timeToMinutes(config.anchorMorningStart) && timeToMinutes(time) < timeToMinutes(config.anchorMorningEnd)) ||
                  (timeToMinutes(time) >= timeToMinutes(config.anchorAfternoonStart) && timeToMinutes(time) < timeToMinutes(config.anchorAfternoonEnd))
                );
                const isEmergencySlot = config && time === config.emergencySlotTime;

                return (
                  <div key={time} className={`flex border-b ${isAnchorWindow ? "bg-teal-light/30" : isEmergencySlot ? "bg-red-50" : rowIdx % 2 === 0 ? "bg-white" : "bg-gray-50/50"}`}>
                    <div className="w-20 flex-shrink-0 border-r px-2 py-2 text-xs text-gray-500 font-mono">
                      {formatTime(time)}
                      {isAnchorWindow && <span className="block text-teal text-[10px]">ANCHOR</span>}
                      {isEmergencySlot && <span className="block text-red-500 text-[10px]">EMERG</span>}
                    </div>
                    {schedule.operatories.map(op => {
                      const appt = op.appointments.find(a => timeToMinutes(a.startTime) === timeToMinutes(time));
                      const inMiddle = !appt && op.appointments.some(a => {
                        const aStart = timeToMinutes(a.startTime);
                        const aEnd = timeToMinutes(a.endTime);
                        return timeToMinutes(time) > aStart && timeToMinutes(time) < aEnd;
                      });

                      if (inMiddle) return <div key={op.id} className="w-44 flex-shrink-0 border-r" />;

                      if (appt) {
                        const rows = Math.max(1, Math.ceil(appt.duration / 30));
                        const categoryColor = appt.status === "cancelled" ? "bg-gray-300 text-gray-600"
                          : appt.status === "no_show" ? "bg-red-400 text-white"
                          : appt.category === "anchor" ? "bg-navy text-white"
                          : appt.category === "emergency" ? "bg-red-600 text-white"
                          : "bg-teal/90 text-white";

                        const statusIcon = appt.status === "completed" ? "DONE"
                          : appt.status === "checked_in" ? "HERE"
                          : appt.status === "no_show" ? "NO SHOW"
                          : appt.status === "cancelled" ? "CANC"
                          : appt.confirmStatus === "unconfirmed" ? "unconf"
                          : "conf";

                        return (
                          <div key={op.id} className="w-44 flex-shrink-0 border-r p-0.5"
                            style={{ height: rows > 1 ? `${rows * 41}px` : undefined }}>
                            <button onClick={() => openApptDetail(appt, op.name)}
                              className={`${categoryColor} rounded-lg p-2 h-full w-full text-left text-xs leading-tight cursor-pointer hover:opacity-80 transition relative`}>
                              <div className="font-bold truncate">{appt.patientName || "—"}</div>
                              <div className="opacity-80 truncate">{appt.procedureName}</div>
                              <div className="flex items-center justify-between mt-1">
                                <span className="opacity-70">${appt.productionValue}</span>
                                <span className={`px-1 rounded text-[10px] font-bold ${
                                  appt.status === "no_show" ? "bg-red-300" :
                                  appt.status === "cancelled" ? "bg-gray-400" :
                                  appt.confirmStatus === "unconfirmed" ? "bg-yellow-400 text-yellow-900" :
                                  "bg-white/30"
                                }`}>{statusIcon}</span>
                              </div>
                              {appt.cancelCount >= 2 && appt.status !== "cancelled" && (
                                <div className="absolute top-1 right-1 bg-red-500 text-white text-[9px] rounded-full w-4 h-4 flex items-center justify-center font-bold">!</div>
                              )}
                            </button>
                          </div>
                        );
                      }

                      return (
                        <div key={op.id} className="w-44 flex-shrink-0 border-r p-0.5">
                          <Link href={`/schedule/book?date=${selectedDate}&operatory=${op.id}&time=${time}`}
                            className="block h-full min-h-[36px] rounded-lg border-2 border-dashed border-gray-200 hover:border-teal hover:bg-teal-light/20 transition flex items-center justify-center text-gray-300 hover:text-teal text-xs">
                            +
                          </Link>
                        </div>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="flex-1 flex items-center justify-center">
            <div className="text-center">
              <div className="text-gray-400 text-lg mb-4">No schedule set up yet</div>
              <button onClick={() => loadSchedule()} className="px-6 py-3 bg-teal text-white rounded-lg font-medium hover:opacity-90">
                Initialize Schedule
              </button>
            </div>
          </div>
        )}

        {/* Legend */}
        <div className="bg-white border-t px-6 py-2 flex items-center gap-6 text-xs flex-shrink-0">
          <div className="flex items-center gap-1.5"><div className="w-3 h-3 rounded bg-navy" /> Anchor</div>
          <div className="flex items-center gap-1.5"><div className="w-3 h-3 rounded bg-teal" /> Wave</div>
          <div className="flex items-center gap-1.5"><div className="w-3 h-3 rounded bg-red-600" /> Emergency</div>
          <div className="flex items-center gap-1.5"><div className="w-3 h-3 rounded bg-teal-light/50 border border-teal/30" /> Anchor Window</div>
          <div className="flex items-center gap-1.5"><div className="w-3 h-3 rounded bg-red-50 border border-red-200" /> Emergency Slot</div>
          <div className="text-gray-400 ml-auto">Click appointment for actions</div>
        </div>
      </main>

      {/* Appointment Detail Modal */}
      {selectedAppt && !showCancel && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md p-6 m-4">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-bold text-navy">Appointment Details</h2>
              <button onClick={() => setSelectedAppt(null)} className="text-gray-400 hover:text-gray-600 text-xl">&times;</button>
            </div>

            <div className="bg-gray-50 rounded-xl p-4 mb-4 space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-gray-500">Patient</span>
                <span className="font-semibold text-navy">{selectedAppt.patientName || "—"}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">Procedure</span>
                <span className="font-medium">{selectedAppt.procedureName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">Time</span>
                <span>{formatTime(selectedAppt.startTime)} - {formatTime(selectedAppt.endTime)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">Chair</span>
                <span>{selectedOpName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">Production</span>
                <span className="font-bold text-teal">${selectedAppt.productionValue}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">Status</span>
                <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                  selectedAppt.status === "completed" ? "bg-emerald-100 text-emerald-700" :
                  selectedAppt.status === "checked_in" ? "bg-blue-100 text-blue-700" :
                  selectedAppt.status === "no_show" ? "bg-red-100 text-red-700" :
                  selectedAppt.status === "cancelled" ? "bg-gray-200 text-gray-600" :
                  "bg-teal-light text-teal"
                }`}>{selectedAppt.status.replace(/_/g, " ")}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">Confirmed</span>
                <span className={selectedAppt.confirmStatus === "unconfirmed" ? "text-amber-600 font-medium" : "text-emerald-600"}>
                  {selectedAppt.confirmStatus === "unconfirmed" ? "Not yet" : "Yes"}
                </span>
              </div>
            </div>

            {selectedAppt.status === "scheduled" && (
              <div className="space-y-2">
                <div className="grid grid-cols-2 gap-2">
                  <button onClick={() => updateApptStatus(selectedAppt.id, "checked_in")}
                    className="py-2.5 bg-blue-500 text-white rounded-lg font-medium text-sm hover:bg-blue-600">
                    Check In
                  </button>
                  {selectedAppt.confirmStatus === "unconfirmed" && (
                    <button onClick={() => confirmAppt(selectedAppt.id)}
                      className="py-2.5 bg-emerald-500 text-white rounded-lg font-medium text-sm hover:bg-emerald-600">
                      Confirm
                    </button>
                  )}
                  <button onClick={() => updateApptStatus(selectedAppt.id, "completed")}
                    className="py-2.5 bg-teal text-white rounded-lg font-medium text-sm hover:opacity-90">
                    Complete
                  </button>
                  <button onClick={() => updateApptStatus(selectedAppt.id, "no_show")}
                    className="py-2.5 bg-red-100 text-red-700 rounded-lg font-medium text-sm hover:bg-red-200">
                    No Show
                  </button>
                </div>
                <button onClick={() => setShowCancel(true)}
                  className="w-full py-2.5 border-2 border-red-300 text-red-600 rounded-lg font-medium text-sm hover:bg-red-50">
                  Cancel Appointment
                </button>
              </div>
            )}

            {selectedAppt.status === "checked_in" && (
              <div className="grid grid-cols-2 gap-2">
                <button onClick={() => updateApptStatus(selectedAppt.id, "completed")}
                  className="py-2.5 bg-emerald-500 text-white rounded-lg font-medium text-sm hover:bg-emerald-600">
                  Complete
                </button>
                <button onClick={() => updateApptStatus(selectedAppt.id, "no_show")}
                  className="py-2.5 bg-red-100 text-red-700 rounded-lg font-medium text-sm hover:bg-red-200">
                  No Show
                </button>
              </div>
            )}

            {(selectedAppt.status === "completed" || selectedAppt.status === "cancelled" || selectedAppt.status === "no_show") && (
              <div className="text-center text-sm text-gray-400 py-2">
                This appointment is {selectedAppt.status.replace(/_/g, " ")}.
              </div>
            )}
          </div>
        </div>
      )}

      {/* Cancel + Recovery Modal */}
      {selectedAppt && showCancel && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg p-6 m-4">
            {!recoveryData ? (
              <>
                <h2 className="text-xl font-bold text-red-600 mb-2">Cancel Appointment</h2>
                <div className="bg-red-50 rounded-xl p-4 mb-4 text-sm">
                  <div className="font-semibold">{selectedAppt.patientName}</div>
                  <div className="text-gray-600">{selectedAppt.procedureName} &middot; {formatTime(selectedAppt.startTime)}</div>
                  <div className="text-red-600 font-bold mt-1">Production loss: ${selectedAppt.productionValue}</div>
                </div>
                <textarea value={cancelReason} onChange={(e) => setCancelReason(e.target.value)}
                  placeholder="Reason for cancellation..." rows={2}
                  className="w-full px-4 py-3 rounded-lg border border-gray-300 text-sm resize-none mb-4" />
                <div className="flex gap-3">
                  <button onClick={() => setShowCancel(false)}
                    className="flex-1 py-3 border border-gray-300 rounded-lg font-medium text-gray-700 hover:bg-gray-50">Back</button>
                  <button onClick={cancelAppt} disabled={cancelling}
                    className="flex-1 py-3 bg-red-600 text-white font-bold rounded-lg hover:bg-red-700 disabled:opacity-50">
                    {cancelling ? "Cancelling..." : "Cancel & Find Replacement"}
                  </button>
                </div>
              </>
            ) : (
              <>
                <h2 className="text-xl font-bold text-navy mb-2">Cancellation Recovery</h2>
                <div className="bg-red-50 rounded-xl p-4 mb-4 text-sm">
                  <div className="text-red-600 font-bold">
                    ${recoveryData.productionLoss} production gap created
                  </div>
                  <div className="text-gray-600">
                    {formatTime(selectedAppt.startTime)} - {formatTime(selectedAppt.endTime)} &middot; {selectedOpName}
                  </div>
                </div>

                {recoveryData.asapMatches?.length > 0 ? (
                  <>
                    <h3 className="font-semibold text-navy mb-2 text-sm">ASAP List Matches — Call These Patients:</h3>
                    <div className="space-y-2 mb-4 max-h-48 overflow-auto">
                      {recoveryData.asapMatches.map((match: any, i: number) => (
                        <div key={match.id} className={`p-3 rounded-lg border-2 ${i === 0 ? "border-teal bg-teal-light/30" : "border-gray-200"}`}>
                          <div className="flex items-center justify-between">
                            <div>
                              <div className="font-semibold text-sm">{match.patientName}</div>
                              <div className="text-xs text-gray-500">{match.procedureName} &middot; {match.duration}min</div>
                              {match.patientPhone && <div className="text-xs text-gray-400">{match.patientPhone}</div>}
                            </div>
                            <div className="text-right">
                              <div className="font-bold text-teal">${match.productionValue}</div>
                              <div className="text-xs text-gray-400">Score: {match.score}</div>
                            </div>
                          </div>
                          {match.reason && (
                            <div className="mt-1 flex flex-wrap gap-1">
                              {match.reason.split(" | ").map((r: string, j: number) => (
                                <span key={j} className="text-[10px] bg-gray-100 text-gray-500 px-1.5 py-0.5 rounded">{r}</span>
                              ))}
                            </div>
                          )}
                          {i === 0 && <div className="text-xs font-medium text-teal mt-1">Best match — call first</div>}
                        </div>
                      ))}
                    </div>
                  </>
                ) : (
                  <div className="bg-amber-50 rounded-xl p-4 mb-4 text-sm text-amber-700">
                    No ASAP list patients match this gap. Add patients to the ASAP list so you can recover cancellations faster.
                  </div>
                )}

                <div className="flex gap-3">
                  <button onClick={() => { setSelectedAppt(null); setShowCancel(false); setRecoveryData(null); loadSchedule(); }}
                    className="flex-1 py-3 border border-gray-300 rounded-lg font-medium text-gray-700 hover:bg-gray-50">
                    Close
                  </button>
                  <Link href={`/schedule/book?date=${selectedDate}`}
                    className="flex-1 py-3 bg-teal text-white font-bold rounded-lg hover:opacity-90 text-center">
                    Book Replacement
                  </Link>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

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

  useEffect(() => {
    loadSchedule();
  }, [selectedDate]);

  async function loadSchedule() {
    setLoading(true);
    try {
      const res = await fetch(`/api/schedule?date=${selectedDate}`);
      const data = await res.json();

      // If no operatories, initialize the practice
      if (data.operatories?.length === 0 && !initialized) {
        await fetch("/api/schedule-config", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ operatoryCount: 8 }) });
        setInitialized(true);
        // Reload
        const res2 = await fetch(`/api/schedule?date=${selectedDate}`);
        const data2 = await res2.json();
        setSchedule(data2);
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

  if (!session) return null;

  // Generate time slots for the grid
  const config = schedule?.config;
  const timeSlots: string[] = [];
  if (config) {
    let t = timeToMinutes(config.startTime);
    const end = timeToMinutes(config.endTime);
    while (t < end) {
      timeSlots.push(minutesToTime(t));
      t += 30; // Show every 30 min for readability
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
            {/* Production bar */}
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
                <div className="w-20 flex-shrink-0 bg-gray-50 border-r px-2 py-3 text-xs font-semibold text-gray-500">
                  Time
                </div>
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
                      // Find appointment that covers this time slot
                      const appt = op.appointments.find(a => {
                        const aStart = timeToMinutes(a.startTime);
                        const tStart = timeToMinutes(time);
                        return aStart === tStart;
                      });

                      // Check if we're in the middle of an appointment
                      const inMiddle = !appt && op.appointments.some(a => {
                        const aStart = timeToMinutes(a.startTime);
                        const aEnd = timeToMinutes(a.endTime);
                        const tStart = timeToMinutes(time);
                        return tStart > aStart && tStart < aEnd;
                      });

                      if (inMiddle) {
                        return <div key={op.id} className="w-44 flex-shrink-0 border-r" />;
                      }

                      if (appt) {
                        const rows = Math.max(1, Math.ceil(appt.duration / 30));
                        const categoryColor = appt.category === "anchor"
                          ? "bg-navy text-white"
                          : appt.category === "emergency"
                          ? "bg-red-600 text-white"
                          : "bg-teal/90 text-white";

                        const statusIcon = appt.status === "completed" ? "done"
                          : appt.status === "checked_in" ? "here"
                          : appt.status === "no_show" ? "NO SHOW"
                          : appt.confirmStatus === "unconfirmed" ? "unconf"
                          : "conf";

                        return (
                          <div key={op.id} className="w-44 flex-shrink-0 border-r p-0.5"
                            style={{ height: rows > 1 ? `${rows * 41}px` : undefined }}>
                            <div className={`${categoryColor} rounded-lg p-2 h-full text-xs leading-tight cursor-pointer hover:opacity-90 transition relative`}>
                              <div className="font-bold truncate">{appt.patientName || "—"}</div>
                              <div className="opacity-80 truncate">{appt.procedureName}</div>
                              <div className="flex items-center justify-between mt-1">
                                <span className="opacity-70">${appt.productionValue}</span>
                                <span className={`px-1 rounded text-[10px] font-bold ${
                                  appt.status === "no_show" ? "bg-red-400" :
                                  appt.confirmStatus === "unconfirmed" ? "bg-yellow-400 text-yellow-900" :
                                  "bg-white/30"
                                }`}>{statusIcon}</span>
                              </div>
                              {appt.cancelCount >= 2 && (
                                <div className="absolute top-1 right-1 bg-red-500 text-white text-[9px] rounded-full w-4 h-4 flex items-center justify-center font-bold">
                                  !
                                </div>
                              )}
                            </div>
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
          <div className="text-gray-400 ml-auto">Click empty slot to book</div>
        </div>
      </main>
    </div>
  );
}

"use client";

import { useSession } from "next-auth/react";
import { useState, useEffect } from "react";
import Sidebar from "@/components/Sidebar";

export default function ConfirmationsPage() {
  const { data: session } = useSession();
  const [tasks, setTasks] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => { loadTasks(); }, []);

  async function loadTasks() {
    try {
      const res = await fetch("/api/huddle");
      const huddle = await res.json();
      // Get today's appointments that are unconfirmed
      const schedRes = await fetch(`/api/schedule?date=${huddle.date}`);
      const sched = await schedRes.json();
      const unconfirmed: any[] = [];
      for (const op of sched.operatories) {
        for (const appt of op.appointments) {
          if (appt.confirmStatus === "unconfirmed" && appt.status !== "cancelled") {
            unconfirmed.push({ ...appt, operatoryName: op.name });
          }
        }
      }
      setTasks(unconfirmed);
    } catch (e) { console.error(e); }
    setLoading(false);
  }

  async function markConfirmed(appointmentId: string) {
    try {
      // We don't have a dedicated endpoint so we'll just update the appointment
      // For now, mark it via a simple approach
      const res = await fetch(`/api/appointments`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: appointmentId, confirmStatus: "confirmed_day" }),
      });
      // Also log as outbound call
      await fetch("/api/outbound-calls", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ callType: "confirmation", result: "confirmed" }),
      });
      loadTasks();
    } catch (e) { console.error(e); }
  }

  if (!session) return null;

  function formatTime(time: string): string {
    const [h, m] = time.split(":");
    const hour = parseInt(h);
    const ampm = hour >= 12 ? "PM" : "AM";
    const display = hour > 12 ? hour - 12 : hour === 0 ? 12 : hour;
    return `${display}:${m} ${ampm}`;
  }

  return (
    <div className="flex h-screen">
      <Sidebar />
      <main className="flex-1 bg-gray-50 overflow-auto">
        <div className="p-8">
          <div className="mb-6">
            <h1 className="text-3xl font-bold text-navy">Appointment Confirmations</h1>
            <p className="text-gray-500 mt-1">Confirm today&apos;s appointments — 3-touch protocol</p>
          </div>

          {loading ? (
            <div className="text-gray-400 text-center py-20">Loading...</div>
          ) : tasks.length > 0 ? (
            <div className="space-y-3">
              {tasks.map(t => (
                <div key={t.id} className="bg-white rounded-xl shadow-sm border p-5 flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    <div className={`w-3 h-3 rounded-full ${t.cancelCount >= 2 ? "bg-red-500" : "bg-amber-400"}`} />
                    <div>
                      <div className="font-semibold text-navy">{t.patientName || "Unknown"}</div>
                      <div className="text-sm text-gray-500">
                        {formatTime(t.startTime)} &middot; {t.procedureName} &middot; {t.operatoryName}
                      </div>
                      {t.cancelCount >= 2 && (
                        <div className="text-xs text-red-500 font-medium mt-1">
                          High risk: {t.cancelCount} previous cancellations
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold text-navy">${t.productionValue}</span>
                    <button onClick={() => markConfirmed(t.id)}
                      className="px-4 py-2 bg-emerald-500 text-white rounded-lg text-sm font-medium hover:bg-emerald-600">
                      Confirmed
                    </button>
                    <button onClick={() => {
                      // Log a no-answer outbound call
                      fetch("/api/outbound-calls", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ callType: "confirmation", result: "no_answer" }),
                      });
                    }}
                      className="px-4 py-2 bg-gray-200 text-gray-700 rounded-lg text-sm font-medium hover:bg-gray-300">
                      No Answer
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-20 bg-white rounded-xl border">
              <div className="text-4xl mb-3">all confirmed</div>
              <div className="text-gray-400 text-lg">All appointments are confirmed for today!</div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}

"use client";

import { useSession } from "next-auth/react";
import { useEffect, useState } from "react";
import Sidebar from "@/components/Sidebar";
import { CALL_TYPES } from "@/lib/scripts";

export default function CallLogPage() {
  const { data: session } = useSession();
  const [calls, setCalls] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterType, setFilterType] = useState("");
  const [filterOutcome, setFilterOutcome] = useState("");

  useEffect(() => {
    const params = new URLSearchParams();
    if (filterType) params.set("type", filterType);
    if (filterOutcome) params.set("outcome", filterOutcome);
    params.set("limit", "100");

    fetch(`/api/calls?${params}`)
      .then((r) => r.json())
      .then((data) => {
        setCalls(data);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [filterType, filterOutcome]);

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
          <h1 className="text-3xl font-bold text-navy mb-6">Call Log</h1>

          <div className="flex gap-4 mb-6">
            <select
              value={filterType}
              onChange={(e) => setFilterType(e.target.value)}
              className="px-4 py-2 rounded-lg border border-gray-300 bg-white text-sm"
            >
              <option value="">All Call Types</option>
              {CALL_TYPES.map((ct) => (
                <option key={ct.id} value={ct.id}>
                  {ct.name}
                </option>
              ))}
            </select>
            <select
              value={filterOutcome}
              onChange={(e) => setFilterOutcome(e.target.value)}
              className="px-4 py-2 rounded-lg border border-gray-300 bg-white text-sm"
            >
              <option value="">All Outcomes</option>
              <option value="appointment_booked">Appointment Booked</option>
              <option value="rescheduled">Rescheduled</option>
              <option value="callback_needed">Callback Needed</option>
              <option value="no_action">No Action</option>
              <option value="routed_clinical">Routed Clinical</option>
              <option value="routed_billing">Routed Billing</option>
              <option value="information_only">Information Only</option>
            </select>
          </div>

          {loading ? (
            <div className="text-gray-400 text-center py-20">Loading...</div>
          ) : (
            <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
              <table className="w-full">
                <thead>
                  <tr className="bg-gray-50 text-left text-sm text-gray-500">
                    <th className="px-4 py-3 font-medium">Date/Time</th>
                    <th className="px-4 py-3 font-medium">Type</th>
                    <th className="px-4 py-3 font-medium">Patient</th>
                    <th className="px-4 py-3 font-medium">Staff</th>
                    <th className="px-4 py-3 font-medium">Outcome</th>
                    <th className="px-4 py-3 font-medium">Duration</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {calls.map((c: any) => {
                    const duration =
                      c.callEnd
                        ? Math.round(
                            (new Date(c.callEnd).getTime() -
                              new Date(c.callStart).getTime()) /
                              60000
                          )
                        : null;
                    return (
                      <tr key={c.id} className="hover:bg-gray-50">
                        <td className="px-4 py-3 text-sm">
                          {new Date(c.callStart).toLocaleDateString()}{" "}
                          {new Date(c.callStart).toLocaleTimeString([], {
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </td>
                        <td className="px-4 py-3 text-sm font-medium">
                          {callTypeMap[c.callType] || c.callType}
                        </td>
                        <td className="px-4 py-3 text-sm">
                          {c.patient
                            ? `${c.patient.firstName} ${c.patient.lastName}`
                            : "-"}
                        </td>
                        <td className="px-4 py-3 text-sm">{c.user?.name}</td>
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
                              : "in progress"}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-sm text-gray-500">
                          {duration !== null ? `${duration} min` : "-"}
                        </td>
                      </tr>
                    );
                  })}
                  {calls.length === 0 && (
                    <tr>
                      <td
                        colSpan={6}
                        className="px-4 py-12 text-center text-gray-400"
                      >
                        No calls found
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}

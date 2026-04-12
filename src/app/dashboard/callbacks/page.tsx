"use client";

import { useSession } from "next-auth/react";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Sidebar from "@/components/Sidebar";
import { CALL_TYPES } from "@/lib/scripts";

export default function CallbacksPage() {
  const { data: session } = useSession();
  const [callbacks, setCallbacks] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const router = useRouter();

  const callTypeMap: Record<string, string> = {};
  CALL_TYPES.forEach((ct) => {
    callTypeMap[ct.id] = ct.name;
  });

  useEffect(() => {
    fetch("/api/callbacks")
      .then((r) => r.json())
      .then((data) => {
        setCallbacks(Array.isArray(data) ? data : []);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  function startCallback(cb: any) {
    router.push(`/call/missed_callback?callId=new`);
  }

  if (!session) return null;

  return (
    <div className="flex h-screen">
      <Sidebar />
      <main className="flex-1 bg-gray-50 overflow-auto">
        <div className="p-8">
          <h1 className="text-3xl font-bold text-navy mb-2">
            Call-back Queue
          </h1>
          <p className="text-gray-500 mb-6">
            Sorted by priority: new patients first
          </p>

          {loading ? (
            <div className="text-gray-400 text-center py-20">Loading...</div>
          ) : callbacks.length === 0 ? (
            <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-12 text-center text-gray-400">
              No callbacks needed — great work!
            </div>
          ) : (
            <div className="space-y-3">
              {callbacks.map((cb) => (
                <div
                  key={cb.id}
                  className="bg-white rounded-xl shadow-sm border border-gray-100 p-4 flex items-center justify-between"
                >
                  <div className="flex items-center gap-4">
                    <div
                      className={`w-3 h-3 rounded-full ${
                        cb.callType === "new_patient"
                          ? "bg-emerald-500"
                          : cb.callType === "emergency"
                          ? "bg-red-500"
                          : "bg-amber-500"
                      }`}
                    />
                    <div>
                      <div className="font-medium text-navy">
                        {cb.patient
                          ? `${cb.patient.firstName} ${cb.patient.lastName}`
                          : "Unknown Caller"}
                        <span className="text-gray-400 text-sm ml-2">
                          {cb.patient?.phone || ""}
                        </span>
                      </div>
                      <div className="text-sm text-gray-500">
                        {callTypeMap[cb.callType] || cb.callType} —{" "}
                        {cb.outcome?.replace(/_/g, " ")} —{" "}
                        {new Date(cb.callStart).toLocaleString()}
                      </div>
                      <div className="text-xs text-gray-400">
                        Handled by: {cb.user?.name}
                      </div>
                    </div>
                  </div>
                  <button
                    onClick={() => startCallback(cb)}
                    className="px-4 py-2 bg-teal text-white rounded-lg font-medium hover:bg-teal-dark transition text-sm"
                  >
                    Call Back
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}

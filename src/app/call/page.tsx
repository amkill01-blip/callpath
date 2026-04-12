"use client";

import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import Sidebar from "@/components/Sidebar";
import { CALL_TYPES } from "@/lib/scripts";

export default function CallSelectorPage() {
  const { data: session } = useSession();
  const router = useRouter();

  async function startCall(callType: string) {
    try {
      const res = await fetch("/api/calls", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ callType }),
      });
      const call = await res.json();
      router.push(`/call/${callType}?callId=${call.id}`);
    } catch (error) {
      console.error("Failed to start call:", error);
    }
  }

  if (!session) return null;

  return (
    <div className="flex h-screen">
      <Sidebar />
      <main className="flex-1 bg-gray-50 overflow-auto">
        <div className="p-8">
          <div className="mb-8">
            <h1 className="text-3xl font-bold text-navy">
              Incoming Call
            </h1>
            <p className="text-gray-500 mt-1">
              Select the call type to begin your guided flow
            </p>
          </div>

          <div className="text-center mb-6 bg-white rounded-xl p-6 shadow-sm border border-gray-100">
            <p className="text-lg text-gray-600">
              📞 &quot;Thank you for calling{" "}
              <span className="font-semibold text-navy">
                {(session.user as any)?.practiceName}
              </span>
              , this is{" "}
              <span className="font-semibold text-navy">
                {session.user?.name}
              </span>{" "}
              — how can I help you today?&quot;
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {CALL_TYPES.map((ct) => (
              <button
                key={ct.id}
                onClick={() => startCall(ct.id)}
                className={`${ct.bgColor} ${ct.color} rounded-xl p-5 text-left transition-all hover:scale-[1.02] hover:shadow-lg active:scale-[0.98] min-h-[100px] flex flex-col justify-between`}
              >
                <div className="flex items-center gap-3">
                  <span className="text-2xl">{ct.icon}</span>
                  <div>
                    <div className="text-lg font-bold">{ct.name}</div>
                    <div className="text-sm opacity-90">{ct.description}</div>
                  </div>
                </div>
                <div className="mt-3">
                  <span
                    className={`inline-block text-xs font-semibold px-2 py-0.5 rounded-full ${
                      ct.priority === "CRITICAL"
                        ? "bg-white/30"
                        : ct.priority === "HIGH"
                        ? "bg-white/20"
                        : "bg-white/10"
                    }`}
                  >
                    {ct.priority} PRIORITY
                  </span>
                </div>
              </button>
            ))}
          </div>
        </div>
      </main>
    </div>
  );
}

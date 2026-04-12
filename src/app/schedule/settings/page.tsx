"use client";

import { useSession } from "next-auth/react";
import { useState, useEffect } from "react";
import Sidebar from "@/components/Sidebar";

export default function ScheduleSettingsPage() {
  const { data: session } = useSession();
  const [config, setConfig] = useState<any>(null);
  const [operatories, setOperatories] = useState<any[]>([]);
  const [procedures, setProcedures] = useState<any[]>([]);
  const [activeTab, setActiveTab] = useState<"general" | "operatories" | "procedures">("general");
  const [saving, setSaving] = useState(false);
  const [newOpName, setNewOpName] = useState("");
  const [newOpType, setNewOpType] = useState("general");

  useEffect(() => {
    loadAll();
  }, []);

  async function loadAll() {
    const [cfgRes, opsRes, procsRes] = await Promise.all([
      fetch("/api/schedule-config"),
      fetch("/api/operatories"),
      fetch("/api/procedures"),
    ]);
    setConfig(await cfgRes.json());
    setOperatories(await opsRes.json());
    setProcedures(await procsRes.json());
  }

  async function saveConfig() {
    setSaving(true);
    await fetch("/api/schedule-config", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(config),
    });
    setSaving(false);
  }

  async function addOperatory() {
    if (!newOpName) return;
    await fetch("/api/operatories", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: newOpName, type: newOpType }),
    });
    setNewOpName("");
    const res = await fetch("/api/operatories");
    setOperatories(await res.json());
  }

  async function updateOperatory(id: string, data: any) {
    await fetch("/api/operatories", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, ...data }),
    });
    const res = await fetch("/api/operatories");
    setOperatories(await res.json());
  }

  async function updateProcedure(id: string, data: any) {
    await fetch("/api/procedures", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, ...data }),
    });
    const res = await fetch("/api/procedures");
    setProcedures(await res.json());
  }

  if (!session) return null;
  const user = session.user as any;
  if (user.role !== "manager") {
    return (
      <div className="flex h-screen">
        <Sidebar />
        <main className="flex-1 bg-gray-50 flex items-center justify-center">
          <div className="text-gray-400 text-lg">Manager access only</div>
        </main>
      </div>
    );
  }

  return (
    <div className="flex h-screen">
      <Sidebar />
      <main className="flex-1 bg-gray-50 overflow-auto">
        <div className="p-8">
          <h1 className="text-3xl font-bold text-navy mb-2">Schedule Settings</h1>
          <p className="text-gray-500 mb-6">Configure operatories, procedures, and scheduling rules</p>

          {/* Tabs */}
          <div className="flex gap-1 bg-white rounded-lg border p-1 w-fit mb-6">
            {(["general", "operatories", "procedures"] as const).map(tab => (
              <button key={tab} onClick={() => setActiveTab(tab)}
                className={`px-4 py-2 rounded-md text-sm font-medium transition capitalize ${
                  activeTab === tab ? "bg-teal text-white" : "text-gray-600 hover:bg-gray-50"
                }`}>{tab}</button>
            ))}
          </div>

          {/* General Settings */}
          {activeTab === "general" && config && (
            <div className="bg-white rounded-xl shadow-sm border p-6 max-w-2xl">
              <h2 className="text-lg font-semibold text-navy mb-4">Practice Schedule</h2>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Start Time</label>
                  <input type="time" value={config.startTime} onChange={(e) => setConfig({ ...config, startTime: e.target.value })}
                    className="w-full px-4 py-3 rounded-lg border border-gray-300" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">End Time</label>
                  <input type="time" value={config.endTime} onChange={(e) => setConfig({ ...config, endTime: e.target.value })}
                    className="w-full px-4 py-3 rounded-lg border border-gray-300" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Daily Production Target ($)</label>
                  <input type="number" value={config.dailyProductionTarget}
                    onChange={(e) => setConfig({ ...config, dailyProductionTarget: parseInt(e.target.value) })}
                    className="w-full px-4 py-3 rounded-lg border border-gray-300" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Max Per Half-Day (4+1 Rule)</label>
                  <input type="number" value={config.maxPerHalfDay}
                    onChange={(e) => setConfig({ ...config, maxPerHalfDay: parseInt(e.target.value) })}
                    className="w-full px-4 py-3 rounded-lg border border-gray-300" />
                </div>
              </div>

              <h3 className="text-md font-semibold text-navy mt-6 mb-3">Anchor Windows</h3>
              <p className="text-sm text-gray-500 mb-3">Prime time slots for high-production procedures</p>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Morning Start</label>
                  <input type="time" value={config.anchorMorningStart}
                    onChange={(e) => setConfig({ ...config, anchorMorningStart: e.target.value })}
                    className="w-full px-4 py-3 rounded-lg border border-gray-300" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Morning End</label>
                  <input type="time" value={config.anchorMorningEnd}
                    onChange={(e) => setConfig({ ...config, anchorMorningEnd: e.target.value })}
                    className="w-full px-4 py-3 rounded-lg border border-gray-300" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Afternoon Start</label>
                  <input type="time" value={config.anchorAfternoonStart}
                    onChange={(e) => setConfig({ ...config, anchorAfternoonStart: e.target.value })}
                    className="w-full px-4 py-3 rounded-lg border border-gray-300" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Afternoon End</label>
                  <input type="time" value={config.anchorAfternoonEnd}
                    onChange={(e) => setConfig({ ...config, anchorAfternoonEnd: e.target.value })}
                    className="w-full px-4 py-3 rounded-lg border border-gray-300" />
                </div>
              </div>

              <div className="mt-4">
                <label className="block text-sm font-medium text-gray-700 mb-1">Emergency Slot Time</label>
                <input type="time" value={config.emergencySlotTime}
                  onChange={(e) => setConfig({ ...config, emergencySlotTime: e.target.value })}
                  className="w-48 px-4 py-3 rounded-lg border border-gray-300" />
              </div>

              <button onClick={saveConfig} disabled={saving}
                className="mt-6 px-6 py-3 bg-teal text-white rounded-lg font-bold hover:opacity-90 disabled:opacity-50">
                {saving ? "Saving..." : "Save Settings"}
              </button>
            </div>
          )}

          {/* Operatories */}
          {activeTab === "operatories" && (
            <div className="max-w-2xl">
              <div className="bg-white rounded-xl shadow-sm border p-6 mb-4">
                <h2 className="text-lg font-semibold text-navy mb-4">Chairs / Operatories</h2>
                <div className="space-y-2">
                  {operatories.map(op => (
                    <div key={op.id} className="flex items-center gap-3 p-3 rounded-lg bg-gray-50">
                      <input type="text" value={op.name}
                        onChange={(e) => updateOperatory(op.id, { name: e.target.value })}
                        className="flex-1 px-3 py-2 rounded border border-gray-300 text-sm" />
                      <select value={op.type}
                        onChange={(e) => updateOperatory(op.id, { type: e.target.value })}
                        className="px-3 py-2 rounded border border-gray-300 text-sm">
                        <option value="general">General</option>
                        <option value="hygiene">Hygiene</option>
                        <option value="surgical">Surgical</option>
                      </select>
                      <button onClick={() => updateOperatory(op.id, { active: false })}
                        className="text-xs text-red-500 hover:text-red-700 px-2">Remove</button>
                    </div>
                  ))}
                </div>
              </div>

              <div className="bg-white rounded-xl shadow-sm border p-6">
                <h3 className="font-semibold text-navy mb-3">Add Chair</h3>
                <div className="flex gap-3">
                  <input type="text" value={newOpName} onChange={(e) => setNewOpName(e.target.value)}
                    placeholder="Chair name (e.g. Chair 9)"
                    className="flex-1 px-4 py-3 rounded-lg border border-gray-300" />
                  <select value={newOpType} onChange={(e) => setNewOpType(e.target.value)}
                    className="px-4 py-3 rounded-lg border border-gray-300">
                    <option value="general">General</option>
                    <option value="hygiene">Hygiene</option>
                    <option value="surgical">Surgical</option>
                  </select>
                  <button onClick={addOperatory} className="px-6 py-3 bg-teal text-white rounded-lg font-medium hover:opacity-90">
                    Add
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Procedures */}
          {activeTab === "procedures" && (
            <div className="bg-white rounded-xl shadow-sm border overflow-hidden">
              <table className="w-full">
                <thead>
                  <tr className="bg-gray-50 text-left text-sm text-gray-500">
                    <th className="px-4 py-3 font-medium">Procedure</th>
                    <th className="px-4 py-3 font-medium">CDT Code</th>
                    <th className="px-4 py-3 font-medium">Category</th>
                    <th className="px-4 py-3 font-medium text-right">Duration (min)</th>
                    <th className="px-4 py-3 font-medium text-right">Production ($)</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {procedures.map(proc => (
                    <tr key={proc.id} className="hover:bg-gray-50">
                      <td className="px-4 py-3 text-sm font-medium">{proc.name}</td>
                      <td className="px-4 py-3 text-sm text-gray-500">{proc.code}</td>
                      <td className="px-4 py-3 text-sm">
                        <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                          proc.category === "anchor" ? "bg-navy/10 text-navy" : "bg-teal/10 text-teal"
                        }`}>{proc.category}</span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <input type="number" value={proc.defaultDuration}
                          onChange={(e) => updateProcedure(proc.id, { defaultDuration: parseInt(e.target.value) })}
                          className="w-20 px-2 py-1 rounded border border-gray-300 text-sm text-right" />
                      </td>
                      <td className="px-4 py-3 text-right">
                        <input type="number" value={proc.productionValue}
                          onChange={(e) => updateProcedure(proc.id, { productionValue: parseInt(e.target.value) })}
                          className="w-24 px-2 py-1 rounded border border-gray-300 text-sm text-right" />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}

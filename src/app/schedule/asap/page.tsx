"use client";

import { useSession } from "next-auth/react";
import { useState, useEffect } from "react";
import Sidebar from "@/components/Sidebar";
import Link from "next/link";

export default function ASAPListPage() {
  const { data: session } = useSession();
  const [entries, setEntries] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [saving, setSaving] = useState(false);
  const [procedures, setProcedures] = useState<any[]>([]);

  // Add form
  const [patientName, setPatientName] = useState("");
  const [patientPhone, setPatientPhone] = useState("");
  const [procedureName, setProcedureName] = useState("");
  const [category, setCategory] = useState("wave");
  const [duration, setDuration] = useState(30);
  const [productionValue, setProductionValue] = useState(0);
  const [preferredTimes, setPreferredTimes] = useState("any");
  const [notes, setNotes] = useState("");
  const [patientId, setPatientId] = useState("");
  const [patientSearch, setPatientSearch] = useState("");
  const [patientResults, setPatientResults] = useState<any[]>([]);

  useEffect(() => {
    loadData();
    fetch("/api/procedures").then(r => r.json()).then(setProcedures).catch(() => {});
  }, []);

  async function loadData() {
    try {
      const res = await fetch("/api/asap-list");
      setEntries(await res.json());
    } catch (e) { console.error(e); }
    setLoading(false);
  }

  async function searchPatient(q: string) {
    setPatientSearch(q);
    if (q.length < 2) { setPatientResults([]); return; }
    const res = await fetch(`/api/patients/search?q=${encodeURIComponent(q)}`);
    setPatientResults(await res.json());
  }

  function selectProcedure(proc: any) {
    setProcedureName(proc.name);
    setCategory(proc.category);
    setDuration(proc.defaultDuration);
    setProductionValue(proc.productionValue);
  }

  async function addEntry() {
    if (!patientName) return;
    setSaving(true);
    try {
      await fetch("/api/asap-list", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ patientId: patientId || null, patientName, patientPhone, procedureName, category, duration, productionValue, preferredTimes, notes }),
      });
      setShowAdd(false);
      setPatientName(""); setPatientPhone(""); setProcedureName(""); setNotes("");
      setPatientId(""); setPatientSearch("");
      loadData();
    } catch (e) { console.error(e); }
    setSaving(false);
  }

  async function removeEntry(id: string) {
    await fetch("/api/asap-list", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, active: false }),
    });
    loadData();
  }

  if (!session) return null;

  return (
    <div className="flex h-screen">
      <Sidebar />
      <main className="flex-1 bg-gray-50 overflow-auto">
        <div className="p-8">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h1 className="text-3xl font-bold text-navy">ASAP / Short-Notice List</h1>
              <p className="text-gray-500 mt-1">Patients ready to fill cancellation gaps — ranked by production value</p>
            </div>
            <button onClick={() => setShowAdd(true)}
              className="px-6 py-3 bg-teal text-white rounded-lg font-bold hover:opacity-90">
              + Add Patient
            </button>
          </div>

          {loading ? (
            <div className="text-gray-400 text-center py-20">Loading...</div>
          ) : entries.length > 0 ? (
            <div className="space-y-3">
              {entries.map((entry, i) => (
                <div key={entry.id} className={`bg-white rounded-xl shadow-sm border p-5 flex items-center justify-between ${i === 0 ? "border-teal border-2" : ""}`}>
                  <div className="flex items-center gap-4">
                    <div className={`w-10 h-10 rounded-full flex items-center justify-center font-bold text-sm ${
                      entry.category === "anchor" ? "bg-navy text-white" : "bg-teal/10 text-teal"
                    }`}>
                      ${entry.productionValue > 999 ? `${(entry.productionValue / 1000).toFixed(1)}k` : entry.productionValue}
                    </div>
                    <div>
                      <div className="font-semibold text-navy">{entry.patientName}</div>
                      <div className="text-sm text-gray-500">
                        {entry.procedureName || "Any procedure"} &middot; {entry.duration}min &middot;
                        <span className="capitalize"> {entry.preferredTimes}</span>
                      </div>
                      {entry.patientPhone && <div className="text-xs text-gray-400">{entry.patientPhone}</div>}
                      {entry.notes && <div className="text-xs text-gray-400 mt-1">{entry.notes}</div>}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                      entry.category === "anchor" ? "bg-navy/10 text-navy" : "bg-teal/10 text-teal"
                    }`}>{entry.category}</span>
                    <Link href={`/schedule/book?patientName=${encodeURIComponent(entry.patientName)}&patientPhone=${encodeURIComponent(entry.patientPhone || "")}&patientId=${entry.patientId || ""}`}
                      className="text-xs bg-teal text-white px-3 py-1.5 rounded-lg font-medium hover:opacity-90">
                      Book Now
                    </Link>
                    <button onClick={() => removeEntry(entry.id)}
                      className="text-xs text-gray-400 hover:text-red-500 px-2 py-1">Remove</button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-20 bg-white rounded-xl border">
              <div className="text-gray-400 text-lg mb-2">No patients on the ASAP list</div>
              <p className="text-gray-400 text-sm mb-4">Add patients who want to be called if a slot opens up.</p>
              <button onClick={() => setShowAdd(true)} className="px-6 py-2 bg-teal text-white rounded-lg font-medium hover:opacity-90">
                Add First Patient
              </button>
            </div>
          )}
        </div>

        {/* Add Modal */}
        {showAdd && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
            <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg p-6 m-4">
              <h2 className="text-2xl font-bold text-navy mb-4">Add to ASAP List</h2>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-1">Patient *</label>
                  <input type="text" value={patientSearch || patientName}
                    onChange={(e) => { setPatientName(e.target.value); searchPatient(e.target.value); }}
                    placeholder="Search or enter patient name..."
                    className="w-full px-4 py-3 rounded-lg border border-gray-300" />
                  {patientResults.length > 0 && (
                    <div className="mt-1 border rounded-lg divide-y max-h-32 overflow-auto">
                      {patientResults.map((p: any) => (
                        <button key={p.id} onClick={() => {
                          setPatientId(p.id); setPatientName(`${p.firstName} ${p.lastName}`);
                          setPatientPhone(p.phone); setPatientSearch(`${p.firstName} ${p.lastName}`);
                          setPatientResults([]);
                        }} className="w-full text-left px-3 py-2 hover:bg-teal-light text-sm">
                          {p.firstName} {p.lastName} <span className="text-gray-400">{p.phone}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
                <input type="tel" value={patientPhone} onChange={(e) => setPatientPhone(e.target.value)}
                  placeholder="Phone" className="w-full px-4 py-3 rounded-lg border border-gray-300" />
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-1">Procedure</label>
                  <div className="grid grid-cols-3 gap-1 max-h-32 overflow-auto">
                    {procedures.slice(0, 12).map(p => (
                      <button key={p.id} onClick={() => selectProcedure(p)}
                        className={`text-xs p-1.5 rounded border transition ${procedureName === p.name ? "border-teal bg-teal-light" : "border-gray-200 hover:border-teal"}`}>
                        {p.name}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-gray-500 mb-1">Preferred Time</label>
                    <select value={preferredTimes} onChange={(e) => setPreferredTimes(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-gray-300 text-sm">
                      <option value="any">Any Time</option>
                      <option value="morning">Morning</option>
                      <option value="afternoon">Afternoon</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-500 mb-1">Duration (min)</label>
                    <input type="number" value={duration} onChange={(e) => setDuration(parseInt(e.target.value))}
                      className="w-full px-3 py-2 rounded-lg border border-gray-300 text-sm" />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-500 mb-1">Production $</label>
                    <input type="number" value={productionValue} onChange={(e) => setProductionValue(parseInt(e.target.value))}
                      className="w-full px-3 py-2 rounded-lg border border-gray-300 text-sm" />
                  </div>
                </div>
                <textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Notes..."
                  rows={2} className="w-full px-4 py-3 rounded-lg border border-gray-300 text-sm resize-none" />
              </div>
              <div className="flex gap-3 mt-6">
                <button onClick={() => setShowAdd(false)}
                  className="flex-1 py-3 border border-gray-300 rounded-lg font-medium text-gray-700 hover:bg-gray-50">Cancel</button>
                <button onClick={addEntry} disabled={!patientName || saving}
                  className="flex-1 py-3 bg-teal text-white font-bold rounded-lg hover:opacity-90 disabled:opacity-50">
                  {saving ? "Saving..." : "Add to List"}
                </button>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

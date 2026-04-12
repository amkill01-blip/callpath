"use client";

import { useSession } from "next-auth/react";
import { useState, useEffect } from "react";
import Sidebar from "@/components/Sidebar";
import Link from "next/link";

interface AIAgent {
  id: string;
  name: string;
  provider: string;
  phoneNumber: string;
  greeting: string;
  personality: string;
  voiceId: string;
  active: boolean;
  escalateEmergency: boolean;
  escalateOnRequest: boolean;
  escalateComplaint: boolean;
  maxAttempts: number;
  transferNumbers: string;
  afterHoursEnabled: boolean;
  afterHoursMessage: string;
  createdAt: string;
  stats: {
    totalCalls: number;
    appointmentsBooked: number;
    conversionRate: number;
    transferred: number;
    transferRate: number;
    avgDuration: number;
    newPatients: number;
    totalProduction: number;
    satisfactionRate: number;
  };
}

const VOICES = [
  { id: "21m00Tcm4TlvDq8ikWAM", name: "Rachel (Warm Female)", desc: "Natural, friendly" },
  { id: "EXAVITQu4vr4xnSDxMaL", name: "Sarah (Professional Female)", desc: "Clear, professional" },
  { id: "pNInz6obpgDQGcFmaJgB", name: "Adam (Calm Male)", desc: "Reassuring, steady" },
  { id: "ErXwobaYiN019PkySvjV", name: "Antoni (Friendly Male)", desc: "Warm, approachable" },
];

export default function AIAgentsPage() {
  const { data: session } = useSession();
  const [agents, setAgents] = useState<AIAgent[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [showEdit, setShowEdit] = useState<AIAgent | null>(null);
  const [saving, setSaving] = useState(false);

  // Create form
  const [formName, setFormName] = useState("AI Receptionist");
  const [formGreeting, setFormGreeting] = useState("Thank you for calling! How can I help you today?");
  const [formVoice, setFormVoice] = useState("21m00Tcm4TlvDq8ikWAM");
  const [formEscEmergency, setFormEscEmergency] = useState(true);
  const [formEscRequest, setFormEscRequest] = useState(true);
  const [formEscComplaint, setFormEscComplaint] = useState(true);
  const [formMaxAttempts, setFormMaxAttempts] = useState(3);
  const [formTransferName, setFormTransferName] = useState("");
  const [formTransferPhone, setFormTransferPhone] = useState("");
  const [formAfterHours, setFormAfterHours] = useState(true);

  useEffect(() => { loadAgents(); }, []);

  async function loadAgents() {
    setLoading(true);
    try {
      const res = await fetch("/api/ai-agents");
      setAgents(await res.json());
    } catch (e) { console.error(e); }
    setLoading(false);
  }

  function openEdit(agent: AIAgent) {
    setFormName(agent.name);
    setFormGreeting(agent.greeting);
    setFormVoice(agent.voiceId || "21m00Tcm4TlvDq8ikWAM");
    setFormEscEmergency(agent.escalateEmergency);
    setFormEscRequest(agent.escalateOnRequest);
    setFormEscComplaint(agent.escalateComplaint);
    setFormMaxAttempts(agent.maxAttempts);
    setFormAfterHours(agent.afterHoursEnabled);
    const transfers = JSON.parse(agent.transferNumbers || "[]");
    setFormTransferName(transfers[0]?.name || "");
    setFormTransferPhone(transfers[0]?.phone || "");
    setShowEdit(agent);
  }

  async function createAgent() {
    setSaving(true);
    try {
      await fetch("/api/ai-agents", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: formName,
          greeting: formGreeting,
          voiceId: formVoice,
          escalateEmergency: formEscEmergency,
          escalateOnRequest: formEscRequest,
          escalateComplaint: formEscComplaint,
          maxAttempts: formMaxAttempts,
          transferNumbers: formTransferPhone ? [{ name: formTransferName, phone: formTransferPhone, role: "front_desk" }] : [],
          afterHoursEnabled: formAfterHours,
        }),
      });
      setShowCreate(false);
      loadAgents();
    } catch (e) { console.error(e); }
    setSaving(false);
  }

  async function updateAgent() {
    if (!showEdit) return;
    setSaving(true);
    try {
      await fetch("/api/ai-agents", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: showEdit.id,
          name: formName,
          greeting: formGreeting,
          voiceId: formVoice,
          escalateEmergency: formEscEmergency,
          escalateOnRequest: formEscRequest,
          escalateComplaint: formEscComplaint,
          maxAttempts: formMaxAttempts,
          transferNumbers: formTransferPhone ? [{ name: formTransferName, phone: formTransferPhone, role: "front_desk" }] : [],
          afterHoursEnabled: formAfterHours,
        }),
      });
      setShowEdit(null);
      loadAgents();
    } catch (e) { console.error(e); }
    setSaving(false);
  }

  async function toggleAgent(agent: AIAgent) {
    await fetch("/api/ai-agents", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: agent.id, active: !agent.active }),
    });
    loadAgents();
  }

  if (!session) return null;
  const user = session.user as any;

  function renderForm(isEdit: boolean) {
    return (
      <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
        <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl p-6 m-4 max-h-[90vh] overflow-auto">
          <h2 className="text-2xl font-bold text-navy mb-4">
            {isEdit ? "Edit AI Agent" : "Create AI Agent"}
          </h2>

          <div className="space-y-4">
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-1">Agent Name</label>
              <input type="text" value={formName} onChange={e => setFormName(e.target.value)}
                className="w-full px-4 py-3 rounded-lg border border-gray-300" />
              <p className="text-xs text-gray-400 mt-1">This is what callers will hear: &quot;This is [name]&quot;</p>
            </div>

            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-1">Greeting</label>
              <textarea value={formGreeting} onChange={e => setFormGreeting(e.target.value)} rows={2}
                className="w-full px-4 py-3 rounded-lg border border-gray-300 text-sm resize-none" />
            </div>

            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">Voice</label>
              <div className="grid grid-cols-2 gap-2">
                {VOICES.map(v => (
                  <button key={v.id} onClick={() => setFormVoice(v.id)}
                    className={`p-3 rounded-lg text-left border transition ${
                      formVoice === v.id ? "bg-teal text-white border-teal" : "bg-white border-gray-300 hover:border-teal"
                    }`}>
                    <div className="text-sm font-medium">{v.name}</div>
                    <div className={`text-xs ${formVoice === v.id ? "text-teal-100" : "text-gray-400"}`}>{v.desc}</div>
                  </button>
                ))}
              </div>
            </div>

            <div className="border-t pt-4">
              <label className="block text-sm font-semibold text-gray-700 mb-2">Transfer To (When Escalating)</label>
              <div className="grid grid-cols-2 gap-3">
                <input type="text" value={formTransferName} onChange={e => setFormTransferName(e.target.value)}
                  placeholder="Staff name" className="px-4 py-3 rounded-lg border border-gray-300 text-sm" />
                <input type="text" value={formTransferPhone} onChange={e => setFormTransferPhone(e.target.value)}
                  placeholder="Phone number" className="px-4 py-3 rounded-lg border border-gray-300 text-sm" />
              </div>
            </div>

            <div className="border-t pt-4">
              <label className="block text-sm font-semibold text-gray-700 mb-2">Escalation Rules</label>
              <div className="space-y-2">
                <label className="flex items-center gap-3 cursor-pointer">
                  <input type="checkbox" checked={formEscEmergency} onChange={e => setFormEscEmergency(e.target.checked)}
                    className="w-4 h-4 rounded border-gray-300 text-teal" />
                  <div>
                    <span className="text-sm font-medium">Always transfer emergencies</span>
                    <span className="text-xs text-gray-400 ml-2">Pain, swelling, trauma</span>
                  </div>
                </label>
                <label className="flex items-center gap-3 cursor-pointer">
                  <input type="checkbox" checked={formEscRequest} onChange={e => setFormEscRequest(e.target.checked)}
                    className="w-4 h-4 rounded border-gray-300 text-teal" />
                  <div>
                    <span className="text-sm font-medium">Transfer when patient asks for a person</span>
                  </div>
                </label>
                <label className="flex items-center gap-3 cursor-pointer">
                  <input type="checkbox" checked={formEscComplaint} onChange={e => setFormEscComplaint(e.target.checked)}
                    className="w-4 h-4 rounded border-gray-300 text-teal" />
                  <div>
                    <span className="text-sm font-medium">Transfer complaints/frustrated callers</span>
                  </div>
                </label>
              </div>
              <div className="mt-3">
                <label className="text-sm font-medium text-gray-700">Max clarification attempts before transfer</label>
                <select value={formMaxAttempts} onChange={e => setFormMaxAttempts(parseInt(e.target.value))}
                  className="ml-3 px-3 py-1.5 rounded-lg border border-gray-300 text-sm">
                  <option value={2}>2</option>
                  <option value={3}>3</option>
                  <option value={4}>4</option>
                  <option value={5}>5</option>
                </select>
              </div>
            </div>

            <div className="border-t pt-4">
              <label className="flex items-center gap-3 cursor-pointer">
                <input type="checkbox" checked={formAfterHours} onChange={e => setFormAfterHours(e.target.checked)}
                  className="w-4 h-4 rounded border-gray-300 text-teal" />
                <div>
                  <span className="text-sm font-medium">Enable after-hours answering</span>
                  <p className="text-xs text-gray-400">AI takes messages and books appointments 24/7</p>
                </div>
              </label>
            </div>
          </div>

          <div className="flex gap-3 mt-6">
            <button onClick={() => { setShowCreate(false); setShowEdit(null); }}
              className="flex-1 py-3 border border-gray-300 rounded-lg font-medium text-gray-700 hover:bg-gray-50">
              Cancel
            </button>
            <button onClick={isEdit ? updateAgent : createAgent} disabled={saving || !formName}
              className="flex-1 py-3 bg-teal text-white font-bold rounded-lg hover:opacity-90 disabled:opacity-50">
              {saving ? "Saving..." : isEdit ? "Update Agent" : "Create Agent"}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen">
      <Sidebar />
      <main className="flex-1 bg-gray-50 overflow-auto">
        <div className="p-8">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h1 className="text-3xl font-bold text-navy">AI Phone Agents</h1>
              <p className="text-gray-500 mt-1">Manage your AI receptionists that answer and route calls</p>
            </div>
            {user.role === "manager" && (
              <button onClick={() => {
                setFormName("AI Receptionist");
                setFormGreeting("Thank you for calling! How can I help you today?");
                setFormVoice("21m00Tcm4TlvDq8ikWAM");
                setFormTransferName("");
                setFormTransferPhone("");
                setShowCreate(true);
              }}
                className="px-6 py-3 bg-teal text-white rounded-lg font-bold text-lg hover:opacity-90">
                + Create Agent
              </button>
            )}
          </div>

          {/* Setup notice */}
          {!loading && agents.length === 0 && (
            <div className="bg-navy/5 rounded-2xl p-8 text-center mb-6">
              <div className="text-5xl mb-4">🤖</div>
              <h2 className="text-2xl font-bold text-navy mb-2">No AI Agents Yet</h2>
              <p className="text-gray-500 max-w-md mx-auto mb-4">
                Create an AI agent to start auto-answering calls. The AI will follow your CallPath scripts,
                collect patient info, book appointments, and transfer to staff when needed.
              </p>
              <div className="bg-white rounded-xl p-5 max-w-lg mx-auto text-left mb-4">
                <h3 className="font-semibold text-navy mb-2">How it works:</h3>
                <ol className="space-y-2 text-sm text-gray-600">
                  <li className="flex gap-2"><span className="font-bold text-teal">1.</span> Create an AI agent with your preferred voice and greeting</li>
                  <li className="flex gap-2"><span className="font-bold text-teal">2.</span> Set up a Vapi account and add your API key to .env</li>
                  <li className="flex gap-2"><span className="font-bold text-teal">3.</span> Get a phone number from Vapi and forward your office line</li>
                  <li className="flex gap-2"><span className="font-bold text-teal">4.</span> AI answers calls, books appointments, and transfers when needed</li>
                  <li className="flex gap-2"><span className="font-bold text-teal">5.</span> Track AI performance alongside your staff on the leaderboard</li>
                </ol>
              </div>
              {user.role === "manager" && (
                <button onClick={() => setShowCreate(true)}
                  className="px-8 py-3 bg-teal text-white rounded-lg font-bold text-lg hover:opacity-90">
                  Create Your First AI Agent
                </button>
              )}
            </div>
          )}

          {loading ? (
            <div className="text-gray-400 text-center py-20">Loading agents...</div>
          ) : agents.length > 0 && (
            <div className="space-y-6">
              {agents.map(agent => (
                <div key={agent.id} className={`bg-white rounded-2xl shadow-sm border-2 overflow-hidden ${
                  agent.active ? "border-emerald-200" : "border-gray-200"
                }`}>
                  {/* Agent header */}
                  <div className="p-6">
                    <div className="flex items-center justify-between mb-4">
                      <div className="flex items-center gap-4">
                        <div className={`w-14 h-14 rounded-full flex items-center justify-center text-2xl ${
                          agent.active ? "bg-emerald-100" : "bg-gray-100"
                        }`}>
                          🤖
                        </div>
                        <div>
                          <h2 className="text-xl font-bold text-navy">{agent.name}</h2>
                          <div className="flex items-center gap-2 mt-1">
                            <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                              agent.active ? "bg-emerald-100 text-emerald-700" : "bg-gray-100 text-gray-500"
                            }`}>
                              {agent.active ? "Active" : "Inactive"}
                            </span>
                            <span className="text-xs text-gray-400">{agent.provider}</span>
                            {agent.phoneNumber && (
                              <span className="text-xs text-gray-500">{agent.phoneNumber}</span>
                            )}
                          </div>
                        </div>
                      </div>
                      <div className="flex gap-2">
                        <button onClick={() => toggleAgent(agent)}
                          className={`px-4 py-2 rounded-lg text-sm font-medium border transition ${
                            agent.active
                              ? "border-red-200 text-red-600 hover:bg-red-50"
                              : "border-emerald-200 text-emerald-600 hover:bg-emerald-50"
                          }`}>
                          {agent.active ? "Disable" : "Enable"}
                        </button>
                        <button onClick={() => openEdit(agent)}
                          className="px-4 py-2 rounded-lg text-sm font-medium border border-gray-300 text-gray-700 hover:bg-gray-50">
                          Edit
                        </button>
                        <Link href={`/ai-agents/calls?agentId=${agent.id}`}
                          className="px-4 py-2 rounded-lg text-sm font-medium bg-navy text-white hover:opacity-90">
                          View Calls
                        </Link>
                      </div>
                    </div>

                    {/* Performance stats */}
                    <div className="grid grid-cols-5 gap-4">
                      <div className="bg-gray-50 rounded-xl p-4 text-center">
                        <div className="text-2xl font-bold text-navy">{agent.stats.totalCalls}</div>
                        <div className="text-xs text-gray-500">Total Calls</div>
                      </div>
                      <div className="bg-emerald-50 rounded-xl p-4 text-center">
                        <div className="text-2xl font-bold text-emerald-700">{agent.stats.appointmentsBooked}</div>
                        <div className="text-xs text-gray-500">Booked</div>
                        <div className="text-xs font-medium text-emerald-600">{agent.stats.conversionRate}% conv</div>
                      </div>
                      <div className="bg-blue-50 rounded-xl p-4 text-center">
                        <div className="text-2xl font-bold text-blue-700">{agent.stats.newPatients}</div>
                        <div className="text-xs text-gray-500">New Patients</div>
                      </div>
                      <div className="bg-amber-50 rounded-xl p-4 text-center">
                        <div className="text-2xl font-bold text-amber-700">{agent.stats.transferred}</div>
                        <div className="text-xs text-gray-500">Transferred</div>
                        <div className="text-xs font-medium text-amber-600">{agent.stats.transferRate}% rate</div>
                      </div>
                      <div className="bg-teal-light rounded-xl p-4 text-center">
                        <div className="text-2xl font-bold text-teal">${agent.stats.totalProduction.toLocaleString()}</div>
                        <div className="text-xs text-gray-500">Production</div>
                      </div>
                    </div>

                    {/* Additional stats row */}
                    <div className="flex gap-6 mt-4 text-sm text-gray-500">
                      <div>Avg Duration: <span className="font-medium text-navy">{Math.floor(agent.stats.avgDuration / 60)}:{(agent.stats.avgDuration % 60).toString().padStart(2, "0")}</span></div>
                      <div>Satisfaction: <span className={`font-medium ${agent.stats.satisfactionRate >= 80 ? "text-emerald-600" : agent.stats.satisfactionRate >= 50 ? "text-amber-600" : "text-red-600"}`}>{agent.stats.satisfactionRate}%</span></div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Create/Edit Modal */}
        {(showCreate || showEdit) && renderForm(!!showEdit)}
      </main>
    </div>
  );
}

"use client";

import { useSession } from "next-auth/react";
import { useState } from "react";
import Sidebar from "@/components/Sidebar";
import { CALL_TYPES } from "@/lib/scripts";
import { ScriptStep } from "@/types";

export default function ScriptEditorPage() {
  const { data: session } = useSession();
  const [selectedType, setSelectedType] = useState(CALL_TYPES[0].id);
  const [steps, setSteps] = useState<ScriptStep[]>(CALL_TYPES[0].steps);
  const [editingStep, setEditingStep] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  function selectCallType(typeId: string) {
    setSelectedType(typeId);
    const ct = CALL_TYPES.find((c) => c.id === typeId);
    if (ct) setSteps(ct.steps);
    setEditingStep(null);
    setSaved(false);
  }

  function updateStepScript(index: number, scriptText: string) {
    setSteps((prev) =>
      prev.map((s, i) => (i === index ? { ...s, scriptText } : s))
    );
    setSaved(false);
  }

  function updateStepPrompt(index: number, promptText: string) {
    setSteps((prev) =>
      prev.map((s, i) => (i === index ? { ...s, promptText } : s))
    );
    setSaved(false);
  }

  async function saveScript() {
    setSaving(true);
    try {
      await fetch(`/api/scripts/${selectedType}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ steps }),
      });
      setSaved(true);
    } catch {
      alert("Failed to save");
    }
    setSaving(false);
  }

  if (!session) return null;
  const user = session.user as any;
  if (user.role !== "manager") {
    return (
      <div className="flex h-screen">
        <Sidebar />
        <main className="flex-1 flex items-center justify-center text-gray-400">
          Manager access required
        </main>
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
              <h1 className="text-3xl font-bold text-navy">Script Editor</h1>
              <p className="text-gray-500 mt-1">
                Customize call scripts for your practice
              </p>
            </div>
            <button
              onClick={saveScript}
              disabled={saving || saved}
              className={`px-6 py-2 rounded-lg font-medium transition ${
                saved
                  ? "bg-green-100 text-green-700"
                  : "bg-teal text-white hover:bg-teal-dark"
              } disabled:opacity-70`}
            >
              {saving ? "Saving..." : saved ? "Saved!" : "Save Changes"}
            </button>
          </div>

          <div className="flex gap-6">
            {/* Call type list */}
            <div className="w-56 space-y-1">
              {CALL_TYPES.map((ct) => (
                <button
                  key={ct.id}
                  onClick={() => selectCallType(ct.id)}
                  className={`w-full text-left px-4 py-3 rounded-lg text-sm transition ${
                    selectedType === ct.id
                      ? "bg-teal text-white font-medium"
                      : "bg-white text-gray-700 hover:bg-gray-100"
                  }`}
                >
                  <span className="mr-2">{ct.icon}</span>
                  {ct.name}
                </button>
              ))}
            </div>

            {/* Steps editor */}
            <div className="flex-1 space-y-4">
              {steps.map((step, i) => (
                <div
                  key={i}
                  className="bg-white rounded-xl shadow-sm border border-gray-100 p-5"
                >
                  <div
                    className="flex items-center justify-between cursor-pointer"
                    onClick={() =>
                      setEditingStep(editingStep === i ? null : i)
                    }
                  >
                    <h3 className="font-semibold text-navy">
                      Step {step.stepNumber}: {step.title}
                    </h3>
                    <span className="text-gray-400 text-sm">
                      {editingStep === i ? "▲" : "▼"}{" "}
                      {step.fields.length} fields
                    </span>
                  </div>

                  {editingStep === i && (
                    <div className="mt-4 space-y-4">
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">
                          Script Text (what staff reads)
                        </label>
                        <textarea
                          value={step.scriptText}
                          onChange={(e) =>
                            updateStepScript(i, e.target.value)
                          }
                          rows={6}
                          className="w-full px-4 py-3 rounded-lg border border-gray-300 text-sm font-mono"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">
                          Coaching Prompt (guidance for staff)
                        </label>
                        <textarea
                          value={step.promptText}
                          onChange={(e) =>
                            updateStepPrompt(i, e.target.value)
                          }
                          rows={3}
                          className="w-full px-4 py-3 rounded-lg border border-gray-300 text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-500 mb-1">
                          Fields ({step.fields.length})
                        </label>
                        <div className="flex flex-wrap gap-2">
                          {step.fields.map((f) => (
                            <span
                              key={f.name}
                              className={`px-2 py-1 rounded text-xs ${
                                f.required
                                  ? "bg-teal-light text-teal-dark font-medium"
                                  : "bg-gray-100 text-gray-600"
                              }`}
                            >
                              {f.label}
                              {f.required && " *"}
                            </span>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

"use client";

import { useSession } from "next-auth/react";
import { useState } from "react";
import Sidebar from "@/components/Sidebar";
import { CALL_TYPES } from "@/lib/scripts";
import { ScriptStep } from "@/types";

const SCENARIOS = [
  {
    id: "new_patient_routine",
    callType: "new_patient",
    name: "New Patient — Routine Cleaning",
    scenario:
      "A 35-year-old woman calls. She just moved to the area and is looking for a new dentist for a routine cleaning and exam. She has Delta Dental insurance through her employer.",
  },
  {
    id: "emergency_toothache",
    callType: "emergency",
    name: "Emergency — Severe Toothache",
    scenario:
      "An existing patient calls in distress. He has severe throbbing pain in his upper right molar that started last night. Pain is 8/10 and he has mild swelling. He took ibuprofen but it only helped temporarily.",
  },
  {
    id: "cancel_save",
    callType: "cancel_reschedule",
    name: "Cancel — Try to Save",
    scenario:
      "A patient calls to cancel their cleaning appointment tomorrow. She says something came up at work. She has cancelled twice before.",
  },
  {
    id: "new_patient_pain",
    callType: "new_patient",
    name: "New Patient — With Concern",
    scenario:
      "A man calls saying he has a chipped front tooth from biting into something hard. He's not in pain but wants it looked at. He's never been to your practice and doesn't have insurance.",
  },
  {
    id: "insurance_question",
    callType: "insurance_billing",
    name: "Insurance — Coverage Question",
    scenario:
      "An existing patient received an EOB and is confused about why their crown wasn't fully covered. They thought they had 80% coverage for major services.",
  },
];

export default function TrainingPage() {
  const { data: session } = useSession();
  const [selectedScenario, setSelectedScenario] = useState<
    (typeof SCENARIOS)[0] | null
  >(null);
  const [currentStep, setCurrentStep] = useState(0);
  const [showScript, setShowScript] = useState(false);
  const [score, setScore] = useState<number[]>([]);
  const [completed, setCompleted] = useState(false);

  function startScenario(scenario: (typeof SCENARIOS)[0]) {
    setSelectedScenario(scenario);
    setCurrentStep(0);
    setShowScript(false);
    setScore([]);
    setCompleted(false);
  }

  function scoreStep(rating: number) {
    setScore((prev) => [...prev, rating]);
    const ct = CALL_TYPES.find((c) => c.id === selectedScenario?.callType);
    if (ct && currentStep < ct.steps.length - 1) {
      setCurrentStep((s) => s + 1);
      setShowScript(false);
    } else {
      setCompleted(true);
    }
  }

  if (!session) return null;

  const ct = selectedScenario
    ? CALL_TYPES.find((c) => c.id === selectedScenario.callType)
    : null;
  const step = ct?.steps[currentStep];

  return (
    <div className="flex h-screen">
      <Sidebar />
      <main className="flex-1 bg-gray-50 overflow-auto">
        <div className="p-8">
          <h1 className="text-3xl font-bold text-navy mb-2">Training Mode</h1>
          <p className="text-gray-500 mb-6">
            Practice call scenarios to build confidence
          </p>

          {!selectedScenario ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {SCENARIOS.map((s) => {
                const ctConfig = CALL_TYPES.find(
                  (c) => c.id === s.callType
                );
                return (
                  <button
                    key={s.id}
                    onClick={() => startScenario(s)}
                    className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 text-left hover:border-teal transition"
                  >
                    <div className="flex items-center gap-2 mb-2">
                      <span className="text-xl">
                        {ctConfig?.icon || "📞"}
                      </span>
                      <h3 className="font-semibold text-navy">{s.name}</h3>
                    </div>
                    <p className="text-sm text-gray-500 line-clamp-2">
                      {s.scenario}
                    </p>
                  </button>
                );
              })}
            </div>
          ) : completed ? (
            <div className="max-w-lg mx-auto bg-white rounded-2xl shadow-lg p-8 text-center">
              <div className="text-5xl mb-4">🎓</div>
              <h2 className="text-2xl font-bold text-navy mb-2">
                Training Complete!
              </h2>
              <p className="text-gray-500 mb-6">{selectedScenario.name}</p>

              <div className="bg-gray-50 rounded-xl p-6 mb-6">
                <div className="text-4xl font-bold text-teal">
                  {Math.round(
                    (score.reduce((a, b) => a + b, 0) /
                      (score.length * 3)) *
                      100
                  )}
                  %
                </div>
                <div className="text-sm text-gray-500 mt-1">
                  Overall Score
                </div>
                <div className="mt-3 flex justify-center gap-4 text-sm">
                  {score.map((s, i) => (
                    <div key={i} className="text-center">
                      <div
                        className={`font-bold ${
                          s === 3
                            ? "text-green-600"
                            : s === 2
                            ? "text-amber-600"
                            : "text-red-600"
                        }`}
                      >
                        {s === 3 ? "Great" : s === 2 ? "OK" : "Needs Work"}
                      </div>
                      <div className="text-gray-400">Step {i + 1}</div>
                    </div>
                  ))}
                </div>
              </div>

              <button
                onClick={() => setSelectedScenario(null)}
                className="px-6 py-3 bg-teal text-white font-bold rounded-lg hover:bg-teal-dark transition"
              >
                Try Another Scenario
              </button>
            </div>
          ) : (
            <div className="max-w-3xl mx-auto">
              {/* Scenario briefing */}
              <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 mb-6">
                <div className="text-sm font-semibold text-amber-800 mb-1">
                  Scenario
                </div>
                <p className="text-amber-900">{selectedScenario.scenario}</p>
              </div>

              {/* Progress */}
              <div className="flex gap-2 mb-4">
                {ct?.steps.map((_, i) => (
                  <div
                    key={i}
                    className={`h-2 rounded-full flex-1 ${
                      i < currentStep
                        ? "bg-teal"
                        : i === currentStep
                        ? "bg-teal"
                        : "bg-gray-200"
                    }`}
                  />
                ))}
              </div>

              {step && (
                <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
                  <h2 className="text-xl font-bold text-navy mb-4">
                    Step {step.stepNumber}: {step.title}
                  </h2>

                  <p className="text-gray-600 mb-4">
                    What would you say at this step? Think about it, then
                    reveal the recommended script.
                  </p>

                  {!showScript ? (
                    <button
                      onClick={() => setShowScript(true)}
                      className="w-full py-3 border-2 border-dashed border-teal/40 rounded-lg text-teal font-medium hover:bg-teal-light transition"
                    >
                      Reveal Recommended Script
                    </button>
                  ) : (
                    <>
                      <div className="bg-teal-light rounded-lg p-4 mb-4 text-navy whitespace-pre-line">
                        {step.scriptText}
                      </div>
                      {step.promptText && (
                        <div className="bg-gray-50 rounded-lg p-3 text-sm text-gray-600 mb-4">
                          💡 {step.promptText}
                        </div>
                      )}

                      <div className="border-t pt-4">
                        <p className="text-sm font-medium text-gray-700 mb-3">
                          How did you do on this step?
                        </p>
                        <div className="flex gap-3">
                          <button
                            onClick={() => scoreStep(3)}
                            className="flex-1 py-3 bg-green-100 text-green-700 font-medium rounded-lg hover:bg-green-200 transition"
                          >
                            Nailed It
                          </button>
                          <button
                            onClick={() => scoreStep(2)}
                            className="flex-1 py-3 bg-amber-100 text-amber-700 font-medium rounded-lg hover:bg-amber-200 transition"
                          >
                            Close Enough
                          </button>
                          <button
                            onClick={() => scoreStep(1)}
                            className="flex-1 py-3 bg-red-100 text-red-700 font-medium rounded-lg hover:bg-red-200 transition"
                          >
                            Needs Practice
                          </button>
                        </div>
                      </div>
                    </>
                  )}
                </div>
              )}

              <button
                onClick={() => setSelectedScenario(null)}
                className="mt-4 text-sm text-gray-500 hover:text-gray-700"
              >
                ← Back to scenarios
              </button>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}

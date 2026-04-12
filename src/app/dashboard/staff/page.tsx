"use client";

import { useSession } from "next-auth/react";
import { useState } from "react";
import Sidebar from "@/components/Sidebar";

export default function StaffPage() {
  const { data: session } = useSession();
  const [showInvite, setShowInvite] = useState(false);
  const [inviteName, setInviteName] = useState("");
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState("staff");
  const [inviteResult, setInviteResult] = useState<any>(null);
  const [loading, setLoading] = useState(false);

  async function inviteStaff(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch("/api/users/invite", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: inviteName,
          email: inviteEmail,
          role: inviteRole,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setInviteResult(data);
        setInviteName("");
        setInviteEmail("");
      } else {
        alert(data.error);
      }
    } catch {
      alert("Failed to invite");
    }
    setLoading(false);
  }

  if (!session) return null;

  return (
    <div className="flex h-screen">
      <Sidebar />
      <main className="flex-1 bg-gray-50 overflow-auto">
        <div className="p-8">
          <div className="flex items-center justify-between mb-6">
            <h1 className="text-3xl font-bold text-navy">Staff Management</h1>
            <button
              onClick={() => setShowInvite(!showInvite)}
              className="px-4 py-2 bg-teal text-white font-medium rounded-lg hover:bg-teal-dark transition"
            >
              + Invite Staff
            </button>
          </div>

          {showInvite && (
            <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 mb-6">
              <h2 className="text-lg font-semibold text-navy mb-4">
                Invite New Staff Member
              </h2>
              <form onSubmit={inviteStaff} className="flex gap-4 items-end">
                <div className="flex-1">
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Name
                  </label>
                  <input
                    type="text"
                    value={inviteName}
                    onChange={(e) => setInviteName(e.target.value)}
                    className="w-full px-4 py-2 rounded-lg border border-gray-300"
                    required
                  />
                </div>
                <div className="flex-1">
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Email
                  </label>
                  <input
                    type="email"
                    value={inviteEmail}
                    onChange={(e) => setInviteEmail(e.target.value)}
                    className="w-full px-4 py-2 rounded-lg border border-gray-300"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Role
                  </label>
                  <select
                    value={inviteRole}
                    onChange={(e) => setInviteRole(e.target.value)}
                    className="px-4 py-2 rounded-lg border border-gray-300 bg-white"
                  >
                    <option value="staff">Staff</option>
                    <option value="manager">Manager</option>
                  </select>
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="px-6 py-2 bg-teal text-white font-medium rounded-lg hover:bg-teal-dark disabled:opacity-50"
                >
                  {loading ? "..." : "Invite"}
                </button>
              </form>

              {inviteResult && (
                <div className="mt-4 bg-green-50 border border-green-200 rounded-lg p-4">
                  <p className="text-green-800 font-medium">
                    {inviteResult.name} invited!
                  </p>
                  <p className="text-sm text-green-700 mt-1">
                    Temporary password:{" "}
                    <code className="bg-green-100 px-2 py-0.5 rounded font-mono">
                      {inviteResult.tempPassword}
                    </code>
                  </p>
                  <p className="text-xs text-green-600 mt-1">
                    Share this password with the staff member. They should change
                    it on first login.
                  </p>
                </div>
              )}
            </div>
          )}

          <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
            <p className="text-gray-500">
              Staff performance data is shown on the main Dashboard. Use this
              page to invite new team members.
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}

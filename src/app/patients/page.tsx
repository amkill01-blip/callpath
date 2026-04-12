"use client";

import { useSession } from "next-auth/react";
import { useEffect, useState } from "react";
import Sidebar from "@/components/Sidebar";

export default function PatientsPage() {
  const { data: session } = useSession();
  const [patients, setPatients] = useState<any[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/patients")
      .then((r) => r.json())
      .then((data) => {
        setPatients(Array.isArray(data) ? data : []);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  const filtered = search
    ? patients.filter(
        (p) =>
          `${p.firstName} ${p.lastName}`
            .toLowerCase()
            .includes(search.toLowerCase()) ||
          p.phone.includes(search)
      )
    : patients;

  if (!session) return null;

  return (
    <div className="flex h-screen">
      <Sidebar />
      <main className="flex-1 bg-gray-50 overflow-auto">
        <div className="p-8">
          <h1 className="text-3xl font-bold text-navy mb-6">Patients</h1>

          <div className="mb-6">
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by name or phone..."
              className="w-full max-w-md px-4 py-3 rounded-lg border border-gray-300 text-base"
            />
          </div>

          {loading ? (
            <div className="text-gray-400 text-center py-20">Loading...</div>
          ) : (
            <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
              <table className="w-full">
                <thead>
                  <tr className="bg-gray-50 text-left text-sm text-gray-500">
                    <th className="px-4 py-3 font-medium">Name</th>
                    <th className="px-4 py-3 font-medium">DOB</th>
                    <th className="px-4 py-3 font-medium">Phone</th>
                    <th className="px-4 py-3 font-medium">Email</th>
                    <th className="px-4 py-3 font-medium">Insurance</th>
                    <th className="px-4 py-3 font-medium">Added</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {filtered.map((p) => (
                    <tr key={p.id} className="hover:bg-gray-50">
                      <td className="px-4 py-3 font-medium">
                        {p.firstName} {p.lastName}
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-500">
                        {p.dob || "-"}
                      </td>
                      <td className="px-4 py-3 text-sm">{p.phone || "-"}</td>
                      <td className="px-4 py-3 text-sm text-gray-500">
                        {p.email || "-"}
                      </td>
                      <td className="px-4 py-3 text-sm">
                        {p.insuranceCarrier || "-"}
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-400">
                        {new Date(p.createdAt).toLocaleDateString()}
                      </td>
                    </tr>
                  ))}
                  {filtered.length === 0 && (
                    <tr>
                      <td
                        colSpan={6}
                        className="px-4 py-12 text-center text-gray-400"
                      >
                        {search ? "No matching patients" : "No patients yet"}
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

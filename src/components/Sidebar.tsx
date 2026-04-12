"use client";

import { useSession, signOut } from "next-auth/react";
import { usePathname } from "next/navigation";
import Link from "next/link";

const staffLinks = [
  { href: "/huddle", label: "Morning Huddle", icon: "🌅" },
  { href: "/call", label: "Call Guide", icon: "📞" },
  { href: "/schedule", label: "Schedule", icon: "📅" },
  { href: "/schedule/book", label: "Book Appt", icon: "➕" },
  { href: "/outbound", label: "Outbound Calls", icon: "📤" },
  { href: "/schedule/confirmations", label: "Confirmations", icon: "✅" },
  { href: "/schedule/asap", label: "ASAP List", icon: "⚡" },
  { href: "/leaderboard", label: "Leaderboard", icon: "🏆" },
  { href: "/patients", label: "Patients", icon: "👥" },
];

const managerLinks = [
  { href: "/huddle", label: "Morning Huddle", icon: "🌅" },
  { href: "/dashboard", label: "Dashboard", icon: "📊" },
  { href: "/call", label: "Call Guide", icon: "📞" },
  { href: "/schedule", label: "Schedule Board", icon: "📅" },
  { href: "/schedule/book", label: "Book Appt", icon: "➕" },
  { href: "/outbound", label: "Outbound Calls", icon: "📤" },
  { href: "/schedule/confirmations", label: "Confirmations", icon: "✅" },
  { href: "/schedule/asap", label: "ASAP List", icon: "⚡" },
  { href: "/leaderboard", label: "Leaderboard", icon: "🏆" },
  { href: "/dashboard/calls", label: "Call Log", icon: "📋" },
  { href: "/dashboard/staff", label: "Staff", icon: "👤" },
  { href: "/dashboard/callbacks", label: "Callbacks", icon: "🔄" },
  { href: "/patients", label: "Patients", icon: "👥" },
  { href: "/ai-agents", label: "AI Phone Agents", icon: "🤖" },
  { href: "/ai-agents/calls", label: "AI Call Log", icon: "🎙️" },
  { href: "/schedule/settings", label: "Schedule Config", icon: "⚙️" },
  { href: "/scripts", label: "Scripts", icon: "📝" },
  { href: "/training", label: "Training", icon: "🎓" },
];

export default function Sidebar() {
  const { data: session } = useSession();
  const pathname = usePathname();
  const user = session?.user as any;
  const isManager = user?.role === "manager";
  const links = isManager ? managerLinks : staffLinks;

  return (
    <aside className="w-56 bg-navy text-white flex flex-col h-screen sticky top-0">
      <div className="p-4 border-b border-white/10">
        <h1 className="text-xl font-bold text-teal-light tracking-tight">
          CallPath
        </h1>
        <p className="text-xs text-white/50 mt-0.5">
          {user?.practiceName || ""}
        </p>
      </div>

      <nav className="flex-1 py-2">
        {links.map((link) => {
          const isActive =
            pathname === link.href ||
            (link.href !== "/call" &&
              link.href !== "/dashboard" &&
              pathname.startsWith(link.href));
          return (
            <Link
              key={link.href}
              href={link.href}
              className={`flex items-center gap-3 px-4 py-2.5 text-sm transition-colors ${
                isActive
                  ? "bg-white/15 text-white font-medium"
                  : "text-white/70 hover:bg-white/5 hover:text-white"
              }`}
            >
              <span className="text-base">{link.icon}</span>
              {link.label}
            </Link>
          );
        })}
      </nav>

      <div className="p-4 border-t border-white/10">
        <div className="text-sm text-white/70 mb-2">
          <div className="font-medium text-white">{user?.name}</div>
          <div className="text-xs capitalize">{user?.role}</div>
        </div>
        <button
          onClick={() => signOut({ callbackUrl: "/login" })}
          className="text-xs text-white/50 hover:text-white transition-colors"
        >
          Sign Out
        </button>
      </div>
    </aside>
  );
}

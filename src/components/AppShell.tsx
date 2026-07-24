"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import {
  LayoutDashboard,
  PencilLine,
  FileText,
  Users,
  LogOut,
  Globe,
  Menu,
  X,
} from "lucide-react";
import type { SessionUser } from "@/lib/types";

const NAV = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard, roles: ["admin", "editor", "viewer"] },
  { href: "/entry", label: "Data Entry", icon: PencilLine, roles: ["admin", "editor"] },
  { href: "/reports", label: "Reports", icon: FileText, roles: ["admin", "editor", "viewer"] },
  { href: "/admin", label: "Users", icon: Users, roles: ["admin"] },
];

export default function AppShell({
  user,
  children,
}: {
  user: SessionUser;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  const links = NAV.filter((n) => n.roles.includes(user.role));

  return (
    <div className="flex min-h-screen">
      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-30 w-60 transform border-r bg-[var(--surface)] transition-transform lg:static lg:translate-x-0 ${
          open ? "translate-x-0" : "-translate-x-full"
        }`}
        style={{ borderColor: "var(--border)" }}
      >
        <div className="flex h-14 items-center gap-2 border-b px-4" style={{ borderColor: "var(--border)" }}>
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--brand)] text-white">
            <Globe size={18} />
          </span>
          <span className="text-sm font-semibold leading-tight">
            Nationality<br />
            <span className="text-xs font-normal text-[var(--text-muted)]">Report Dashboard</span>
          </span>
        </div>
        <nav className="flex flex-col gap-1 p-3">
          {links.map((n) => {
            const active = pathname === n.href || pathname.startsWith(n.href + "/");
            const Icon = n.icon;
            return (
              <Link
                key={n.href}
                href={n.href}
                onClick={() => setOpen(false)}
                className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition ${
                  active
                    ? "bg-[var(--brand-accent)] text-white"
                    : "text-[var(--text-secondary)] hover:bg-[var(--surface-2)]"
                }`}
              >
                <Icon size={17} />
                {n.label}
              </Link>
            );
          })}
        </nav>
      </aside>

      {open && (
        <div className="fixed inset-0 z-20 bg-black/30 lg:hidden" onClick={() => setOpen(false)} />
      )}

      {/* Main */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header
          className="sticky top-0 z-10 flex h-14 items-center justify-between border-b bg-[var(--surface)]/90 px-4 backdrop-blur"
          style={{ borderColor: "var(--border)" }}
        >
          <button className="lg:hidden" onClick={() => setOpen((o) => !o)}>
            {open ? <X size={20} /> : <Menu size={20} />}
          </button>
          <div className="hidden lg:block" />
          <div className="flex items-center gap-3">
            <div className="text-right">
              <div className="text-sm font-medium leading-tight">{user.name}</div>
              <div className="text-xs capitalize text-[var(--text-muted)]">{user.role}</div>
            </div>
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--brand)] text-xs font-semibold text-white">
              {user.name.slice(0, 2).toUpperCase()}
            </div>
            <button
              onClick={logout}
              title="Log out"
              className="rounded-lg p-2 text-[var(--text-secondary)] hover:bg-[var(--surface-2)]"
            >
              <LogOut size={17} />
            </button>
          </div>
        </header>
        <main className="flex-1 p-4 sm:p-6">{children}</main>
      </div>
    </div>
  );
}

"use client";
import { useEffect, useState } from "react";
import { UserPlus, Trash2, Database, ShieldCheck } from "lucide-react";
import { Card, Button, Badge, Spinner } from "@/components/ui";
import type { Role } from "@/lib/types";

interface U {
  _id: string;
  email: string;
  name: string;
  role: Role;
  createdAt: string;
}

const ROLE_COLORS: Record<Role, string> = {
  admin: "var(--s7)",
  editor: "var(--s1)",
  viewer: "var(--s3)",
};

export default function AdminClient({ meId }: { meId: string }) {
  const [users, setUsers] = useState<U[]>([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState({ name: "", email: "", password: "", role: "editor" as Role });
  const [msg, setMsg] = useState("");
  const [seedMsg, setSeedMsg] = useState("");

  function load() {
    fetch("/api/users")
      .then((r) => r.json())
      .then((d) => {
        setUsers(d.users || []);
        setLoading(false);
      });
  }
  useEffect(load, []);

  async function addUser(e: React.FormEvent) {
    e.preventDefault();
    setMsg("");
    const res = await fetch("/api/users", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    const data = await res.json();
    if (!res.ok) return setMsg(data.error || "Failed");
    setForm({ name: "", email: "", password: "", role: "editor" });
    load();
  }

  async function changeRole(id: string, role: Role) {
    await fetch(`/api/users/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ role }),
    });
    load();
  }

  async function del(id: string) {
    if (!confirm("Delete this user?")) return;
    await fetch(`/api/users/${id}`, { method: "DELETE" });
    load();
  }

  async function seed() {
    setSeedMsg("Importing…");
    const res = await fetch("/api/seed", { method: "POST" });
    const data = await res.json();
    setSeedMsg(res.ok ? `Imported ${data.imported} records.` : data.error || "Failed");
  }

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-5">
      <div>
        <h1 className="text-xl font-semibold">Users &amp; Data</h1>
        <p className="text-sm text-[var(--text-muted)]">Manage accounts, roles and sample data</p>
      </div>

      <Card title="Add user" subtitle="Roles: admin (full), editor (data entry), viewer (read only)">
        <form onSubmit={addUser} className="grid grid-cols-1 gap-3 sm:grid-cols-5">
          <input required placeholder="Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className={inp} />
          <input required type="email" placeholder="Email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className={inp} />
          <input required type="password" placeholder="Password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} className={inp} />
          <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value as Role })} className={inp}>
            <option value="admin">Admin</option>
            <option value="editor">Editor</option>
            <option value="viewer">Viewer</option>
          </select>
          <Button type="submit"><UserPlus size={15} /> Add</Button>
        </form>
        {msg && <p className="mt-2 text-sm text-[var(--bad)]">{msg}</p>}
      </Card>

      <Card title="Team">
        {loading ? (
          <Spinner />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-left text-xs uppercase tracking-wide text-[var(--text-muted)]" style={{ borderColor: "var(--border)" }}>
                  <th className="py-2 pr-3 font-medium">Name</th>
                  <th className="py-2 pr-3 font-medium">Email</th>
                  <th className="py-2 pr-3 font-medium">Role</th>
                  <th className="py-2 pr-3"></th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u._id} className="border-b last:border-0" style={{ borderColor: "var(--border)" }}>
                    <td className="py-2 pr-3 font-medium">
                      {u.name} {u._id === meId && <Badge color="var(--s4)">You</Badge>}
                    </td>
                    <td className="py-2 pr-3 text-[var(--text-secondary)]">{u.email}</td>
                    <td className="py-2 pr-3">
                      {u._id === meId ? (
                        <Badge color={ROLE_COLORS[u.role]}>{u.role}</Badge>
                      ) : (
                        <select
                          value={u.role}
                          onChange={(e) => changeRole(u._id, e.target.value as Role)}
                          className="rounded-md border border-[var(--border-strong)] bg-[var(--surface-2)] px-2 py-1 text-xs"
                        >
                          <option value="admin">admin</option>
                          <option value="editor">editor</option>
                          <option value="viewer">viewer</option>
                        </select>
                      )}
                    </td>
                    <td className="py-2 pr-3 text-right">
                      {u._id !== meId && (
                        <button onClick={() => del(u._id)} className="rounded-md p-1.5 text-[var(--text-muted)] hover:bg-[var(--surface-2)] hover:text-[var(--bad)]">
                          <Trash2 size={15} />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Card title="Sample data" subtitle="Import the July example month from the original spreadsheet">
        <div className="flex flex-wrap items-center gap-3">
          <Button variant="outline" onClick={seed}><Database size={15} /> Import July sample</Button>
          {seedMsg && (
            <span className="flex items-center gap-1 text-sm text-[var(--text-secondary)]">
              <ShieldCheck size={14} /> {seedMsg}
            </span>
          )}
        </div>
      </Card>
    </div>
  );
}

const inp =
  "rounded-lg border border-[var(--border-strong)] bg-[var(--surface-2)] px-3 py-2 text-sm outline-none focus:border-[var(--brand-accent)]";

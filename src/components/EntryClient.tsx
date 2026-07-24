"use client";
import { useEffect, useMemo, useState } from "react";
import { Plus, Trash2, Save, Check, CalendarDays } from "lucide-react";
import { Card, Button } from "@/components/ui";
import { COUNTRY_NAMES } from "@/lib/countries";
import { fmtNum, todayISO } from "@/lib/format";

interface Row {
  key: string;
  country: string;
  isResidence: boolean;
  arrivalRooms: string;
  roomNights: string;
}

let idc = 0;
const newRow = (over: Partial<Row> = {}): Row => ({
  key: `r${idc++}`,
  country: "",
  isResidence: false,
  arrivalRooms: "",
  roomNights: "",
  ...over,
});

export default function EntryClient() {
  const [date, setDate] = useState(todayISO());
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    setLoading(true);
    setSaved(false);
    fetch(`/api/entries?date=${date}`)
      .then((r) => r.json())
      .then((d) => {
        const loaded: Row[] = (d.rows || []).map((r: { country: string; isResidence: boolean; arrivalRooms: number; roomNights: number }) =>
          newRow({
            country: r.isResidence ? "UAE Residences" : r.country,
            isResidence: r.isResidence,
            arrivalRooms: String(r.arrivalRooms),
            roomNights: String(r.roomNights),
          })
        );
        setRows(loaded.length ? loaded : [newRow()]);
        setLoading(false);
      })
      .catch(() => {
        setRows([newRow()]);
        setLoading(false);
      });
  }, [date]);

  function update(key: string, patch: Partial<Row>) {
    setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)));
    setSaved(false);
  }
  function remove(key: string) {
    setRows((rs) => rs.filter((r) => r.key !== key));
    setSaved(false);
  }

  const totals = useMemo(() => {
    let rooms = 0, nights = 0;
    for (const r of rows) {
      const rm = Number(r.arrivalRooms);
      const ni = Number(r.roomNights);
      if (isFinite(rm)) rooms += rm;
      if (isFinite(ni)) nights += ni;
    }
    return { rooms, nights, alos: rooms ? nights / rooms : 0 };
  }, [rows]);

  async function save() {
    setSaving(true);
    setError("");
    const payload = {
      date,
      rows: rows
        .filter((r) => (r.isResidence || r.country) && Number(r.arrivalRooms) > 0)
        .map((r) => ({
          country: r.isResidence ? "UAE Residences" : r.country,
          isResidence: r.isResidence,
          arrivalRooms: Number(r.arrivalRooms),
          roomNights: Number(r.roomNights),
        })),
    };
    const res = await fetch("/api/entries", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    setSaving(false);
    if (!res.ok) {
      setError(data.error || "Save failed");
      return;
    }
    setSaved(true);
    setTimeout(() => setSaved(false), 2500);
  }

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold">Data Entry</h1>
          <p className="text-sm text-[var(--text-muted)]">
            Enter arrival rooms &amp; room nights per nationality. Average length of stay is computed automatically.
          </p>
        </div>
        <label className="flex items-center gap-2 rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] px-3 py-2">
          <CalendarDays size={16} className="text-[var(--text-muted)]" />
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="bg-transparent text-sm outline-none"
          />
        </label>
      </div>

      <datalist id="countries">
        {["UAE Residences", ...COUNTRY_NAMES].map((c) => (
          <option key={c} value={c} />
        ))}
      </datalist>

      <Card>
        {loading ? (
          <div className="py-10 text-center text-sm text-[var(--text-muted)]">Loading day…</div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left text-xs uppercase tracking-wide text-[var(--text-muted)]" style={{ borderColor: "var(--border)" }}>
                    <th className="py-2 pr-3 font-medium">Nationality</th>
                    <th className="py-2 pr-3 text-right font-medium">Arrival Rooms</th>
                    <th className="py-2 pr-3 text-right font-medium">Room Nights</th>
                    <th className="py-2 pr-3 text-right font-medium">ALOS</th>
                    <th className="py-2 pl-3"></th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => {
                    const rm = Number(r.arrivalRooms);
                    const ni = Number(r.roomNights);
                    const alos = rm > 0 && isFinite(ni) ? ni / rm : 0;
                    return (
                      <tr key={r.key} className="border-b last:border-0" style={{ borderColor: "var(--border)" }}>
                        <td className="py-1.5 pr-3">
                          <input
                            list="countries"
                            value={r.isResidence ? "UAE Residences" : r.country}
                            onChange={(e) => {
                              const v = e.target.value;
                              update(r.key, { country: v, isResidence: v === "UAE Residences" });
                            }}
                            placeholder="Type a country…"
                            className="w-56 rounded-md border border-[var(--border-strong)] bg-[var(--surface-2)] px-2 py-1.5 outline-none focus:border-[var(--brand-accent)]"
                          />
                        </td>
                        <td className="py-1.5 pr-3 text-right">
                          <input
                            type="number"
                            min="0"
                            step="1"
                            value={r.arrivalRooms}
                            onChange={(e) => update(r.key, { arrivalRooms: e.target.value })}
                            className="w-24 rounded-md border border-[var(--border-strong)] bg-[var(--surface-2)] px-2 py-1.5 text-right tnum outline-none focus:border-[var(--brand-accent)]"
                          />
                        </td>
                        <td className="py-1.5 pr-3 text-right">
                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            value={r.roomNights}
                            onChange={(e) => update(r.key, { roomNights: e.target.value })}
                            className="w-24 rounded-md border border-[var(--border-strong)] bg-[var(--surface-2)] px-2 py-1.5 text-right tnum outline-none focus:border-[var(--brand-accent)]"
                          />
                        </td>
                        <td className="py-1.5 pr-3 text-right tnum text-[var(--text-secondary)]">
                          {alos ? fmtNum(alos) : "—"}
                        </td>
                        <td className="py-1.5 pl-3 text-right">
                          <button
                            onClick={() => remove(r.key)}
                            className="rounded-md p-1.5 text-[var(--text-muted)] hover:bg-[var(--surface-2)] hover:text-[var(--bad)]"
                          >
                            <Trash2 size={15} />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr className="font-medium">
                    <td className="py-2 pr-3">Total</td>
                    <td className="py-2 pr-3 text-right tnum">{fmtNum(totals.rooms, 0)}</td>
                    <td className="py-2 pr-3 text-right tnum">{fmtNum(totals.nights)}</td>
                    <td className="py-2 pr-3 text-right tnum">{totals.alos ? fmtNum(totals.alos) : "—"}</td>
                    <td></td>
                  </tr>
                </tfoot>
              </table>
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              <Button variant="outline" onClick={() => setRows((rs) => [...rs, newRow()])}>
                <Plus size={15} /> Add nationality
              </Button>
              <div className="flex items-center gap-3">
                {error && <span className="text-sm text-[var(--bad)]">{error}</span>}
                <Button onClick={save} disabled={saving}>
                  {saved ? <Check size={15} /> : <Save size={15} />}
                  {saving ? "Saving…" : saved ? "Saved" : "Save day"}
                </Button>
              </div>
            </div>
          </>
        )}
      </Card>
      <p className="text-xs text-[var(--text-muted)]">
        Tip: rows with no country or zero arrival rooms are ignored on save. Saving replaces all data for {date}.
      </p>
    </div>
  );
}

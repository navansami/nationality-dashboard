"use client";
import { useEffect, useMemo, useState } from "react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts";
import { Download, Search, TrendingUp, TrendingDown } from "lucide-react";
import { Card, StatTile, Spinner, Button, Badge } from "@/components/ui";
import { fmtInt, fmtNum, fmtPct } from "@/lib/format";
import type { PeriodSummary } from "@/lib/types";

interface Month { year: number; month: number; label: string }
interface Trend { day: number; arrivalRooms: number; roomNights: number; alos: number }
interface Region { region: string; arrivalRooms: number; roomNights: number }
interface Mover { country: string; flag?: string; current: number; previous: number; delta: number }
interface Comparison {
  current: { label: string; totalRoomNights: number; totalArrivalRooms: number; alos: number };
  previous: { label: string; totalRoomNights: number; totalArrivalRooms: number; alos: number };
  movers: Mover[];
}

const AXIS = { fontSize: 11, fill: "var(--text-muted)" };

export default function DashboardClient() {
  const [months, setMonths] = useState<Month[]>([]);
  const [sel, setSel] = useState<Month | null>(null);
  const [summary, setSummary] = useState<PeriodSummary | null>(null);
  const [trend, setTrend] = useState<Trend[]>([]);
  const [regions, setRegions] = useState<Region[]>([]);
  const [comparison, setComparison] = useState<Comparison | null>(null);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");

  useEffect(() => {
    fetch("/api/analytics?scope=months")
      .then((r) => r.json())
      .then((d) => {
        setMonths(d.months || []);
        if (d.months?.length) setSel(d.months[0]);
        else setLoading(false);
      });
  }, []);

  useEffect(() => {
    if (!sel) return;
    setLoading(true);
    fetch(`/api/analytics?scope=month&year=${sel.year}&month=${sel.month}`)
      .then((r) => r.json())
      .then((d) => {
        setSummary(d.summary);
        setTrend(d.trend || []);
        setRegions(d.regions || []);
        setComparison(d.comparison || null);
        setLoading(false);
      });
  }, [sel]);

  const top10 = useMemo(
    () =>
      (summary?.countries || [])
        .filter((c) => !c.isResidence && c.roomNights > 0)
        .slice(0, 10)
        .map((c) => ({ name: (c.flag ? c.flag + " " : "") + c.country, roomNights: c.roomNights, alos: c.alos })),
    [summary]
  );

  const donut = useMemo(
    () =>
      summary
        ? [
            { name: "Residents", value: summary.residentRooms, fill: "var(--s1)" },
            { name: "Tourists", value: summary.touristRooms, fill: "var(--s2)" },
          ]
        : [],
    [summary]
  );

  const tableRows = useMemo(() => {
    const rows = (summary?.countries || []).filter((c) => c.arrivalRooms > 0);
    if (!query.trim()) return rows;
    const q = query.toLowerCase();
    return rows.filter((c) => c.country.toLowerCase().includes(q) || (c.region || "").toLowerCase().includes(q));
  }, [summary, query]);

  if (loading && !summary) return <Spinner label="Loading analytics…" />;

  if (!months.length)
    return (
      <div className="rounded-xl border border-dashed p-10 text-center" style={{ borderColor: "var(--border-strong)" }}>
        <p className="text-sm text-[var(--text-secondary)]">
          No data yet. Head to <b>Data Entry</b> to add a day, or ask an admin to import the sample month.
        </p>
      </div>
    );

  return (
    <div className="flex flex-col gap-5">
      {/* Header row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold">Dashboard</h1>
          <p className="text-sm text-[var(--text-muted)]">Month-to-date nationality analytics</p>
        </div>
        <div className="flex items-center gap-2">
          <select
            value={sel ? `${sel.year}-${sel.month}` : ""}
            onChange={(e) => {
              const [y, m] = e.target.value.split("-").map(Number);
              setSel(months.find((x) => x.year === y && x.month === m) || null);
            }}
            className="rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] px-3 py-2 text-sm"
          >
            {months.map((m) => (
              <option key={`${m.year}-${m.month}`} value={`${m.year}-${m.month}`}>
                {m.label}
              </option>
            ))}
          </select>
          {sel && (
            <a href={`/api/reports?year=${sel.year}&month=${sel.month}`}>
              <Button variant="outline">
                <Download size={15} /> Excel
              </Button>
            </a>
          )}
        </div>
      </div>

      {/* KPI tiles */}
      {summary && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          <StatTile label="Arrival Rooms" value={fmtInt(summary.totalArrivalRooms)} accent="var(--s1)" />
          <StatTile label="Room Nights" value={fmtNum(summary.totalRoomNights)} accent="var(--s2)" />
          <StatTile label="Avg. Length of Stay" value={fmtNum(summary.alos)} sub="nights / room" accent="var(--s3)" />
          <StatTile label="Residents" value={fmtPct(summary.residentsPct)} sub={`${fmtInt(summary.residentRooms)} rooms`} accent="var(--s4)" />
          <StatTile label="Nationalities" value={fmtInt(summary.distinctCountries)} sub="with arrivals" accent="var(--s7)" />
        </div>
      )}

      {/* Charts row 1 */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card title="Top 10 nationalities" subtitle="by total room nights" className="lg:col-span-2">
          <ResponsiveContainer width="100%" height={320}>
            <BarChart data={top10} layout="vertical" margin={{ left: 8, right: 24 }}>
              <CartesianGrid horizontal={false} stroke="var(--grid)" />
              <XAxis type="number" tick={AXIS} stroke="var(--grid)" />
              <YAxis type="category" dataKey="name" width={130} tick={{ ...AXIS, fontSize: 11 }} stroke="var(--grid)" />
              <Tooltip
                cursor={{ fill: "color-mix(in srgb, var(--s1) 8%, transparent)" }}
                contentStyle={tooltipStyle}
                formatter={(v) => [fmtNum(Number(v)), "Room nights"]}
              />
              <Bar dataKey="roomNights" fill="var(--s1)" radius={[0, 4, 4, 0]} barSize={16} />
            </BarChart>
          </ResponsiveContainer>
        </Card>

        <Card title="Residents vs Tourists" subtitle="share of arrival rooms">
          <ResponsiveContainer width="100%" height={240}>
            <PieChart>
              <Pie data={donut} dataKey="value" nameKey="name" innerRadius={55} outerRadius={90} paddingAngle={2} stroke="var(--surface)" strokeWidth={2}>
                {donut.map((d, i) => (
                  <Cell key={i} fill={d.fill} />
                ))}
              </Pie>
              <Tooltip contentStyle={tooltipStyle} formatter={(v) => fmtNum(Number(v)) + " rooms"} />
              <Legend wrapperStyle={{ fontSize: 12 }} />
            </PieChart>
          </ResponsiveContainer>
          {summary && (
            <div className="mt-1 text-center text-sm text-[var(--text-secondary)]">
              <b className="text-[var(--text-primary)]">{fmtPct(summary.residentsPct)}</b> residents ·{" "}
              <b className="text-[var(--text-primary)]">{fmtPct(summary.touristsPct)}</b> tourists
            </div>
          )}
        </Card>
      </div>

      {/* Charts row 2 */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card title="Daily arrivals trend" subtitle="rooms & room nights by day" className="lg:col-span-2">
          <ResponsiveContainer width="100%" height={260}>
            <LineChart data={trend} margin={{ left: 0, right: 12 }}>
              <CartesianGrid vertical={false} stroke="var(--grid)" />
              <XAxis dataKey="day" tick={AXIS} stroke="var(--grid)" />
              <YAxis tick={AXIS} stroke="var(--grid)" />
              <Tooltip
                contentStyle={tooltipStyle}
                labelFormatter={(d) => `Day ${d}`}
                formatter={(v, n) => [fmtNum(Number(v)), n === "arrivalRooms" ? "Arrival rooms" : "Room nights"]}
              />
              <Legend wrapperStyle={{ fontSize: 12 }} formatter={(v) => (v === "arrivalRooms" ? "Arrival rooms" : "Room nights")} />
              <Line type="monotone" dataKey="arrivalRooms" stroke="var(--s1)" strokeWidth={2} dot={{ r: 2 }} />
              <Line type="monotone" dataKey="roomNights" stroke="var(--s2)" strokeWidth={2} dot={{ r: 2 }} />
            </LineChart>
          </ResponsiveContainer>
        </Card>

        <Card title="By region" subtitle="room nights">
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={regions} margin={{ left: 0, right: 12 }}>
              <CartesianGrid vertical={false} stroke="var(--grid)" />
              <XAxis dataKey="region" tick={{ ...AXIS, fontSize: 10 }} angle={-25} textAnchor="end" height={60} stroke="var(--grid)" interval={0} />
              <YAxis tick={AXIS} stroke="var(--grid)" />
              <Tooltip cursor={{ fill: "color-mix(in srgb, var(--s3) 8%, transparent)" }} contentStyle={tooltipStyle} formatter={(v) => [fmtNum(Number(v)), "Room nights"]} />
              <Bar dataKey="roomNights" fill="var(--s3)" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </Card>
      </div>

      {/* Month over month */}
      {comparison && comparison.previous.totalArrivalRooms > 0 && (
        <Card title="Month-over-month movers" subtitle={`${comparison.current.label} vs ${comparison.previous.label} · change in room nights`}>
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <ResponsiveContainer width="100%" height={280}>
              <BarChart data={comparison.movers.slice(0, 10)} layout="vertical" margin={{ left: 8, right: 24 }}>
                <CartesianGrid horizontal={false} stroke="var(--grid)" />
                <XAxis type="number" tick={AXIS} stroke="var(--grid)" />
                <YAxis type="category" dataKey="country" width={110} tick={{ ...AXIS, fontSize: 11 }} stroke="var(--grid)" />
                <Tooltip contentStyle={tooltipStyle} formatter={(v) => [fmtNum(Number(v)), "Δ room nights"]} />
                <Bar dataKey="delta" radius={[0, 4, 4, 0]} barSize={15}>
                  {comparison.movers.slice(0, 10).map((m, i) => (
                    <Cell key={i} fill={m.delta >= 0 ? "var(--s1)" : "var(--s8)"} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
            <div className="flex flex-col justify-center gap-2">
              {comparison.movers.slice(0, 6).map((m) => (
                <div key={m.country} className="flex items-center justify-between rounded-lg border px-3 py-2" style={{ borderColor: "var(--border)" }}>
                  <span className="text-sm">{m.flag ? m.flag + " " : ""}{m.country}</span>
                  <span className={`flex items-center gap-1 text-sm font-medium ${m.delta >= 0 ? "text-[var(--up)]" : "text-[var(--bad)]"}`}>
                    {m.delta >= 0 ? <TrendingUp size={14} /> : <TrendingDown size={14} />}
                    {m.delta >= 0 ? "+" : ""}{fmtNum(m.delta)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </Card>
      )}

      {/* Full table */}
      <Card
        title="All nationalities"
        subtitle={`${tableRows.length} shown`}
        action={
          <div className="relative">
            <Search size={15} className="absolute left-2.5 top-2.5 text-[var(--text-muted)]" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search country or region…"
              className="w-52 rounded-lg border border-[var(--border-strong)] bg-[var(--surface-2)] py-1.5 pl-8 pr-3 text-sm outline-none focus:border-[var(--brand-accent)]"
            />
          </div>
        }
      >
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b text-left text-xs uppercase tracking-wide text-[var(--text-muted)]" style={{ borderColor: "var(--border)" }}>
                <th className="py-2 pr-3 font-medium">Nationality</th>
                <th className="py-2 pr-3 font-medium">Region</th>
                <th className="py-2 pr-3 text-right font-medium">Arr. Rooms</th>
                <th className="py-2 pr-3 text-right font-medium">Room Nights</th>
                <th className="py-2 pr-3 text-right font-medium">ALOS</th>
                <th className="py-2 pr-3 text-right font-medium">Contribution</th>
              </tr>
            </thead>
            <tbody>
              {tableRows.map((c) => (
                <tr key={c.country} className="border-b last:border-0" style={{ borderColor: "var(--border)" }}>
                  <td className="py-2 pr-3 font-medium">
                    {c.flag ? c.flag + " " : ""}{c.country}
                    {c.isResidence && <Badge color="var(--s4)">Resident</Badge>}
                  </td>
                  <td className="py-2 pr-3 text-[var(--text-secondary)]">{c.region || "—"}</td>
                  <td className="py-2 pr-3 text-right tnum">{fmtInt(c.arrivalRooms)}</td>
                  <td className="py-2 pr-3 text-right tnum">{fmtNum(c.roomNights)}</td>
                  <td className="py-2 pr-3 text-right tnum">{fmtNum(c.alos)}</td>
                  <td className="py-2 pr-3 text-right tnum">{fmtPct(c.contribution)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}

const tooltipStyle = {
  background: "var(--surface)",
  border: "1px solid var(--border-strong)",
  borderRadius: 8,
  fontSize: 12,
  color: "var(--text-primary)",
};

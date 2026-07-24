"use client";
import { useEffect, useState } from "react";
import { FileSpreadsheet, FileText } from "lucide-react";
import { Card, Button, Spinner } from "@/components/ui";
import { fmtInt, fmtNum, fmtPct } from "@/lib/format";
import type { PeriodSummary } from "@/lib/types";

interface Month { year: number; month: number; label: string }

export default function ReportsClient() {
  const [months, setMonths] = useState<Month[]>([]);
  const [sel, setSel] = useState<Month | null>(null);
  const [summary, setSummary] = useState<PeriodSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [pdfBusy, setPdfBusy] = useState(false);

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
        setLoading(false);
      });
  }, [sel]);

  async function downloadPdf() {
    if (!summary || !sel) return;
    setPdfBusy(true);
    const { jsPDF } = await import("jspdf");
    const autoTable = (await import("jspdf-autotable")).default;
    const doc = new jsPDF();
    doc.setFillColor(15, 42, 67);
    doc.rect(0, 0, 210, 22, "F");
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(15);
    doc.text(`Inhouse Nationality Report — ${summary.label}`, 14, 14);

    doc.setTextColor(20, 20, 20);
    doc.setFontSize(10);
    const kpis = [
      `Arrival Rooms: ${fmtInt(summary.totalArrivalRooms)}`,
      `Room Nights: ${fmtNum(summary.totalRoomNights)}`,
      `ALOS: ${fmtNum(summary.alos)}`,
      `Residents: ${fmtPct(summary.residentsPct)}`,
      `Countries: ${fmtInt(summary.distinctCountries)}`,
    ];
    doc.text(kpis.join("    "), 14, 30);

    autoTable(doc, {
      startY: 36,
      head: [["#", "Nationality", "Arr. Rooms", "Room Nights", "ALOS", "Contribution"]],
      body: summary.countries
        .filter((c) => c.arrivalRooms > 0)
        .map((c, i) => [
          i + 1,
          c.country,
          fmtInt(c.arrivalRooms),
          fmtNum(c.roomNights),
          fmtNum(c.alos),
          fmtPct(c.contribution),
        ]),
      headStyles: { fillColor: [15, 42, 67] },
      styles: { fontSize: 8, cellPadding: 1.5 },
      alternateRowStyles: { fillColor: [247, 249, 251] },
    });
    doc.save(`Nationality_Report_${summary.label.replace(" ", "_")}.pdf`);
    setPdfBusy(false);
  }

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold">Reports</h1>
          <p className="text-sm text-[var(--text-muted)]">Generate and export monthly reports</p>
        </div>
        {months.length > 0 && (
          <select
            value={sel ? `${sel.year}-${sel.month}` : ""}
            onChange={(e) => {
              const [y, m] = e.target.value.split("-").map(Number);
              setSel(months.find((x) => x.year === y && x.month === m) || null);
            }}
            className="rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] px-3 py-2 text-sm"
          >
            {months.map((m) => (
              <option key={`${m.year}-${m.month}`} value={`${m.year}-${m.month}`}>{m.label}</option>
            ))}
          </select>
        )}
      </div>

      {!months.length && !loading ? (
        <Card>
          <p className="py-6 text-center text-sm text-[var(--text-secondary)]">No data available to report yet.</p>
        </Card>
      ) : loading ? (
        <Spinner label="Loading report…" />
      ) : summary ? (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Card title="Excel workbook" subtitle="MTD report + daily trend, formatted">
              <p className="mb-4 text-sm text-[var(--text-secondary)]">
                Full month-to-date breakdown per nationality with totals and a daily trend sheet.
              </p>
              {sel && (
                <a href={`/api/reports?year=${sel.year}&month=${sel.month}`}>
                  <Button><FileSpreadsheet size={15} /> Download .xlsx</Button>
                </a>
              )}
            </Card>
            <Card title="PDF report" subtitle="Printable one-file summary">
              <p className="mb-4 text-sm text-[var(--text-secondary)]">
                A clean printable PDF with KPIs and the full nationality table.
              </p>
              <Button onClick={downloadPdf} disabled={pdfBusy}>
                <FileText size={15} /> {pdfBusy ? "Generating…" : "Download .pdf"}
              </Button>
            </Card>
          </div>

          <Card title={`Preview — ${summary.label}`} subtitle="Month to date">
            <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-5">
              <Kpi label="Arr. Rooms" value={fmtInt(summary.totalArrivalRooms)} />
              <Kpi label="Room Nights" value={fmtNum(summary.totalRoomNights)} />
              <Kpi label="ALOS" value={fmtNum(summary.alos)} />
              <Kpi label="Residents" value={fmtPct(summary.residentsPct)} />
              <Kpi label="Countries" value={fmtInt(summary.distinctCountries)} />
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left text-xs uppercase tracking-wide text-[var(--text-muted)]" style={{ borderColor: "var(--border)" }}>
                    <th className="py-2 pr-3 font-medium">#</th>
                    <th className="py-2 pr-3 font-medium">Nationality</th>
                    <th className="py-2 pr-3 text-right font-medium">Arr. Rooms</th>
                    <th className="py-2 pr-3 text-right font-medium">Room Nights</th>
                    <th className="py-2 pr-3 text-right font-medium">ALOS</th>
                    <th className="py-2 pr-3 text-right font-medium">Contribution</th>
                  </tr>
                </thead>
                <tbody>
                  {summary.countries.filter((c) => c.arrivalRooms > 0).map((c, i) => (
                    <tr key={c.country} className="border-b last:border-0" style={{ borderColor: "var(--border)" }}>
                      <td className="py-1.5 pr-3 text-[var(--text-muted)]">{i + 1}</td>
                      <td className="py-1.5 pr-3 font-medium">{c.flag ? c.flag + " " : ""}{c.country}</td>
                      <td className="py-1.5 pr-3 text-right tnum">{fmtInt(c.arrivalRooms)}</td>
                      <td className="py-1.5 pr-3 text-right tnum">{fmtNum(c.roomNights)}</td>
                      <td className="py-1.5 pr-3 text-right tnum">{fmtNum(c.alos)}</td>
                      <td className="py-1.5 pr-3 text-right tnum">{fmtPct(c.contribution)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </>
      ) : null}
    </div>
  );
}

function Kpi({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border p-3" style={{ borderColor: "var(--border)" }}>
      <div className="text-xs text-[var(--text-muted)]">{label}</div>
      <div className="text-lg font-semibold tnum">{value}</div>
    </div>
  );
}

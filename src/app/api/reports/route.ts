import { NextRequest, NextResponse } from "next/server";
import { requireSession, AuthError } from "@/lib/auth";
import { getMonthSummary, getDailyTrend, monthLabel } from "@/lib/analytics";
import ExcelJS from "exceljs";

function handle(e: unknown) {
  if (e instanceof AuthError) return NextResponse.json({ error: e.message }, { status: e.status });
  console.error(e);
  return NextResponse.json({ error: "Server error" }, { status: 500 });
}

const HEADER_FILL = "FF0F2A43";
const ACCENT_FILL = "FFEAF1F8";

// GET /api/reports?year=2026&month=7  -> xlsx download
export async function GET(req: NextRequest) {
  try {
    await requireSession();
    const p = req.nextUrl.searchParams;
    const year = Number(p.get("year"));
    const month = Number(p.get("month"));
    if (!year || !month) return NextResponse.json({ error: "year and month required" }, { status: 400 });

    const [summary, trend] = await Promise.all([
      getMonthSummary(year, month),
      getDailyTrend(year, month),
    ]);

    const wb = new ExcelJS.Workbook();
    wb.creator = "Nationality Report Dashboard";
    wb.created = new Date();

    // ---- Summary / MTD sheet ----
    const ws = wb.addWorksheet("MTD Report", {
      views: [{ state: "frozen", ySplit: 5 }],
    });
    ws.columns = [
      { width: 6 },
      { width: 34 },
      { width: 20 },
      { width: 14 },
      { width: 18 },
      { width: 16 },
    ];

    ws.mergeCells("A1:F1");
    const title = ws.getCell("A1");
    title.value = `Inhouse Nationality Report — ${monthLabel(year, month)} (Month To Date)`;
    title.font = { bold: true, size: 16, color: { argb: "FFFFFFFF" } };
    title.alignment = { vertical: "middle", horizontal: "left", indent: 1 };
    title.fill = { type: "pattern", pattern: "solid", fgColor: { argb: HEADER_FILL } };
    ws.getRow(1).height = 30;

    // KPI band
    ws.getCell("A3").value = "Arrival Rooms";
    ws.getCell("B3").value = summary.totalArrivalRooms;
    ws.getCell("C3").value = "Room Nights";
    ws.getCell("D3").value = summary.totalRoomNights;
    ws.getCell("E3").value = "ALOS";
    ws.getCell("F3").value = summary.alos;
    ws.getCell("A4").value = "Residents %";
    ws.getCell("B4").value = summary.residentsPct;
    ws.getCell("B4").numFmt = "0.0%";
    ws.getCell("C4").value = "Tourists %";
    ws.getCell("D4").value = summary.touristsPct;
    ws.getCell("D4").numFmt = "0.0%";
    ws.getCell("E4").value = "Countries";
    ws.getCell("F4").value = summary.distinctCountries;
    for (const addr of ["A3", "C3", "E3", "A4", "C4", "E4"]) {
      ws.getCell(addr).font = { bold: true, color: { argb: "FF0F2A43" } };
    }

    // table header
    const headerRow = ws.getRow(5);
    ["#", "Nationality", "Ave. LOS", "Arr. Rooms", "Total Room Nights", "Contribution"].forEach((h, i) => {
      const cell = headerRow.getCell(i + 1);
      cell.value = h;
      cell.font = { bold: true, color: { argb: "FFFFFFFF" } };
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: HEADER_FILL } };
      cell.alignment = { vertical: "middle" };
    });
    headerRow.height = 20;

    let r = 6;
    summary.countries
      .filter((c) => c.arrivalRooms > 0)
      .forEach((c, idx) => {
        const row = ws.getRow(r);
        row.getCell(1).value = idx + 1;
        row.getCell(2).value = (c.flag ? c.flag + " " : "") + c.country;
        row.getCell(3).value = c.alos;
        row.getCell(4).value = c.arrivalRooms;
        row.getCell(5).value = c.roomNights;
        row.getCell(6).value = c.contribution;
        row.getCell(6).numFmt = "0.0%";
        if (c.isResidence) {
          for (let i = 1; i <= 6; i++)
            row.getCell(i).fill = { type: "pattern", pattern: "solid", fgColor: { argb: ACCENT_FILL } };
          row.font = { bold: true };
        } else if (idx % 2 === 1) {
          for (let i = 1; i <= 6; i++)
            row.getCell(i).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF7F9FB" } };
        }
        r++;
      });

    // totals row
    const totalRow = ws.getRow(r);
    totalRow.getCell(2).value = "TOTAL";
    totalRow.getCell(3).value = summary.alos;
    totalRow.getCell(4).value = summary.totalArrivalRooms;
    totalRow.getCell(5).value = summary.totalRoomNights;
    totalRow.font = { bold: true };
    for (let i = 1; i <= 6; i++)
      totalRow.getCell(i).border = { top: { style: "thin" } };

    // ---- Daily trend sheet ----
    const ts = wb.addWorksheet("Daily Trend");
    ts.columns = [
      { header: "Day", key: "day", width: 8 },
      { header: "Arrival Rooms", key: "arrivalRooms", width: 16 },
      { header: "Room Nights", key: "roomNights", width: 16 },
      { header: "ALOS", key: "alos", width: 10 },
    ];
    ts.getRow(1).font = { bold: true, color: { argb: "FFFFFFFF" } };
    ts.getRow(1).eachCell((c) => (c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: HEADER_FILL } }));
    trend.forEach((t) => ts.addRow(t));

    const buffer = await wb.xlsx.writeBuffer();
    const filename = `Nationality_Report_${monthLabel(year, month).replace(" ", "_")}.xlsx`;
    return new NextResponse(buffer, {
      status: 200,
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="${filename}"`,
      },
    });
  } catch (e) {
    return handle(e);
  }
}

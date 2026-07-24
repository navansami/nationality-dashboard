import { getDb, COL } from "./mongodb";
import { countryMeta } from "./countries";
import type { CountryStat, Entry, PeriodSummary } from "./types";

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

export function monthLabel(year: number, month: number) {
  return `${MONTHS[month - 1]} ${year}`;
}

function toStats(rows: { country: string; isResidence: boolean; arrivalRooms: number; roomNights: number }[]): {
  countries: CountryStat[];
  totalArrivalRooms: number;
  totalRoomNights: number;
  residentRooms: number;
  touristRooms: number;
} {
  const totalArrivalRooms = rows.reduce((s, r) => s + r.arrivalRooms, 0);
  const totalRoomNights = rows.reduce((s, r) => s + r.roomNights, 0);
  const residentRooms = rows
    .filter((r) => r.isResidence)
    .reduce((s, r) => s + r.arrivalRooms, 0);
  const touristRooms = totalArrivalRooms - residentRooms;

  const countries: CountryStat[] = rows
    .map((r) => {
      const meta = r.isResidence ? undefined : countryMeta(r.country);
      return {
        country: r.country,
        isResidence: r.isResidence,
        arrivalRooms: round2(r.arrivalRooms),
        roomNights: round2(r.roomNights),
        alos: r.arrivalRooms ? round2(r.roomNights / r.arrivalRooms) : 0,
        contribution: totalArrivalRooms ? r.arrivalRooms / totalArrivalRooms : 0,
        region: meta?.region ?? (r.isResidence ? "Residents" : undefined),
        flag: meta?.flag,
      };
    })
    .sort((a, b) => b.roomNights - a.roomNights);

  return { countries, totalArrivalRooms, totalRoomNights, residentRooms, touristRooms };
}

function round2(n: number) {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

/** Month-to-date summary: aggregate per-country across all days in the month. */
export async function getMonthSummary(
  year: number,
  month: number
): Promise<PeriodSummary> {
  const db = await getDb();
  const agg = await db
    .collection<Entry>(COL.entries)
    .aggregate<{ _id: string; isResidence: boolean; arrivalRooms: number; roomNights: number }>([
      { $match: { year, month } },
      {
        $group: {
          _id: "$country",
          isResidence: { $first: "$isResidence" },
          arrivalRooms: { $sum: "$arrivalRooms" },
          roomNights: { $sum: "$roomNights" },
        },
      },
    ])
    .toArray();

  const rows = agg.map((r) => ({
    country: r._id,
    isResidence: r.isResidence,
    arrivalRooms: r.arrivalRooms,
    roomNights: r.roomNights,
  }));
  const { countries, totalArrivalRooms, totalRoomNights, residentRooms, touristRooms } =
    toStats(rows);

  return {
    scope: "month",
    label: monthLabel(year, month),
    year,
    month,
    totalArrivalRooms: round2(totalArrivalRooms),
    totalRoomNights: round2(totalRoomNights),
    alos: totalArrivalRooms ? round2(totalRoomNights / totalArrivalRooms) : 0,
    residentRooms: round2(residentRooms),
    touristRooms: round2(touristRooms),
    residentsPct: totalArrivalRooms ? residentRooms / totalArrivalRooms : 0,
    touristsPct: totalArrivalRooms ? touristRooms / totalArrivalRooms : 0,
    distinctCountries: countries.filter((c) => !c.isResidence && c.arrivalRooms > 0).length,
    countries,
  };
}

/** Single day summary. */
export async function getDaySummary(date: string): Promise<PeriodSummary> {
  const db = await getDb();
  const [y, m, d] = date.split("-").map(Number);
  const rows = await db
    .collection<Entry>(COL.entries)
    .find({ date })
    .toArray();
  const mapped = rows.map((r) => ({
    country: r.country,
    isResidence: r.isResidence,
    arrivalRooms: r.arrivalRooms,
    roomNights: r.roomNights,
  }));
  const { countries, totalArrivalRooms, totalRoomNights, residentRooms, touristRooms } =
    toStats(mapped);

  return {
    scope: "day",
    label: date,
    year: y,
    month: m,
    day: d,
    totalArrivalRooms: round2(totalArrivalRooms),
    totalRoomNights: round2(totalRoomNights),
    alos: totalArrivalRooms ? round2(totalRoomNights / totalArrivalRooms) : 0,
    residentRooms: round2(residentRooms),
    touristRooms: round2(touristRooms),
    residentsPct: totalArrivalRooms ? residentRooms / totalArrivalRooms : 0,
    touristsPct: totalArrivalRooms ? touristRooms / totalArrivalRooms : 0,
    distinctCountries: countries.filter((c) => !c.isResidence && c.arrivalRooms > 0).length,
    countries,
  };
}

/** Per-day totals across the month (for trend chart). */
export async function getDailyTrend(year: number, month: number) {
  const db = await getDb();
  const agg = await db
    .collection<Entry>(COL.entries)
    .aggregate<{ _id: number; arrivalRooms: number; roomNights: number }>([
      { $match: { year, month } },
      {
        $group: {
          _id: "$day",
          arrivalRooms: { $sum: "$arrivalRooms" },
          roomNights: { $sum: "$roomNights" },
        },
      },
      { $sort: { _id: 1 } },
    ])
    .toArray();
  return agg.map((r) => ({
    day: r._id,
    arrivalRooms: round2(r.arrivalRooms),
    roomNights: round2(r.roomNights),
    alos: r.arrivalRooms ? round2(r.roomNights / r.arrivalRooms) : 0,
  }));
}

/** Region breakdown for the month. */
export async function getRegionBreakdown(year: number, month: number) {
  const summary = await getMonthSummary(year, month);
  const map = new Map<string, { region: string; arrivalRooms: number; roomNights: number }>();
  for (const c of summary.countries) {
    const region = c.region || "Other";
    const cur = map.get(region) || { region, arrivalRooms: 0, roomNights: 0 };
    cur.arrivalRooms += c.arrivalRooms;
    cur.roomNights += c.roomNights;
    map.set(region, cur);
  }
  return Array.from(map.values())
    .map((r) => ({ ...r, arrivalRooms: round2(r.arrivalRooms), roomNights: round2(r.roomNights) }))
    .sort((a, b) => b.roomNights - a.roomNights);
}

/** List of months that have data, newest first. */
export async function getAvailableMonths(): Promise<{ year: number; month: number; label: string }[]> {
  const db = await getDb();
  const agg = await db
    .collection<Entry>(COL.entries)
    .aggregate<{ _id: { year: number; month: number } }>([
      { $group: { _id: { year: "$year", month: "$month" } } },
      { $sort: { "_id.year": -1, "_id.month": -1 } },
    ])
    .toArray();
  return agg.map((r) => ({
    year: r._id.year,
    month: r._id.month,
    label: monthLabel(r._id.year, r._id.month),
  }));
}

/** Month-over-month comparison of top movers. */
export async function getMonthComparison(year: number, month: number) {
  const prevMonth = month === 1 ? 12 : month - 1;
  const prevYear = month === 1 ? year - 1 : year;
  const [cur, prev] = await Promise.all([
    getMonthSummary(year, month),
    getMonthSummary(prevYear, prevMonth),
  ]);
  const prevMap = new Map(prev.countries.map((c) => [c.country, c]));
  const movers = cur.countries.map((c) => {
    const p = prevMap.get(c.country);
    return {
      country: c.country,
      flag: c.flag,
      current: c.roomNights,
      previous: p?.roomNights ?? 0,
      delta: round2(c.roomNights - (p?.roomNights ?? 0)),
    };
  });
  return {
    current: { label: cur.label, totalRoomNights: cur.totalRoomNights, totalArrivalRooms: cur.totalArrivalRooms, alos: cur.alos },
    previous: { label: prev.label, totalRoomNights: prev.totalRoomNights, totalArrivalRooms: prev.totalArrivalRooms, alos: prev.alos },
    movers: movers.sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta)),
  };
}

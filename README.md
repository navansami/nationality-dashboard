# Nationality Report Dashboard

A web app that replaces the `(Nationality_Report) July.xlsx` workbook with an
interactive dashboard, per-day data entry, monthly analytics, and Excel/PDF
report generation — backed by **MongoDB Atlas**.

## What it does

- **Data entry** — pick any date, add nationalities (all countries of the world
  are available), enter **arrival rooms** and **total room nights**. Average
  Length of Stay (ALOS = nights ÷ rooms) is computed automatically. Each day is
  stored as one document per (date, country), so days can have completely
  different country lists.
- **Dashboard** — KPIs (arrival rooms, room nights, ALOS, residents %, distinct
  nationalities), top-10 nationalities by room nights, residents vs tourists,
  daily arrivals trend, region breakdown, month-over-month movers, and a
  searchable full-nationality table. Switch between months.
- **Reports** — download a formatted **Excel** workbook (MTD report + daily
  trend) or a printable **PDF** for any month.
- **Accounts & roles** — `admin` (full access + user management + data import),
  `editor` (data entry + view), `viewer` (view + reports only).

## Setup

1. Install dependencies:

   ```bash
   npm install
   ```

2. Environment — `.env.local` holds your Atlas credentials:

   ```ini
   MONGODB_URI="mongodb+srv://<user>:<pass>@<cluster>.mongodb.net"
   MONGODB_DB="nationality"
   AUTH_SECRET="<random 64-hex string>"   # signs session cookies
   # Optional: only needed if your local DNS refuses Node's SRV lookups
   MONGODB_DNS_SERVERS="8.8.8.8,1.1.1.1"
   ```

3. Run:

   ```bash
   npm run dev      # http://localhost:3000
   # or
   npm run build && npm start
   ```

4. Open the app. On first launch it asks you to **create the first admin
   account**. After signing in, go to **Users → Import July sample** to load the
   data from the original spreadsheet (optional), or head to **Data Entry** to
   start a fresh day.

## The DNS note

`mongodb+srv://` URIs require an SRV DNS lookup. Some local resolvers (commonly
on Windows) refuse Node's SRV queries even though the OS resolves them fine —
you'd see `querySrv ECONNREFUSED`. When `MONGODB_DNS_SERVERS` is set, the app
resolves the SRV/TXT records itself against those servers and connects using a
plain host list, sidestepping the problem. Remove the variable if your
environment doesn't need it (e.g. most cloud hosts).

## Architecture

- **Next.js 16 (App Router) + TypeScript + Tailwind v4**, React 19.
- **MongoDB** (native driver). Collections: `users`, `entries`.
- **Auth**: signed JWT session cookie (`jose` + `bcryptjs`), route protection in
  `src/proxy.ts`.
- **Charts**: Recharts, using a colorblind-validated categorical palette.
- **Reports**: `exceljs` (server) and `jspdf` + `jspdf-autotable` (client).

Key files:

| Path | Purpose |
|------|---------|
| `src/lib/mongodb.ts` | Connection (with SRV-rewrite fallback) + indexes |
| `src/lib/auth.ts` | Sessions, roles, password hashing |
| `src/lib/analytics.ts` | Month/day aggregation, trends, comparisons |
| `src/lib/countries.ts` | All ISO-3166 countries + region + alias mapping |
| `src/app/api/*` | REST endpoints |
| `src/components/*Client.tsx` | Dashboard / Entry / Reports / Admin UIs |

## Data model (`entries`)

```jsonc
{
  "date": "2026-07-01", "year": 2026, "month": 7, "day": 1,
  "country": "France",          // canonical name, or "UAE Residences"
  "isResidence": false,
  "arrivalRooms": 6,
  "roomNights": 19.02,          // ALOS derived on read = roomNights / arrivalRooms
  "updatedAt": "…", "updatedBy": "admin@hotel.com"
}
```

Unique index on `(date, country)`; saving a day replaces that day's rows.

export type Role = "admin" | "editor" | "viewer";

export interface User {
  _id?: string;
  email: string;
  name: string;
  passwordHash: string;
  role: Role;
  createdAt: Date;
}

export interface SessionUser {
  id: string;
  email: string;
  name: string;
  role: Role;
}

/** One document per (date, country). ALOS is derived = roomNights / arrivalRooms. */
export interface Entry {
  _id?: string;
  date: string; // "YYYY-MM-DD"
  year: number;
  month: number; // 1-12
  day: number;
  country: string; // canonical name, or "UAE Residences"
  isResidence: boolean;
  arrivalRooms: number;
  roomNights: number;
  updatedAt: Date;
  updatedBy?: string;
}

export interface CountryStat {
  country: string;
  isResidence: boolean;
  arrivalRooms: number;
  roomNights: number;
  alos: number;
  contribution: number; // share of arrival rooms
  region?: string;
  flag?: string;
}

export interface PeriodSummary {
  scope: "day" | "month";
  label: string;
  year: number;
  month: number;
  day?: number;
  totalArrivalRooms: number;
  totalRoomNights: number;
  alos: number;
  residentRooms: number;
  touristRooms: number;
  residentsPct: number;
  touristsPct: number;
  distinctCountries: number;
  countries: CountryStat[];
}

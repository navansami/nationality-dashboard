import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Nationality Report Dashboard",
  description: "Inhouse nationality analytics, data entry and reporting.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className="h-full">
      <body className="min-h-full">{children}</body>
    </html>
  );
}

import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import EntryClient from "@/components/EntryClient";

export default async function EntryPage() {
  const user = await getSession();
  if (!user) redirect("/login");
  if (user.role === "viewer") redirect("/dashboard");
  return <EntryClient />;
}

import { redirect } from "next/navigation";

/** This page was replaced by the two assistants on the dashboard. Keeps old links working. */
export default function SettingsPage() {
  redirect("/dashboard");
}

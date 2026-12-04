import AdminShell from "../../components/admin-shell";
import { cookies } from "next/headers";
import { isAdminSessionValid } from "../../lib/admin-auth";
import { notFound } from "next/navigation";

export default async function AdminPage() {
  if (process.env.NODE_ENV === "production") notFound();
  const cookieStore = await cookies();
  return <AdminShell authorized={isAdminSessionValid(cookieStore.get("transcripta-admin-session")?.value)} />;
}

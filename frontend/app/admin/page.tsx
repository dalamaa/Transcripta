import AdminShell from "../../components/admin-shell";
import { cookies } from "next/headers";
import { isAdminSessionValid } from "../../lib/admin-auth";

export default async function AdminPage() {
  const cookieStore = await cookies();
  return <AdminShell authorized={isAdminSessionValid(cookieStore.get("transcripta-admin-session")?.value)} />;
}

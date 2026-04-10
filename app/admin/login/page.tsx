import { unstable_noStore as noStore } from "next/cache";
import { redirect } from "next/navigation";

import { LoginForm } from "@/components/admin/login-form";
import { isAdminAuthenticated } from "@/lib/auth/admin";

export default async function AdminLoginPage() {
  noStore();

  if (await isAdminAuthenticated()) {
    redirect("/admin");
  }

  return <LoginForm />;
}

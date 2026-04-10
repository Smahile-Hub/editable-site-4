import { unstable_noStore as noStore } from "next/cache";

import { AdminApp } from "@/components/admin/admin-app";
import { workspaceStore } from "@/lib/editor/workspace-store";
import { pageStore } from "@/lib/pages/page-store";

export default async function AdminDashboardPage() {
  noStore();

  const pages = await pageStore.listPages();
  const workspace = await workspaceStore.getWorkspace(pages);

  return <AdminApp initialPages={pages} initialWorkspace={workspace} />;
}

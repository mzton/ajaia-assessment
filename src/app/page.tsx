import { redirect } from "next/navigation";
import { AppHeader } from "@/components/AppHeader";
import { Dashboard } from "@/components/Dashboard";
import { listDocumentsForUser } from "@/lib/documents";
import { getSessionUser } from "@/lib/session";

export default async function HomePage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  const lists = await listDocumentsForUser(user.id);

  return (
    <>
      <AppHeader user={user} />
      <Dashboard lists={lists} />
    </>
  );
}

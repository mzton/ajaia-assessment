import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { AppHeader } from "@/components/AppHeader";
import { DocumentEditor } from "@/components/DocumentEditor";
import { loadDocument } from "@/lib/documents";
import { HttpError } from "@/lib/http";
import { getSessionUser } from "@/lib/session";

export default async function DocumentPage({ params }: PageProps<"/docs/[id]">) {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  const { id } = await params;

  let loaded;
  try {
    loaded = await loadDocument(id, user, "read");
  } catch (e) {
    if (e instanceof HttpError && e.status === 404) notFound();
    if (e instanceof HttpError && e.status === 403) {
      return (
        <>
          <AppHeader user={user} />
          <main className="mx-auto max-w-md flex-1 px-4 py-20 text-center">
            <h1 className="text-xl font-semibold">You don&apos;t have access to this document</h1>
            <p className="mt-2 text-sm text-muted">
              Ask the owner to share it with {user.email}, or switch to another user.
            </p>
            <Link href="/" className="mt-6 inline-block text-sm text-accent underline">
              Back to documents
            </Link>
          </main>
        </>
      );
    }
    throw e;
  }

  const { doc, access } = loaded;
  return (
    <>
      <AppHeader user={user} />
      <DocumentEditor
        key={doc.id}
        doc={{
          id: doc.id,
          title: doc.title,
          content: doc.content as object,
          updatedAt: doc.updatedAt.toISOString(),
          owner: doc.owner,
        }}
        access={access}
      />
    </>
  );
}

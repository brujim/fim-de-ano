import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/page-skeleton";
import { requireUser } from "@/lib/auth";
import { getMyGroups } from "@/lib/data";
import { formatBRL } from "@/lib/utils";
import { CreateGroupForm } from "./create-group-form";

export const metadata: Metadata = { title: "Meus grupos" };

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Dashboard />
    </Suspense>
  );
}

async function Dashboard() {
  const user = await requireUser("/painel");
  const groups = await getMyGroups(user.id);

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_360px]">
      <section>
        <h1 className="font-display text-3xl font-semibold">Olá, {user.name.split(" ")[0]} 👋</h1>
        <p className="mt-1 text-muted">Seus grupos de amigo secreto.</p>

        {groups.length === 0 ? (
          <div className="card mt-6 text-center">
            <p className="text-4xl" aria-hidden>🎄</p>
            <p className="mt-2 font-medium">Você ainda não participa de nenhum grupo.</p>
            <p className="text-sm text-muted">Crie um ao lado ou peça o link de convite a um amigo.</p>
          </div>
        ) : (
          <ul className="mt-6 grid gap-3 sm:grid-cols-2">
            {groups.map((g) => (
              <li key={g.id}>
                <Link href={`/grupos/${g.id}`} className="card block transition hover:border-primary/40 hover:shadow-md">
                  <div className="flex items-start justify-between gap-2">
                    <h2 className="font-semibold">{g.name}</h2>
                    {g.drawnAt ? (
                      <span className="rounded-full bg-accent-soft px-2 py-0.5 text-xs font-semibold text-accent">Sorteado</span>
                    ) : (
                      <span className="rounded-full bg-surface-2 px-2 py-0.5 text-xs font-semibold text-muted">Aguardando</span>
                    )}
                  </div>
                  <p className="mt-2 text-sm text-muted">
                    {g.memberCount} {g.memberCount === 1 ? "participante" : "participantes"}
                    {g.budgetCents ? ` · até ${formatBRL(g.budgetCents)}` : ""}
                    {g.ownerId === user.id ? " · você organiza" : ""}
                  </p>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <aside>
        <CreateGroupForm />
      </aside>
    </div>
  );
}

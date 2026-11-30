import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { joinGroup } from "@/app/actions";
import { ActionButton } from "@/components/action-button";
import { Avatar } from "@/components/avatar";
import { PageSkeleton } from "@/components/page-skeleton";
import { getSession } from "@/lib/auth";
import { getGroupByInvite } from "@/lib/data";
import { formatBRL } from "@/lib/utils";

export const metadata: Metadata = { title: "Convite" };

export default function Page({ params }: PageProps<"/convite/[code]">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Invite params={params} />
    </Suspense>
  );
}

async function Invite({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const [session, found] = await Promise.all([getSession(), getGroupByInvite(code)]);
  if (!found) notFound();
  const { group, members, owner } = found;

  if (session && members.some((m) => m.id === session.user.id)) {
    redirect(`/grupos/${group.id}`);
  }

  return (
    <div className="mx-auto max-w-md">
      <div className="card p-7 text-center">
        <p className="text-5xl" aria-hidden>🎁</p>
        <p className="mt-3 text-sm text-muted">
          {owner ? <><strong className="text-foreground">{owner.name}</strong> convidou você para</> : "Você foi convidado para"}
        </p>
        <h1 className="mt-1 font-display text-3xl font-semibold">{group.name}</h1>
        {group.description && <p className="mt-2 text-muted">{group.description}</p>}
        {group.budgetCents && <p className="mt-2 text-sm">Valor sugerido: <strong>{formatBRL(group.budgetCents)}</strong></p>}

        <div className="mt-5 flex justify-center -space-x-2">
          {members.slice(0, 8).map((m) => (
            <span key={m.id} className="rounded-full ring-2 ring-surface"><Avatar user={m} size={34} /></span>
          ))}
        </div>
        <p className="mt-2 text-xs text-muted">{members.length} já participam</p>

        <div className="mt-6">
          {group.drawnAt ? (
            <p className="rounded-lg bg-surface-2 px-3 py-2 text-sm">
              O sorteio deste grupo já foi realizado. Peça ao organizador para desfazê-lo se quiser entrar.
            </p>
          ) : session ? (
            <ActionButton action={joinGroup.bind(null, code)} pendingLabel="Entrando…" className="btn-primary w-full">
              Participar do grupo
            </ActionButton>
          ) : (
            <div className="space-y-2">
              <Link href={`/entrar?modo=cadastro&next=/convite/${code}`} className="btn-primary w-full">Criar conta e participar</Link>
              <Link href={`/entrar?next=/convite/${code}`} className="btn-secondary w-full">Já tenho conta</Link>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

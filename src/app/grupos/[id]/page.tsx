import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import {
  deleteGroup,
  leaveGroup,
  regenerateInvite,
  removeMember,
  resetDraw,
  runDraw,
} from "@/app/actions";
import { ActionButton } from "@/components/action-button";
import { Avatar } from "@/components/avatar";
import { PageSkeleton } from "@/components/page-skeleton";
import { requireUser } from "@/lib/auth";
import { getGroupForMember, getMyAssignment } from "@/lib/data";
import { formatBRL } from "@/lib/utils";
import { InviteLink } from "./invite-link";
import { Reveal } from "./reveal";

export const metadata: Metadata = { title: "Grupo" };

export default function Page({ params }: PageProps<"/grupos/[id]">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <GroupView params={params} />
    </Suspense>
  );
}

async function GroupView({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser(`/grupos/${id}`);
  const data = await getGroupForMember(id, user.id);
  if (!data) notFound();
  const { group, members, isOwner } = data;
  const myPick = group.drawnAt ? await getMyAssignment(group.id, user.id) : null;
  const eventDate = group.eventDate
    ? new Date(`${group.eventDate}T12:00:00`).toLocaleDateString("pt-BR", { day: "2-digit", month: "long", year: "numeric" })
    : null;

  return (
    <div className="space-y-6">
      <div>
        <Link href="/painel" className="text-sm text-muted hover:text-foreground">← Meus grupos</Link>
        <h1 className="mt-2 font-display text-3xl font-semibold sm:text-4xl">{group.name}</h1>
        {group.description && <p className="mt-1 text-muted">{group.description}</p>}
        <div className="mt-3 flex flex-wrap gap-2 text-sm">
          {eventDate && <Chip>📅 {eventDate}</Chip>}
          {group.budgetCents && <Chip>💰 até {formatBRL(group.budgetCents)}</Chip>}
          <Chip>👥 {members.length} participantes</Chip>
        </div>
      </div>

      {group.drawnAt ? (
        myPick ? (
          <Reveal pick={myPick} />
        ) : (
          <div className="card">
            Você entrou depois do sorteio, então não está nele. Peça ao organizador para refazer o sorteio.
          </div>
        )
      ) : (
        <div className="card border-dashed">
          <p className="font-medium">⏳ O sorteio ainda não foi feito.</p>
          <p className="text-sm text-muted">
            {isOwner
              ? "Quando todo mundo tiver entrado, clique em “Sortear” (mínimo de 3 pessoas)."
              : "Assim que o organizador sortear, você verá aqui quem tirou."}
          </p>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <section className="card">
          <h2 className="font-display text-xl font-semibold">Participantes</h2>
          <p className="text-sm text-muted">Veja a lista de desejos de cada um.</p>
          <ul className="mt-4 divide-y divide-border">
            {members.map((m) => (
              <li key={m.id} className="flex items-center gap-3 py-3">
                <Avatar user={m} size={36} />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">
                    {m.name}
                    {m.id === user.id && <span className="text-muted"> (você)</span>}
                  </p>
                  {m.id === group.ownerId && <p className="text-xs text-gold">Organizador</p>}
                </div>
                <Link
                  href={m.id === user.id ? "/minha-lista" : `/lista/${m.id}`}
                  className="btn-ghost px-3 text-xs"
                >
                  Ver lista →
                </Link>
                {isOwner && !group.drawnAt && m.id !== group.ownerId && (
                  <ActionButton
                    action={removeMember.bind(null, group.id, m.id)}
                    confirm="Remover?"
                    className="btn-ghost px-2 text-xs"
                  >
                    ✕
                  </ActionButton>
                )}
              </li>
            ))}
          </ul>
        </section>

        <aside className="space-y-4">
          {!group.drawnAt && (
            <div className="card space-y-3">
              <h2 className="font-semibold">Convide a turma</h2>
              <InviteLink code={group.inviteCode} />
              {isOwner && (
                <ActionButton action={regenerateInvite.bind(null, group.id)} confirm="Invalidar link atual?" className="btn-ghost px-0 text-xs">
                  Gerar novo link
                </ActionButton>
              )}
            </div>
          )}

          {isOwner ? (
            <div className="card space-y-3">
              <h2 className="font-semibold">Organização</h2>
              {!group.drawnAt ? (
                <ActionButton
                  action={runDraw.bind(null, group.id)}
                  confirm={`Sortear entre ${members.length}?`}
                  pendingLabel="Sorteando…"
                  className="btn-primary w-full"
                >
                  🎲 Sortear agora
                </ActionButton>
              ) : (
                <ActionButton
                  action={resetDraw.bind(null, group.id)}
                  confirm="Desfazer o sorteio para todos?"
                  className="btn-secondary"
                >
                  Desfazer sorteio
                </ActionButton>
              )}
              <div className="border-t border-border pt-3">
                <ActionButton
                  action={deleteGroup.bind(null, group.id)}
                  confirm="Excluir grupo definitivamente?"
                  className="btn-ghost px-0 text-xs text-primary"
                >
                  Excluir grupo
                </ActionButton>
              </div>
            </div>
          ) : (
            !group.drawnAt && (
              <ActionButton action={leaveGroup.bind(null, group.id)} confirm="Sair do grupo?" className="btn-ghost px-0 text-sm">
                Sair do grupo
              </ActionButton>
            )
          )}
        </aside>
      </div>
    </div>
  );
}

function Chip({ children }: { children: React.ReactNode }) {
  return <span className="rounded-full border border-border bg-surface px-3 py-1">{children}</span>;
}

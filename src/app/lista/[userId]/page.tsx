import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { markPurchased, unmarkPurchased } from "@/app/actions";
import { ActionButton } from "@/components/action-button";
import { Avatar } from "@/components/avatar";
import { ItemCard } from "@/components/item-card";
import { PageSkeleton } from "@/components/page-skeleton";
import { requireUser } from "@/lib/auth";
import { getUser, getWishlistForViewer } from "@/lib/data";

export const metadata: Metadata = { title: "Lista de desejos" };

export default function Page({ params }: PageProps<"/lista/[userId]">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <OtherList params={params} />
    </Suspense>
  );
}

async function OtherList({ params }: { params: Promise<{ userId: string }> }) {
  const { userId } = await params;
  const viewer = await requireUser(`/lista/${userId}`);
  if (userId === viewer.id) redirect("/minha-lista");

  const [owner, items] = await Promise.all([getUser(userId), getWishlistForViewer(userId, viewer.id)]);
  if (!owner || !items) notFound();

  const first = owner.name.split(" ")[0];
  const bought = items.filter((i) => i.purchasedBy).length;

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Avatar user={owner} size={56} />
        <div>
          <h1 className="font-display text-3xl font-semibold">Lista de {first}</h1>
          <p className="text-sm text-muted">
            {items.length} {items.length === 1 ? "item" : "itens"} · {bought} já {bought === 1 ? "comprado" : "comprados"}
          </p>
        </div>
      </div>

      <p className="rounded-xl border border-accent/30 bg-accent-soft px-4 py-3 text-sm text-accent">
        🤫 Marcou um item como comprado? Todo mundo do grupo vê, <strong>menos {first}</strong>.
      </p>

      {items.length === 0 ? (
        <div className="card text-center text-muted">{first} ainda não adicionou presentes.</div>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {items.map((item) => {
            const p = item.purchasedBy;
            return (
              <ItemCard
                key={item.id}
                item={item}
                dimmed={Boolean(p && p.id !== viewer.id)}
                footer={
                  <span className="ml-auto">
                    {!p ? (
                      <ActionButton action={markPurchased.bind(null, item.id)} className="btn-secondary px-3 py-1 text-xs">
                        Marcar como comprado
                      </ActionButton>
                    ) : p.id === viewer.id ? (
                      <span className="flex items-center gap-2">
                        <span className="rounded-full bg-accent-soft px-2 py-1 text-xs font-semibold text-accent">✓ Você comprou</span>
                        <ActionButton action={unmarkPurchased.bind(null, item.id)} className="btn-ghost px-2 py-1 text-xs">
                          Desfazer
                        </ActionButton>
                      </span>
                    ) : (
                      <span className="rounded-full bg-surface-2 px-2 py-1 text-xs font-semibold text-muted">
                        ✓ Comprado por {p.name.split(" ")[0]}
                      </span>
                    )}
                  </span>
                }
              />
            );
          })}
        </div>
      )}
    </div>
  );
}

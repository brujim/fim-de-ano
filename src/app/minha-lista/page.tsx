import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { deleteItem } from "@/app/actions";
import { ActionButton } from "@/components/action-button";
import { ItemCard } from "@/components/item-card";
import { PageSkeleton } from "@/components/page-skeleton";
import { requireUser } from "@/lib/auth";
import { getWishlistForViewer } from "@/lib/data";
import { AddItemForm } from "./add-item-form";
import { BookmarkletInstall } from "./bookmarklet-install";

export const metadata: Metadata = { title: "Minha lista" };

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <MyList />
    </Suspense>
  );
}

async function MyList() {
  const user = await requireUser("/minha-lista");
  // viewer == dono: as marcações de compra nunca são consultadas
  const items = (await getWishlistForViewer(user.id, user.id)) ?? [];

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_380px]">
      <section>
        <h1 className="font-display text-3xl font-semibold">Minha lista de desejos</h1>
        <p className="mt-1 text-muted">
          Todos os participantes dos seus grupos podem ver esta lista. Se alguém comprar um item, você não fica sabendo. 🤫
        </p>
        {items.length === 0 ? (
          <div className="card mt-6 text-center">
            <p className="text-4xl" aria-hidden>📝</p>
            <p className="mt-2 font-medium">Sua lista está vazia.</p>
            <p className="text-sm text-muted">Busque um presente ou cole o link de um produto ao lado.</p>
            <Link href="/minha-lista/buscar" className="btn-primary mt-4">🔎 Buscar presentes</Link>
          </div>
        ) : (
          <div className="mt-6 space-y-3">
            {items.map((item) => (
              <ItemCard
                key={item.id}
                item={item}
                footer={
                  <ActionButton action={deleteItem.bind(null, item.id)} confirm="Remover?" className="btn-ghost ml-auto px-3 py-1 text-xs">
                    Remover
                  </ActionButton>
                }
              />
            ))}
          </div>
        )}
      </section>
      <aside className="space-y-4">
        <Link href="/minha-lista/buscar" className="card flex items-center gap-3 p-4 transition-colors hover:border-primary">
          <span className="text-2xl" aria-hidden>🔎</span>
          <span className="flex-1">
            <span className="block font-semibold">Buscar presentes</span>
            <span className="block text-sm text-muted">Pesquise nas lojas, filtre por preço e adicione com um clique.</span>
          </span>
          <span aria-hidden className="text-muted">→</span>
        </Link>
        <AddItemForm />
        <BookmarkletInstall />
      </aside>
    </div>
  );
}

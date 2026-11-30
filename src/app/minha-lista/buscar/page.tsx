import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/page-skeleton";
import { requireUser } from "@/lib/auth";
import { getMyGroups, getWishlistForViewer } from "@/lib/data";
import { isShoppingSearchEnabled } from "@/lib/shopping-search";
import { ProductSearch, type BudgetOption } from "./product-search";

export const metadata: Metadata = { title: "Buscar presentes" };

export default function Page({ searchParams }: PageProps<"/minha-lista/buscar">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <SearchPage searchParams={searchParams} />
    </Suspense>
  );
}

async function SearchPage({ searchParams }: Pick<PageProps<"/minha-lista/buscar">, "searchParams">) {
  const sp = await searchParams;
  const q = (Array.isArray(sp.q) ? sp.q[0] : sp.q)?.slice(0, 120) ?? "";
  const user = await requireUser(`/minha-lista/buscar${q ? `?q=${encodeURIComponent(q)}` : ""}`);

  const [groups, items] = await Promise.all([
    getMyGroups(user.id),
    getWishlistForViewer(user.id, user.id),
  ]);

  // Orçamentos dos grupos viram atalhos de faixa de preço
  const budgets = new Map<number, string[]>();
  for (const g of groups) {
    if (g.budgetCents) budgets.set(g.budgetCents, [...(budgets.get(g.budgetCents) ?? []), g.name]);
  }
  const budgetOptions: BudgetOption[] = [...budgets.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([cents, names]) => ({ cents, label: names.join(", ") }));

  return (
    <div>
      <Link href="/minha-lista" className="text-sm text-muted hover:text-foreground">← Minha lista</Link>
      <h1 className="mt-2 font-display text-3xl font-semibold">Buscar presentes</h1>
      <p className="mt-1 text-muted">
        Pesquise em Mercado Livre, Amazon, Magalu, KaBuM! e outras lojas, e adicione à sua lista com um clique.
      </p>

      {isShoppingSearchEnabled() ? (
        <ProductSearch
          initialQuery={q}
          budgets={budgetOptions}
          existingTitles={(items ?? []).map((i) => i.title.toLowerCase())}
        />
      ) : (
        <div className="card mt-6">
          <p className="font-medium">A busca ainda não foi configurada.</p>
          <p className="mt-1 text-sm text-muted">
            Crie uma chave em serpapi.com e defina <code>SERPAPI_KEY</code> no <code>.env</code>. Enquanto isso, adicione
            presentes colando o link em <Link href="/minha-lista" className="text-primary hover:underline">Minha lista</Link>.
          </p>
        </div>
      )}
    </div>
  );
}

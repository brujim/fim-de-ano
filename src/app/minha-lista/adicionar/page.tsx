import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/page-skeleton";
import { requireUser } from "@/lib/auth";
import { cleanTitle, detectStore, STORE_LABEL } from "@/lib/product-scraper";
import { parseBRL } from "@/lib/utils";
import { AddItemForm } from "../add-item-form";

export const metadata: Metadata = { title: "Adicionar presente" };

/** Destino do botão "favorito mágico": recebe os dados do produto pela URL. */
export default function Page({ searchParams }: PageProps<"/minha-lista/adicionar">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <AddFromBookmarklet searchParams={searchParams} />
    </Suspense>
  );
}

function first(v: string | string[] | undefined) {
  return (Array.isArray(v) ? v[0] : v)?.trim() ?? "";
}

function httpUrl(v: string, protocols: string[]) {
  try {
    const u = new URL(v);
    return protocols.includes(u.protocol) ? u.toString() : "";
  } catch {
    return "";
  }
}

async function AddFromBookmarklet({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const qs = new URLSearchParams();
  for (const k of ["url", "title", "image", "price"]) {
    const v = first(sp[k]);
    if (v) qs.set(k, v);
  }
  await requireUser(`/minha-lista/adicionar?${qs}`);

  const url = httpUrl(first(sp.url), ["https:", "http:"]);
  const cents = parseBRL(first(sp.price));
  const store = url ? detectStore(url) : null;

  const initial = {
    url,
    title: cleanTitle(first(sp.title).slice(0, 200)) ?? "",
    imageUrl: httpUrl(first(sp.image), ["https:"]),
    price: cents != null ? (cents / 100).toFixed(2).replace(".", ",") : "",
  };

  return (
    <div className="mx-auto max-w-md space-y-4">
      <Link href="/minha-lista" className="text-sm text-muted hover:text-foreground">← Minha lista</Link>
      <p className="text-sm text-muted">
        Confira os dados{store ? ` trazidos do ${STORE_LABEL[store]}` : ""} e salve.
      </p>
      <AddItemForm initial={initial} redirectTo="/minha-lista" heading="Adicionar à minha lista" />
    </div>
  );
}

"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { addFromSearch, deleteItem, searchShopping } from "@/app/actions";
import type { SearchSort, ShoppingResult, StoreKey } from "@/lib/shopping-search";
import { formatBRL } from "@/lib/utils";

export type BudgetOption = { cents: number; label: string };

const STORES: { key: StoreKey; label: string }[] = [
  { key: "mercadolivre", label: "Mercado Livre" },
  { key: "amazon", label: "Amazon" },
  { key: "magalu", label: "Magalu" },
  { key: "kabum", label: "KaBuM!" },
  { key: "other", label: "Outras lojas" },
];

const SUGGESTIONS = ["Fone bluetooth", "Livro", "Caneca térmica", "Perfume", "Kit churrasco", "Jogo de tabuleiro"];

type Filters = {
  minPrice: string;
  maxPrice: string;
  sort: SearchSort;
  freeShipping: boolean;
  onSale: boolean;
};

const NO_FILTERS: Filters = { minPrice: "", maxPrice: "", sort: "relevance", freeShipping: false, onSale: false };

const toNumber = (v: string) => {
  const n = Number(v.replace(/\./g, "").replace(",", "."));
  return Number.isFinite(n) && n > 0 ? n : undefined;
};

export function ProductSearch({
  initialQuery,
  budgets,
  existingTitles,
}: {
  initialQuery: string;
  budgets: BudgetOption[];
  existingTitles: string[];
}) {
  const [query, setQuery] = useState(initialQuery);
  const [filters, setFilters] = useState<Filters>(NO_FILTERS);
  const [stores, setStores] = useState<Set<StoreKey>>(new Set());
  const [results, setResults] = useState<ShoppingResult[] | null>(null);
  const [lastQuery, setLastQuery] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [searching, startSearch] = useTransition();
  const inputRef = useRef<HTMLInputElement>(null);

  function run(q: string, f: Filters) {
    const term = q.trim();
    if (term.length < 2) {
      inputRef.current?.focus();
      return;
    }
    setError(null);
    startSearch(async () => {
      const res = await searchShopping({
        q: term,
        minPrice: toNumber(f.minPrice),
        maxPrice: toNumber(f.maxPrice),
        sort: f.sort,
        freeShipping: f.freeShipping || undefined,
        onSale: f.onSale || undefined,
      });
      if (res.error) {
        setError(res.error);
        return;
      }
      setResults(res.results ?? []);
      setLastQuery(term);
      const url = new URL(window.location.href);
      url.searchParams.set("q", term);
      window.history.replaceState(null, "", url);
    });
  }

  // Busca inicial quando a página abre com ?q=
  const ran = useRef(false);
  useEffect(() => {
    if (ran.current || !initialQuery) return;
    ran.current = true;
    run(initialQuery, NO_FILTERS);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** Muda um filtro que vai para o servidor e refaz a busca (se já houve uma). */
  function applyFilters(patch: Partial<Filters>) {
    const next = { ...filters, ...patch };
    setFilters(next);
    if (lastQuery) run(query || lastQuery, next);
  }

  const counts = useMemo(() => {
    const c = new Map<StoreKey, number>();
    for (const r of results ?? []) c.set(r.storeKey, (c.get(r.storeKey) ?? 0) + 1);
    return c;
  }, [results]);

  const visible = useMemo(
    () => (results ?? []).filter((r) => stores.size === 0 || stores.has(r.storeKey)),
    [results, stores],
  );

  const activeFilterCount =
    Number(Boolean(filters.minPrice || filters.maxPrice)) +
    Number(filters.sort !== "relevance") +
    Number(filters.freeShipping) +
    Number(filters.onSale);

  const toggleStore = (k: StoreKey) =>
    setStores((s) => {
      const n = new Set(s);
      if (n.has(k)) n.delete(k);
      else n.add(k);
      return n;
    });

  return (
    <div className="mt-6 space-y-5">
      {/* Barra de busca */}
      <form
        role="search"
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          run(query, filters);
        }}
      >
        <input
          ref={inputRef}
          type="search"
          className="input text-base"
          placeholder="O que você quer ganhar? Ex.: fone bluetooth JBL"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          maxLength={120}
          aria-label="Buscar produto"
          autoFocus={!initialQuery}
        />
        <button className="btn-primary shrink-0 px-5" disabled={searching}>
          {searching ? "Buscando…" : "Buscar"}
        </button>
      </form>

      {/* Filtros */}
      <div className="card space-y-4 p-4">
        <div className="flex flex-wrap items-end gap-3">
          <div>
            <span className="label">Faixa de preço (R$)</span>
            <div className="flex items-center gap-2">
              <input
                className="input w-24"
                inputMode="decimal"
                placeholder="Mín."
                aria-label="Preço mínimo"
                value={filters.minPrice}
                onChange={(e) => setFilters((f) => ({ ...f, minPrice: e.target.value }))}
                onBlur={() => lastQuery && run(query || lastQuery, filters)}
                onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), run(query || lastQuery, filters))}
              />
              <span className="text-muted">–</span>
              <input
                className="input w-24"
                inputMode="decimal"
                placeholder="Máx."
                aria-label="Preço máximo"
                value={filters.maxPrice}
                onChange={(e) => setFilters((f) => ({ ...f, maxPrice: e.target.value }))}
                onBlur={() => lastQuery && run(query || lastQuery, filters)}
                onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), run(query || lastQuery, filters))}
              />
            </div>
          </div>
          <div>
            <label className="label" htmlFor="sort">Ordenar por</label>
            <select
              id="sort"
              className="input w-auto"
              value={filters.sort}
              onChange={(e) => applyFilters({ sort: e.target.value as SearchSort })}
            >
              <option value="relevance">Mais relevantes</option>
              <option value="price_asc">Menor preço</option>
              <option value="price_desc">Maior preço</option>
            </select>
          </div>
          <Toggle checked={filters.freeShipping} onChange={(v) => applyFilters({ freeShipping: v })}>
            Frete grátis
          </Toggle>
          <Toggle checked={filters.onSale} onChange={(v) => applyFilters({ onSale: v })}>
            Em promoção
          </Toggle>
          {activeFilterCount > 0 && (
            <button type="button" className="btn-ghost px-3 py-2 text-sm" onClick={() => applyFilters(NO_FILTERS)}>
              Limpar filtros
            </button>
          )}
        </div>

        {budgets.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-muted">Orçamento do grupo:</span>
            {budgets.map((b) => {
              const reais = String(b.cents / 100);
              const active = filters.maxPrice === reais && !filters.minPrice;
              return (
                <Chip
                  key={b.cents}
                  active={active}
                  title={b.label}
                  onClick={() => applyFilters(active ? { maxPrice: "" } : { minPrice: "", maxPrice: reais })}
                >
                  Até {formatBRL(b.cents)}
                </Chip>
              );
            })}
          </div>
        )}

        {results && results.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 border-t border-border pt-4">
            <span className="text-xs font-semibold text-muted">Lojas:</span>
            <Chip active={stores.size === 0} onClick={() => setStores(new Set())}>
              Todas ({results.length})
            </Chip>
            {STORES.map(({ key, label }) => {
              const n = counts.get(key) ?? 0;
              return (
                <Chip key={key} active={stores.has(key)} disabled={n === 0 && !stores.has(key)} onClick={() => toggleStore(key)}>
                  {label} ({n})
                </Chip>
              );
            })}
          </div>
        )}
      </div>

      {error && <p role="alert" className="text-sm text-primary">{error}</p>}

      {/* Resultados */}
      {results === null && !searching && (
        <div className="card text-center">
          <p className="text-4xl" aria-hidden>🔎</p>
          <p className="mt-2 font-medium">Busque um presente para começar</p>
          <div className="mt-3 flex flex-wrap justify-center gap-2">
            {SUGGESTIONS.map((s) => (
              <Chip
                key={s}
                onClick={() => {
                  setQuery(s);
                  run(s, filters);
                }}
              >
                {s}
              </Chip>
            ))}
          </div>
        </div>
      )}

      {searching && results === null && <ResultsSkeleton />}

      {results && (
        <div aria-busy={searching} className={searching ? "opacity-60 transition-opacity" : "transition-opacity"}>
          <p className="mb-3 text-sm text-muted" aria-live="polite">
            {visible.length === 0
              ? `Nenhum resultado para “${lastQuery}” com esses filtros.`
              : `${visible.length} resultado${visible.length > 1 ? "s" : ""} para “${lastQuery}”`}
          </p>
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {visible.map((r) => (
              <ResultCard key={r.id} result={r} alreadyListed={existingTitles.includes(r.title.toLowerCase())} />
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function ResultCard({ result: r, alreadyListed }: { result: ShoppingResult; alreadyListed: boolean }) {
  const [itemId, setItemId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const added = Boolean(itemId);
  const discount = r.oldPriceCents && r.priceCents ? Math.round((1 - r.priceCents / r.oldPriceCents) * 100) : 0;

  function add() {
    setError(null);
    start(async () => {
      const res = await addFromSearch({
        title: r.title,
        source: r.source,
        priceCents: r.priceCents,
        imageUrl: r.imageUrl,
        token: r.token,
        googleLink: r.googleLink,
      });
      if (res.error) setError(res.error);
      else if (res.itemId) setItemId(res.itemId);
    });
  }

  function undo() {
    if (!itemId) return;
    start(async () => {
      const res = await deleteItem(itemId);
      if (res?.error) setError(res.error);
      else setItemId(null);
    });
  }

  return (
    <li className={`card flex flex-col p-3 ${added ? "ring-2 ring-accent" : ""}`}>
      <div className="relative flex aspect-square items-center justify-center overflow-hidden rounded-xl bg-white p-2">
        {r.imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={r.imageUrl} alt="" className="max-h-full max-w-full object-contain" loading="lazy" referrerPolicy="no-referrer" />
        ) : (
          <span className="text-4xl" aria-hidden>🎁</span>
        )}
        {discount >= 5 && (
          <span className="absolute left-2 top-2 rounded-full bg-primary px-2 py-0.5 text-[11px] font-bold text-primary-fg">
            -{discount}%
          </span>
        )}
      </div>
      <span
        className={`mt-2 w-fit max-w-full truncate rounded-full px-2 py-0.5 text-[11px] font-semibold ${
          r.storeKey === "other" ? "bg-surface-2 text-muted" : "bg-accent-soft text-accent"
        }`}
      >
        {r.source}
      </span>
      <h3 className="mt-1 line-clamp-2 text-sm font-medium leading-snug" title={r.title}>{r.title}</h3>
      <div className="mt-1">
        {r.priceCents != null ? (
          <span className="font-semibold">{formatBRL(r.priceCents)}</span>
        ) : (
          <span className="text-sm text-muted">Preço indisponível</span>
        )}
        {r.oldPriceCents && <span className="ml-1.5 text-xs text-muted line-through">{formatBRL(r.oldPriceCents)}</span>}
      </div>
      {(r.rating || r.delivery) && (
        <p className="mt-0.5 truncate text-xs text-muted">
          {r.rating ? `★ ${r.rating.toFixed(1).replace(".", ",")}${r.reviews ? ` (${r.reviews.toLocaleString("pt-BR")})` : ""}` : ""}
          {r.rating && r.delivery ? " · " : ""}
          {r.delivery ?? ""}
        </p>
      )}
      <div className="mt-auto space-y-1.5 pt-3">
        {added ? (
          <div className="flex items-center gap-2">
            <span className="flex-1 text-sm font-semibold text-accent">✓ Na sua lista</span>
            <button type="button" onClick={undo} disabled={pending} className="btn-ghost px-2 py-1 text-xs">
              Desfazer
            </button>
          </div>
        ) : (
          <button type="button" onClick={add} disabled={pending} className="btn-primary w-full px-3 py-2 text-sm">
            {pending ? "Adicionando…" : alreadyListed ? "Adicionar de novo" : "Adicionar à lista"}
          </button>
        )}
        {alreadyListed && !added && <p className="text-center text-[11px] text-muted">Já está na sua lista</p>}
        {r.googleLink && (
          <a
            href={r.googleLink}
            target="_blank"
            rel="noopener noreferrer nofollow"
            className="block text-center text-xs font-semibold text-muted hover:text-foreground"
          >
            Ver detalhes ↗
          </a>
        )}
        {error && <p role="alert" className="text-xs text-primary">{error}</p>}
      </div>
    </li>
  );
}

function Chip({
  active,
  disabled,
  onClick,
  title,
  children,
}: {
  active?: boolean;
  disabled?: boolean;
  onClick: () => void;
  title?: string;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={title}
      aria-pressed={active}
      className={`rounded-full border px-3 py-1 text-sm transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
        active
          ? "border-primary bg-primary text-primary-fg"
          : "border-border bg-surface hover:border-foreground/30"
      }`}
    >
      {children}
    </button>
  );
}

function Toggle({ checked, onChange, children }: { checked: boolean; onChange: (v: boolean) => void; children: React.ReactNode }) {
  return (
    <label className="flex cursor-pointer select-none items-center gap-2 py-2 text-sm">
      <input type="checkbox" className="size-4 accent-[var(--primary)]" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      {children}
    </label>
  );
}

function ResultsSkeleton() {
  return (
    <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4" aria-hidden>
      {Array.from({ length: 8 }, (_, i) => (
        <li key={i} className="card animate-pulse p-3">
          <div className="aspect-square rounded-xl bg-surface-2" />
          <div className="mt-3 h-3 w-1/3 rounded bg-surface-2" />
          <div className="mt-2 h-3 rounded bg-surface-2" />
          <div className="mt-1 h-3 w-2/3 rounded bg-surface-2" />
          <div className="mt-4 h-9 rounded-full bg-surface-2" />
        </li>
      ))}
    </ul>
  );
}

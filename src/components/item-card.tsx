import { STORE_LABEL, type Store } from "@/lib/product-scraper";
import type { WishlistItem } from "@/db/schema";
import { formatBRL } from "@/lib/utils";

export function ItemCard({
  item,
  footer,
  dimmed,
}: {
  item: WishlistItem;
  footer?: React.ReactNode;
  dimmed?: boolean;
}) {
  return (
    <article className={`card flex gap-4 p-4 ${dimmed ? "opacity-70" : ""}`}>
      <div className="flex size-20 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-white sm:size-24">
        {item.imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={item.imageUrl} alt="" className="size-full object-contain" referrerPolicy="no-referrer" loading="lazy" />
        ) : (
          <span className="text-3xl" aria-hidden>🎁</span>
        )}
      </div>
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex flex-wrap items-center gap-2">
          {item.store && (
            <span className="rounded-full bg-surface-2 px-2 py-0.5 text-[11px] font-semibold text-muted">
              {STORE_LABEL[item.store as Store] ?? item.store}
            </span>
          )}
          {item.priceCents != null && <span className="text-sm font-semibold text-accent">{formatBRL(item.priceCents)}</span>}
        </div>
        <h3 className="mt-1 line-clamp-2 font-medium leading-snug">{item.title}</h3>
        {item.notes && <p className="mt-1 line-clamp-2 text-sm text-muted">{item.notes}</p>}
        <div className="mt-auto flex flex-wrap items-center gap-2 pt-2">
          {item.url && (
            <a href={item.url} target="_blank" rel="noopener noreferrer nofollow" className="text-sm font-semibold text-primary hover:underline">
              Ver na loja ↗
            </a>
          )}
          {footer}
        </div>
      </div>
    </article>
  );
}

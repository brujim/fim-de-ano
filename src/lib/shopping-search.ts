import "server-only";
import { detectStore, type Store } from "./product-scraper";

/**
 * Busca de produtos via SerpApi (Google Shopping Brasil).
 * Docs: https://serpapi.com/google-shopping-api e https://serpapi.com/google-immersive-product-api
 *
 * Cada chamada que não vem do cache consome 1 busca da cota SerpApi
 * (plano grátis: 250/mês), por isso há cache em memória e limite por usuário.
 */

const ENDPOINT = "https://serpapi.com/search.json";

export const isShoppingSearchEnabled = () => Boolean(process.env.SERPAPI_KEY);

export type SearchSort = "relevance" | "price_asc" | "price_desc";

export type SearchParams = {
  q: string;
  minPrice?: number; // reais
  maxPrice?: number; // reais
  sort?: SearchSort;
  freeShipping?: boolean;
  onSale?: boolean;
};

export type StoreKey = Store | "other";

export type ShoppingResult = {
  id: string;
  title: string;
  source: string;
  storeKey: StoreKey;
  priceCents: number | null;
  oldPriceCents: number | null;
  imageUrl: string | null;
  rating: number | null;
  reviews: number | null;
  delivery: string | null;
  /** Token para descobrir o link direto da loja (google_immersive_product). */
  token: string | null;
  /** Página do produto no Google Shopping (fallback). */
  googleLink: string | null;
};

/* ------------------------------------------------------------------ */
/* Cache em memória e limite de uso                                    */
/* ------------------------------------------------------------------ */

class TtlCache<V> {
  private map = new Map<string, { v: V; exp: number }>();
  constructor(private ttlMs: number, private max = 300) {}
  get(k: string) {
    const e = this.map.get(k);
    if (!e) return undefined;
    if (e.exp < Date.now()) {
      this.map.delete(k);
      return undefined;
    }
    return e.v;
  }
  set(k: string, v: V) {
    if (this.map.size >= this.max) this.map.delete(this.map.keys().next().value!);
    this.map.set(k, { v, exp: Date.now() + this.ttlMs });
  }
}

const searchCache = new TtlCache<ShoppingResult[]>(6 * 60 * 60 * 1000);
const linkCache = new TtlCache<string | null>(24 * 60 * 60 * 1000, 1000);

const HOUR = 60 * 60 * 1000;
const MAX_CALLS_PER_HOUR = 40;
const usage = new Map<string, number[]>();

/** true se o usuário ainda pode gastar uma chamada à SerpApi nesta hora. */
function takeQuota(userId: string) {
  const now = Date.now();
  const calls = (usage.get(userId) ?? []).filter((t) => now - t < HOUR);
  if (calls.length >= MAX_CALLS_PER_HOUR) {
    usage.set(userId, calls);
    return false;
  }
  calls.push(now);
  usage.set(userId, calls);
  return true;
}

export class SearchError extends Error {}

/* ------------------------------------------------------------------ */
/* Lojas                                                               */
/* ------------------------------------------------------------------ */

/** Converte o nome do vendedor exibido pelo Google em uma das nossas lojas. */
export function storeFromSource(source: string): StoreKey {
  const s = source
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "");
  if (/mercado ?(livre|libre)/.test(s)) return "mercadolivre";
  if (/^amazon/.test(s)) return "amazon";
  if (/magazine ?luiza|magalu/.test(s)) return "magalu";
  if (/kabum/.test(s)) return "kabum";
  return "other";
}

/* ------------------------------------------------------------------ */
/* Chamadas                                                            */
/* ------------------------------------------------------------------ */

async function callSerpApi(params: Record<string, string>) {
  const key = process.env.SERPAPI_KEY;
  if (!key) throw new SearchError("A busca de produtos não está configurada (SERPAPI_KEY).");
  const url = new URL(ENDPOINT);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  url.searchParams.set("api_key", key);

  let res: Response;
  try {
    res = await fetch(url, { signal: AbortSignal.timeout(20_000), cache: "no-store" });
  } catch {
    throw new SearchError("A busca demorou demais. Tente de novo.");
  }
  const data = (await res.json().catch(() => null)) as Record<string, unknown> | null;
  if (!res.ok || !data || typeof data.error === "string") {
    const msg = typeof data?.error === "string" ? data.error : `HTTP ${res.status}`;
    // "Google hasn't returned any results for this query." não é erro para o usuário
    if (/hasn't returned any results/i.test(msg)) return { shopping_results: [] };
    console.error("[serpapi]", msg);
    if (res.status === 429 || /run out of searches|limit/i.test(msg)) {
      throw new SearchError("O limite mensal de buscas foi atingido. Adicione pelo link do produto.");
    }
    throw new SearchError("Não consegui buscar agora. Tente de novo em instantes.");
  }
  return data;
}

const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : null);
const str = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : null);
/** URL https normalizada (o Google às vezes devolve links com espaços), ou null. */
const https = (v: unknown) => {
  const s = str(v);
  if (!s) return null;
  try {
    const u = new URL(s);
    return u.protocol === "https:" ? u.toString() : null;
  } catch {
    return null;
  }
};

export function normalizeResults(data: Record<string, unknown>): ShoppingResult[] {
  const raw = Array.isArray(data.shopping_results) ? data.shopping_results : [];
  const out: ShoppingResult[] = [];
  const seen = new Set<string>();
  for (const r of raw as Record<string, unknown>[]) {
    const title = str(r.title);
    if (!title) continue;
    const source = str(r.source) ?? "Loja";
    const id = String(r.product_id ?? r.immersive_product_page_token ?? `${title}|${source}`);
    if (seen.has(id)) continue;
    seen.add(id);
    const price = num(r.extracted_price);
    const oldPrice = num(r.extracted_old_price);
    out.push({
      id,
      title,
      source,
      storeKey: storeFromSource(source),
      priceCents: price != null ? Math.round(price * 100) : null,
      oldPriceCents: oldPrice != null && price != null && oldPrice > price ? Math.round(oldPrice * 100) : null,
      imageUrl: https(r.serpapi_thumbnail) ?? https(r.thumbnail),
      rating: num(r.rating),
      reviews: num(r.reviews),
      delivery: str(r.delivery),
      token: str(r.immersive_product_page_token),
      googleLink: https(r.product_link),
    });
  }
  return out;
}

export async function searchProducts(userId: string, p: SearchParams): Promise<ShoppingResult[]> {
  const params: Record<string, string> = {
    engine: "google_shopping",
    q: p.q,
    gl: "br",
    hl: "pt-br",
    google_domain: "google.com.br",
    location: "Brazil",
  };
  if (p.minPrice) params.min_price = String(Math.floor(p.minPrice));
  if (p.maxPrice) params.max_price = String(Math.ceil(p.maxPrice));
  if (p.sort === "price_asc") params.sort_by = "1";
  if (p.sort === "price_desc") params.sort_by = "2";
  if (p.freeShipping) params.free_shipping = "true";
  if (p.onSale) params.on_sale = "true";

  const cacheKey = JSON.stringify(params);
  const cached = searchCache.get(cacheKey);
  if (cached) return cached;

  if (!takeQuota(userId)) {
    throw new SearchError("Muitas buscas em pouco tempo. Espere alguns minutos e tente de novo.");
  }
  const results = normalizeResults(await callSerpApi(params));
  searchCache.set(cacheKey, results);
  return results;
}

type ImmersiveStore = { name?: string; link?: string };

/**
 * Descobre o link direto do produto na loja `source`.
 * Prefere o mesmo vendedor do resultado; depois qualquer uma das nossas 4 lojas; depois a primeira.
 */
export async function resolveStoreLink(userId: string, token: string, source: string): Promise<string | null> {
  const cacheKey = `${token}|${source}`;
  const cached = linkCache.get(cacheKey);
  if (cached !== undefined) return cached;
  if (!takeQuota(userId)) return null;

  let stores: ImmersiveStore[] = [];
  try {
    const data = await callSerpApi({ engine: "google_immersive_product", page_token: token });
    const pr = (data.product_results ?? {}) as { stores?: ImmersiveStore[] };
    stores = Array.isArray(pr.stores) ? pr.stores : [];
  } catch {
    return null;
  }
  const valid = stores.filter((s) => https(s.link));
  const want = source.toLowerCase();
  const pick =
    valid.find((s) => s.name?.toLowerCase() === want) ??
    valid.find((s) => s.name && storeFromSource(s.name) === storeFromSource(source) && storeFromSource(source) !== "other") ??
    valid.find((s) => detectStore(s.link!)) ??
    valid[0];
  const link = pick?.link ?? null;
  linkCache.set(cacheKey, link);
  return link;
}

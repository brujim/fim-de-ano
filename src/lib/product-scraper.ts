import "server-only";
import * as cheerio from "cheerio";
import { parseBRL } from "./utils";

export type Store = "mercadolivre" | "amazon" | "magalu" | "kabum";

export type ProductInfo = {
  title: string | null;
  imageUrl: string | null;
  priceCents: number | null;
  store: Store;
  url: string;
};

const STORE_HOSTS: Record<Store, string[]> = {
  mercadolivre: ["mercadolivre.com.br", "mercadolibre.com", "meli.la"],
  amazon: ["amazon.com.br", "amazon.com", "amzn.to", "amzn.com", "a.co"],
  magalu: ["magazineluiza.com.br", "magalu.com", "magalu.com.br"],
  kabum: ["kabum.com.br"],
};

export const STORE_LABEL: Record<Store, string> = {
  mercadolivre: "Mercado Livre",
  amazon: "Amazon",
  magalu: "Magalu",
  kabum: "KaBuM!",
};

export function detectStore(rawUrl: string): Store | null {
  let host: string;
  try {
    const u = new URL(rawUrl);
    if (u.protocol !== "https:" && u.protocol !== "http:") return null;
    host = u.hostname.toLowerCase();
  } catch {
    return null;
  }
  for (const [store, hosts] of Object.entries(STORE_HOSTS) as [Store, string[]][]) {
    if (hosts.some((h) => host === h || host.endsWith(`.${h}`))) return store;
  }
  return null;
}

const UA =
  "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36";
const MAX_BYTES = 3 * 1024 * 1024;
const MAX_REDIRECTS = 5;

/**
 * Busca a página seguindo redirects manualmente, garantindo que cada salto
 * continue num domínio de loja permitido (evita SSRF).
 */
async function safeFetch(rawUrl: string): Promise<{ html: string; finalUrl: string }> {
  let current = rawUrl;
  for (let i = 0; i <= MAX_REDIRECTS; i++) {
    if (!detectStore(current)) throw new Error("Domínio não suportado");
    const res = await fetch(current, {
      redirect: "manual",
      signal: AbortSignal.timeout(8000),
      headers: {
        "user-agent": UA,
        accept: "text/html,application/xhtml+xml",
        "accept-language": "pt-BR,pt;q=0.9",
      },
    });
    if (res.status >= 300 && res.status < 400) {
      const loc = res.headers.get("location");
      if (!loc) throw new Error("Redirect sem destino");
      current = new URL(loc, current).toString();
      continue;
    }
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const reader = res.body?.getReader();
    if (!reader) throw new Error("Sem corpo");
    const chunks: Uint8Array[] = [];
    let size = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_BYTES) {
        await reader.cancel();
        break;
      }
      chunks.push(value);
    }
    return { html: Buffer.concat(chunks).toString("utf8"), finalUrl: current };
  }
  throw new Error("Redirects demais");
}

/** Tenta a API pública do Mercado Livre (token opcional via ML_ACCESS_TOKEN). */
async function fromMercadoLivreApi(url: string): Promise<Partial<ProductInfo> | null> {
  const m = url.match(/MLB-?(\d{6,})/i);
  if (!m) return null;
  const id = `MLB${m[1]}`;
  const headers: Record<string, string> = {};
  if (process.env.ML_ACCESS_TOKEN) {
    headers.authorization = `Bearer ${process.env.ML_ACCESS_TOKEN}`;
  }
  try {
    const res = await fetch(`https://api.mercadolibre.com/items/${id}`, {
      headers,
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      title?: string;
      price?: number;
      pictures?: { secure_url?: string }[];
      thumbnail?: string;
    };
    return {
      title: data.title ?? null,
      priceCents: typeof data.price === "number" ? Math.round(data.price * 100) : null,
      imageUrl: data.pictures?.[0]?.secure_url ?? data.thumbnail ?? null,
    };
  } catch {
    return null;
  }
}

type JsonLd = Record<string, unknown>;

function findProductLd($: cheerio.CheerioAPI): JsonLd | null {
  const nodes: JsonLd[] = [];
  $('script[type="application/ld+json"]').each((_, el) => {
    try {
      const parsed = JSON.parse($(el).text());
      const stack = Array.isArray(parsed) ? [...parsed] : [parsed];
      while (stack.length) {
        const n = stack.pop();
        if (!n || typeof n !== "object") continue;
        nodes.push(n as JsonLd);
        if (Array.isArray((n as JsonLd)["@graph"])) stack.push(...((n as JsonLd)["@graph"] as unknown[]));
      }
    } catch {
      /* JSON-LD inválido: ignora */
    }
  });
  return (
    nodes.find((n) => {
      const t = n["@type"];
      return t === "Product" || (Array.isArray(t) && t.includes("Product"));
    }) ?? null
  );
}

function ldPrice(ld: JsonLd | null): number | null {
  if (!ld) return null;
  const offers = ld.offers as JsonLd | JsonLd[] | undefined;
  const list = Array.isArray(offers) ? offers : offers ? [offers] : [];
  for (const o of list) {
    const p = o.price ?? o.lowPrice;
    if (p != null) {
      const n = Number(p);
      if (Number.isFinite(n)) return Math.round(n * 100);
    }
  }
  return null;
}

function ldImage(ld: JsonLd | null): string | null {
  if (!ld) return null;
  const img = ld.image as unknown;
  if (typeof img === "string") return img;
  if (Array.isArray(img) && img.length) {
    const first = img[0];
    if (typeof first === "string") return first;
    if (first && typeof first === "object" && "url" in first) return String(first.url);
  }
  if (img && typeof img === "object" && "url" in img) return String((img as JsonLd).url);
  return null;
}

function meta($: cheerio.CheerioAPI, ...keys: string[]): string | null {
  for (const k of keys) {
    const v =
      $(`meta[property="${k}"]`).attr("content") ??
      $(`meta[name="${k}"]`).attr("content") ??
      $(`meta[itemprop="${k}"]`).attr("content");
    if (v?.trim()) return v.trim();
  }
  return null;
}

export function cleanTitle(t: string | null): string | null {
  if (!t) return null;
  return (
    t
      .replace(/\s*[|\-–]\s*(Mercado Livre|MercadoLivre|Mercado Libre|Amazon\.com\.br.*|Magazine Luiza|Magalu|KaBuM!?)\s*$/i, "")
      .replace(/^Amazon\.com\.br\s*:\s*/i, "")
      .trim() || null
  );
}

/** Lojas que põem o nome do produto na URL: usamos isso quando a página bloqueia robôs. */
export function titleFromUrl(rawUrl: string): string | null {
  let path: string;
  try {
    path = decodeURIComponent(new URL(rawUrl).pathname);
  } catch {
    return null;
  }
  const segs = path.split("/").filter(Boolean);
  let slug: string | undefined;
  const pIdx = segs.indexOf("p");
  const dpIdx = segs.indexOf("dp");
  if (segs[0] === "produto" && segs[2]) slug = segs[2]; // kabum
  else if (pIdx > 0) slug = segs[pIdx - 1]; // magalu / ML catálogo
  else if (dpIdx > 0) slug = segs[dpIdx - 1]; // amazon
  else slug = segs.find((x) => /^MLB-?\d+-/i.test(x)); // ML anúncio
  if (!slug) return null;
  const words = slug
    .replace(/^MLB-?\d+-/i, "")
    .replace(/-_J[MP].*$/i, "")
    .split("-")
    .filter(Boolean);
  if (words.length < 2) return null;
  const text = words.join(" ");
  return text.charAt(0).toUpperCase() + text.slice(1);
}

const BLOCKED_TITLES = /^(mercado (libre|livre)|magazine luiza|magalu|amazon\.com\.br|kabum!?|access denied|robot check)$/i;

export async function fetchProductInfo(rawUrl: string): Promise<ProductInfo> {
  try {
    const info = await scrapeProductInfo(rawUrl);
    const blocked =
      /account-verification|captcha|validatecaptcha/i.test(info.url) ||
      !info.title ||
      BLOCKED_TITLES.test(info.title);
    if (!blocked) return info;
    return { ...info, url: rawUrl, title: titleFromUrl(rawUrl), imageUrl: null, priceCents: null };
  } catch (e) {
    const store = detectStore(rawUrl);
    const title = titleFromUrl(rawUrl);
    if (store && title) return { store, url: rawUrl, title, imageUrl: null, priceCents: null };
    throw e;
  }
}

async function scrapeProductInfo(rawUrl: string): Promise<ProductInfo> {
  const store = detectStore(rawUrl);
  if (!store) {
    throw new Error("Use um link do Mercado Livre, Amazon, Magalu ou KaBuM!");
  }

  const result: ProductInfo = {
    title: null,
    imageUrl: null,
    priceCents: null,
    store,
    url: rawUrl,
  };

  if (store === "mercadolivre") {
    const api = await fromMercadoLivreApi(rawUrl);
    if (api?.title) return { ...result, ...api } as ProductInfo;
  }

  const { html, finalUrl } = await safeFetch(rawUrl);
  result.url = finalUrl;
  const $ = cheerio.load(html);
  const ld = findProductLd($);

  result.title = cleanTitle(
    (typeof ld?.name === "string" ? ld.name : "") ||
      $("#productTitle").text().trim() ||
      meta($, "og:title", "twitter:title") ||
      $("title").text().trim(),
  );

  result.imageUrl =
    ldImage(ld) ??
    $("#landingImage").attr("data-old-hires") ??
    $("#landingImage").attr("src") ??
    meta($, "og:image", "twitter:image") ??
    null;

  result.priceCents =
    ldPrice(ld) ??
    parseBRL(meta($, "product:price:amount", "og:price:amount", "price")) ??
    parseBRL($(".a-price .a-offscreen").first().text()) ??
    null;

  // Mercado Livre: se a URL final tiver ID e a API não respondeu antes
  if (store === "mercadolivre" && !result.priceCents) {
    const api = await fromMercadoLivreApi(finalUrl);
    if (api) {
      result.priceCents ??= api.priceCents ?? null;
      result.imageUrl ??= api.imageUrl ?? null;
    }
  }

  if (result.imageUrl && !/^https?:\/\//.test(result.imageUrl)) {
    try {
      result.imageUrl = new URL(result.imageUrl, finalUrl).toString();
    } catch {
      result.imageUrl = null;
    }
  }

  return result;
}

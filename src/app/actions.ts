"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/db";
import {
  assignment,
  group,
  membership,
  purchase,
  wishlistItem,
} from "@/db/schema";
import { getSession, requireUser } from "@/lib/auth";
import { getGroupByInvite, getItem, sharesGroup } from "@/lib/data";
import { drawPairs } from "@/lib/draw";
import { detectStore, fetchProductInfo, type ProductInfo } from "@/lib/product-scraper";
import {
  resolveStoreLink,
  SearchError,
  searchProducts,
  type ShoppingResult,
} from "@/lib/shopping-search";
import { MAX_IMAGE_DATA_URL } from "@/lib/image-file";
import { newId, newInviteCode, parseBRL } from "@/lib/utils";

export type FormState = { error?: string; ok?: boolean } | undefined;

async function currentUserId() {
  const session = await getSession();
  if (!session) throw new Error("Não autenticado");
  return session.user.id;
}

/* ------------------------------------------------------------------ */
/* Grupos                                                              */
/* ------------------------------------------------------------------ */

const groupSchema = z.object({
  name: z.string().trim().min(2, "Dê um nome ao grupo").max(80),
  description: z.string().trim().max(500).optional(),
  budget: z.string().optional(),
  eventDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional()
    .or(z.literal("")),
});

export async function createGroup(_: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();
  const parsed = groupSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Dados inválidos" };

  const id = newId();
  await db.batch([
    db.insert(group).values({
      id,
      name: parsed.data.name,
      description: parsed.data.description || null,
      budgetCents: parseBRL(parsed.data.budget),
      eventDate: parsed.data.eventDate || null,
      inviteCode: newInviteCode(),
      ownerId: user.id,
    }),
    db.insert(membership).values({ id: newId(), groupId: id, userId: user.id }),
  ]);
  redirect(`/grupos/${id}`);
}

export async function joinGroup(code: string): Promise<FormState> {
  const user = await requireUser(`/convite/${code}`);
  const found = await getGroupByInvite(code);
  if (!found) return { error: "Convite inválido" };
  if (found.members.some((m) => m.id === user.id)) redirect(`/grupos/${found.group.id}`);
  if (found.group.drawnAt) return { error: "O sorteio deste grupo já foi realizado" };

  await db
    .insert(membership)
    .values({ id: newId(), groupId: found.group.id, userId: user.id })
    .onConflictDoNothing();
  redirect(`/grupos/${found.group.id}`);
}

async function requireOwner(groupId: string) {
  const userId = await currentUserId();
  const g = await db.select().from(group).where(eq(group.id, groupId)).get();
  if (!g || g.ownerId !== userId) return null;
  return { userId, group: g };
}

const NOT_OWNER = { error: "Apenas o organizador pode fazer isso" } as const;

export async function runDraw(groupId: string): Promise<FormState> {
  if (!(await requireOwner(groupId))) return NOT_OWNER;
  const members = await db
    .select({ userId: membership.userId })
    .from(membership)
    .where(eq(membership.groupId, groupId));

  let pairs;
  try {
    pairs = drawPairs(members.map((m) => m.userId));
  } catch (e) {
    return { error: (e as Error).message };
  }

  await db.batch([
    db.delete(assignment).where(eq(assignment.groupId, groupId)),
    db.insert(assignment).values(pairs.map((p) => ({ id: newId(), groupId, ...p }))),
    db.update(group).set({ drawnAt: new Date() }).where(eq(group.id, groupId)),
  ]);
  revalidatePath(`/grupos/${groupId}`);
  return { ok: true };
}

export async function resetDraw(groupId: string): Promise<FormState> {
  if (!(await requireOwner(groupId))) return NOT_OWNER;
  await db.batch([
    db.delete(assignment).where(eq(assignment.groupId, groupId)),
    db.update(group).set({ drawnAt: null }).where(eq(group.id, groupId)),
  ]);
  revalidatePath(`/grupos/${groupId}`);
  return { ok: true };
}

export async function removeMember(groupId: string, memberId: string): Promise<FormState> {
  const owner = await requireOwner(groupId);
  if (!owner) return NOT_OWNER;
  const g = owner.group;
  if (memberId === g.ownerId) return { error: "O organizador não pode ser removido" };
  if (g.drawnAt) return { error: "Desfaça o sorteio antes de remover participantes" };
  await db
    .delete(membership)
    .where(and(eq(membership.groupId, groupId), eq(membership.userId, memberId)));
  revalidatePath(`/grupos/${groupId}`);
  return { ok: true };
}

export async function leaveGroup(groupId: string): Promise<FormState> {
  const userId = await currentUserId();
  const g = await db.select().from(group).where(eq(group.id, groupId)).get();
  if (!g) return { error: "Grupo não encontrado" };
  if (g.ownerId === userId) return { error: "O organizador não pode sair; exclua o grupo" };
  if (g.drawnAt) return { error: "O sorteio já foi feito; peça ao organizador para desfazê-lo" };
  await db
    .delete(membership)
    .where(and(eq(membership.groupId, groupId), eq(membership.userId, userId)));
  redirect("/painel");
}

export async function deleteGroup(groupId: string): Promise<FormState> {
  if (!(await requireOwner(groupId))) return NOT_OWNER;
  await db.delete(group).where(eq(group.id, groupId));
  redirect("/painel");
}

export async function regenerateInvite(groupId: string): Promise<FormState> {
  if (!(await requireOwner(groupId))) return NOT_OWNER;
  await db.update(group).set({ inviteCode: newInviteCode() }).where(eq(group.id, groupId));
  revalidatePath(`/grupos/${groupId}`);
  return { ok: true };
}

/* ------------------------------------------------------------------ */
/* Lista de desejos                                                    */
/* ------------------------------------------------------------------ */

export async function lookupProduct(
  url: string,
): Promise<{ data?: ProductInfo; error?: string }> {
  await currentUserId();
  if (!detectStore(url)) {
    return { error: "Use um link do Mercado Livre, Amazon, Magalu ou KaBuM!" };
  }
  try {
    return { data: await fetchProductInfo(url) };
  } catch {
    return {
      error: "Não consegui ler esse produto automaticamente. Preencha os dados manualmente.",
    };
  }
}

/** Imagem enviada pelo usuário, já reduzida no navegador (ver lib/image-file). */
const IMAGE_DATA_URL = /^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/;

function isHttpsUrl(v: string) {
  if (v.length > 2000) return false;
  try {
    return new URL(v).protocol === "https:";
  } catch {
    return false;
  }
}

const itemSchema = z.object({
  title: z.string().trim().min(2, "Informe o nome do presente").max(200),
  url: z.string().trim().url("Link inválido").max(2000).optional().or(z.literal("")),
  imageUrl: z
    .string()
    .trim()
    .max(MAX_IMAGE_DATA_URL, "Imagem grande demais")
    .refine((v) => v === "" || IMAGE_DATA_URL.test(v) || /^https?:\/\//.test(v), {
      message: "Link da imagem inválido",
    })
    .optional(),
  price: z.string().optional(),
  notes: z.string().trim().max(500).optional(),
});

export async function addItem(_: FormState, formData: FormData): Promise<FormState> {
  const userId = await currentUserId();
  const parsed = itemSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Dados inválidos" };
  const { title, url, imageUrl, price, notes } = parsed.data;

  await db.insert(wishlistItem).values({
    id: newId(),
    userId,
    title,
    url: url || null,
    // Links http:// são descartados (conteúdo misto); data URLs já vêm validados
    imageUrl: imageUrl && (IMAGE_DATA_URL.test(imageUrl) || isHttpsUrl(imageUrl)) ? imageUrl : null,
    priceCents: parseBRL(price),
    store: url ? detectStore(url) : null,
    notes: notes || null,
  });
  revalidatePath("/minha-lista");
  return { ok: true };
}

/* ------------------------------------------------------------------ */
/* Busca de produtos (Google Shopping via SerpApi)                     */
/* ------------------------------------------------------------------ */

const searchSchema = z.object({
  q: z.string().trim().min(2, "Digite pelo menos 2 letras").max(120),
  minPrice: z.number().positive().max(1_000_000).optional(),
  maxPrice: z.number().positive().max(1_000_000).optional(),
  sort: z.enum(["relevance", "price_asc", "price_desc"]).optional(),
  freeShipping: z.boolean().optional(),
  onSale: z.boolean().optional(),
});

export async function searchShopping(
  input: z.input<typeof searchSchema>,
): Promise<{ results?: ShoppingResult[]; error?: string }> {
  const userId = await currentUserId();
  const parsed = searchSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Busca inválida" };
  const p = parsed.data;
  if (p.minPrice && p.maxPrice && p.minPrice > p.maxPrice) {
    return { error: "O preço mínimo está maior que o máximo" };
  }
  try {
    return { results: await searchProducts(userId, p) };
  } catch (e) {
    if (e instanceof SearchError) return { error: e.message };
    console.error(e);
    return { error: "Não consegui buscar agora. Tente de novo em instantes." };
  }
}

const fromSearchSchema = z.object({
  title: z.string().trim().min(2).max(200),
  source: z.string().trim().min(1).max(80),
  priceCents: z.number().int().nonnegative().max(100_000_000).nullable(),
  imageUrl: z.string().url().startsWith("https://").max(2000).nullable(),
  token: z.string().max(4000).nullable(),
  googleLink: z.string().url().startsWith("https://").max(2000).nullable(),
  notes: z.string().trim().max(500).optional(),
});

export async function addFromSearch(
  input: z.input<typeof fromSearchSchema>,
): Promise<FormState & { itemId?: string }> {
  const userId = await currentUserId();
  const parsed = fromSearchSchema.safeParse(input);
  if (!parsed.success) return { error: "Produto inválido" };
  const r = parsed.data;

  // Link direto da loja (1 consulta extra); se falhar, fica a página do Google Shopping
  const storeLink = r.token ? await resolveStoreLink(userId, r.token, r.source) : null;
  const url = storeLink ?? r.googleLink;
  const id = newId();
  await db.insert(wishlistItem).values({
    id,
    userId,
    title: r.title,
    url,
    imageUrl: r.imageUrl,
    priceCents: r.priceCents,
    store: (url && detectStore(url)) || r.source,
    notes: r.notes || null,
  });
  revalidatePath("/minha-lista");
  return { ok: true, itemId: id };
}

export async function deleteItem(itemId: string): Promise<FormState> {
  const userId = await currentUserId();
  await db
    .delete(wishlistItem)
    .where(and(eq(wishlistItem.id, itemId), eq(wishlistItem.userId, userId)));
  revalidatePath("/minha-lista");
  return { ok: true };
}

/* ------------------------------------------------------------------ */
/* Marcar como comprado (oculto para o dono da lista)                  */
/* ------------------------------------------------------------------ */

export async function markPurchased(itemId: string): Promise<FormState> {
  const userId = await currentUserId();
  const item = await getItem(itemId);
  if (!item) return { error: "Item não encontrado" };
  if (item.userId === userId) return { error: "Você não pode marcar itens da sua própria lista" };
  if (!(await sharesGroup(item.userId, userId))) return { error: "Sem acesso a esta lista" };

  await db
    .insert(purchase)
    .values({ id: newId(), itemId, buyerId: userId })
    .onConflictDoNothing();
  revalidatePath(`/lista/${item.userId}`);
  return { ok: true };
}

export async function unmarkPurchased(itemId: string): Promise<FormState> {
  const userId = await currentUserId();
  const item = await getItem(itemId);
  if (!item) return { error: "Item não encontrado" };
  await db
    .delete(purchase)
    .where(and(eq(purchase.itemId, itemId), eq(purchase.buyerId, userId)));
  revalidatePath(`/lista/${item.userId}`);
  return { ok: true };
}

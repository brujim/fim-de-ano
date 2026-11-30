import "server-only";
import { and, asc, desc, eq, inArray } from "drizzle-orm";
import { alias } from "drizzle-orm/sqlite-core";
import { db } from "@/db";
import {
  assignment,
  group,
  membership,
  purchase,
  user,
  wishlistItem,
} from "@/db/schema";

export type PublicUser = { id: string; name: string; image: string | null };

const publicUser = { id: user.id, name: user.name, image: user.image };

export async function getMyGroups(userId: string) {
  const rows = await db
    .select({ group })
    .from(membership)
    .innerJoin(group, eq(group.id, membership.groupId))
    .where(eq(membership.userId, userId))
    .orderBy(desc(group.createdAt));
  const groups = rows.map((r) => r.group);
  if (!groups.length) return [];

  const counts = await db
    .select({ groupId: membership.groupId })
    .from(membership)
    .where(inArray(membership.groupId, groups.map((g) => g.id)));
  const countBy = new Map<string, number>();
  for (const c of counts) countBy.set(c.groupId, (countBy.get(c.groupId) ?? 0) + 1);

  return groups.map((g) => ({ ...g, memberCount: countBy.get(g.id) ?? 0 }));
}

export async function isMember(groupId: string, userId: string) {
  const row = await db
    .select({ id: membership.id })
    .from(membership)
    .where(and(eq(membership.groupId, groupId), eq(membership.userId, userId)))
    .get();
  return Boolean(row);
}

export async function getGroupMembers(groupId: string): Promise<PublicUser[]> {
  return db
    .select(publicUser)
    .from(membership)
    .innerJoin(user, eq(user.id, membership.userId))
    .where(eq(membership.groupId, groupId))
    .orderBy(asc(membership.joinedAt));
}

/** Retorna o grupo apenas se o usuário for membro. */
export async function getGroupForMember(groupId: string, userId: string) {
  const g = await db.select().from(group).where(eq(group.id, groupId)).get();
  if (!g) return null;
  if (!(await isMember(groupId, userId))) return null;
  const members = await getGroupMembers(groupId);
  return { group: g, members, isOwner: g.ownerId === userId };
}

export async function getGroupByInvite(code: string) {
  const g = await db.select().from(group).where(eq(group.inviteCode, code)).get();
  if (!g) return null;
  const members = await getGroupMembers(g.id);
  const owner = members.find((m) => m.id === g.ownerId) ?? null;
  return { group: g, members, owner };
}

/** Quem EU tirei neste grupo. Nunca expõe quem me tirou. */
export async function getMyAssignment(groupId: string, userId: string) {
  return (
    (await db
      .select(publicUser)
      .from(assignment)
      .innerJoin(user, eq(user.id, assignment.receiverId))
      .where(and(eq(assignment.groupId, groupId), eq(assignment.giverId, userId)))
      .get()) ?? null
  );
}

/** Dois usuários compartilham ao menos um grupo? */
export async function sharesGroup(a: string, b: string) {
  if (a === b) return true;
  const m2 = alias(membership, "m2");
  const row = await db
    .select({ id: membership.id })
    .from(membership)
    .innerJoin(m2, eq(m2.groupId, membership.groupId))
    .where(and(eq(membership.userId, a), eq(m2.userId, b)))
    .get();
  return Boolean(row);
}

export async function getUser(userId: string): Promise<PublicUser | null> {
  return (await db.select(publicUser).from(user).where(eq(user.id, userId)).get()) ?? null;
}

export type ViewerItem = typeof wishlistItem.$inferSelect & {
  /** Presente só quando quem vê NÃO é o dono da lista. */
  purchasedBy?: PublicUser | null;
};

/**
 * Lista de desejos de `ownerId` vista por `viewerId`.
 * Se o viewer for o dono, informações de compra NÃO são consultadas.
 */
export async function getWishlistForViewer(
  ownerId: string,
  viewerId: string,
): Promise<ViewerItem[] | null> {
  if (!(await sharesGroup(ownerId, viewerId))) return null;

  const items = await db
    .select()
    .from(wishlistItem)
    .where(eq(wishlistItem.userId, ownerId))
    .orderBy(desc(wishlistItem.createdAt));

  if (ownerId === viewerId || !items.length) return items;

  const buyer = alias(user, "buyer");
  const purchases = await db
    .select({
      itemId: purchase.itemId,
      buyer: { id: buyer.id, name: buyer.name, image: buyer.image },
    })
    .from(purchase)
    .innerJoin(buyer, eq(buyer.id, purchase.buyerId))
    .where(inArray(purchase.itemId, items.map((i) => i.id)));
  const byItem = new Map(purchases.map((p) => [p.itemId, p.buyer]));

  return items.map((i) => ({ ...i, purchasedBy: byItem.get(i.id) ?? null }));
}

export async function getItem(itemId: string) {
  return (await db.select().from(wishlistItem).where(eq(wishlistItem.id, itemId)).get()) ?? null;
}

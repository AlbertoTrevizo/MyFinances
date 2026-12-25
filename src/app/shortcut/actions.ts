"use server";

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { logEvent } from "@/lib/log";
import { prisma } from "@/lib/prisma";
import { hashToken, requireBookWriter, requireUser } from "@/lib/session";

export async function createKey() {
  const { user, book } = await requireBookWriter();
  const token = randomBytes(32).toString("hex");
  const data = { bookId: book.id, tokenHash: hashToken(token) };
  await prisma.quickAddKey.upsert({
    where: { userId: user.id },
    create: { userId: user.id, ...data },
    update: { ...data, createdAt: new Date(), lastUsedAt: null, lastExpenseAt: null, lastExpenseHash: null },
  });
  logEvent("quick_add_key_created", { userId: user.id });
  revalidatePath("/shortcut");
  return token;
}

export async function deleteKey() {
  const { id: userId } = await requireUser();
  await prisma.quickAddKey.deleteMany({ where: { userId } });
  logEvent("quick_add_key_deleted", { userId });
  revalidatePath("/shortcut");
}

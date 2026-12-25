import { createHash } from "node:crypto";
import { readFields } from "./expense-validation";

export function bearerKey(header: string | null): string | null {
  return header?.match(/^Bearer ([0-9a-fA-F]{64})$/)?.[1] ?? null;
}

export function quickFields(body: unknown, date: string) {
  const form = new FormData();
  if (body && typeof body === "object") {
    for (const name of ["amount", "description", "accountId", "type", "categoryId"]) {
      const value = (body as Record<string, unknown>)[name];
      if (typeof value === "string" || (name === "amount" && Number.isFinite(value))) {
        form.set(name, String(value));
      }
    }
  }
  form.set("date", date);
  return readFields(form);
}

// A retry can cross midnight. Compare only the normalized choices the caller made.
export function fingerprint(expense: {
  amountCents: number; description: string; accountId: string; type: string; categoryId: string | null;
}) {
  const { amountCents, description, accountId, type, categoryId } = expense;
  return createHash("sha256").update(JSON.stringify([amountCents, description, accountId, type, categoryId])).digest("hex");
}

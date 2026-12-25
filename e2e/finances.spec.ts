import { createHash, randomUUID } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import { PrismaClient } from "@prisma/client";
import { browserUrl, checkTestUrl } from "../scripts/test-url.mjs";
import { currentMonthKey, previousMonthKey } from "../src/lib/date";
import { hashPassword } from "../src/lib/password";

checkTestUrl(process.env.DATABASE_URL);
checkTestUrl(process.env.DIRECT_URL);
const db = new PrismaClient();
test.afterAll(async () => { await db.$disconnect(); });

const password = "Browser-test-123";
const newUser = () => ({ email: randomUUID() + "@example.com", emailVerifiedAt: new Date() });

async function seed(page: Page, access: "login" | "owner" | "viewer" = "owner") {
  const month = currentMonthKey();
  const credentials = access === "login" ? await hashPassword(password) : null;
  const user = await db.user.create({ data: {
    ...newUser(), passwordHash: credentials?.hash, passwordSalt: credentials?.salt,
  } });
  const owner = access === "viewer" ? await db.user.create({ data: newUser() }) : user;
  const { id: bookId } = await db.book.create({ data: { ownerId: owner.id, name: "Casa" } });
  if (access === "viewer") {
    await db.bookMember.create({ data: { userId: user.id, bookId, role: "viewer" } });
  }
  if (access !== "login") {
    const token = randomUUID();
    await db.session.create({ data: {
      userId: user.id, tokenHash: createHash("sha256").update(token).digest("hex"),
      expiresAt: new Date(Date.now() + 3600000),
    } });
    await page.context().addCookies([{ name: "session", value: token, url: browserUrl, httpOnly: true }]);
  }
  const account = await db.account.create({ data: { bookId, name: "Visa", type: "Crédito", cutoffDay: 15 } });
  const category = await db.category.create({ data: { bookId, name: "Comida" } });
  const expense = (description: string, amountCents = 2500, period = month, accountId = account.id, categoryId = category.id) =>
    db.expense.create({ data: {
      bookId, accountId, categoryId, description, amountCents, type: "needs", date: new Date(period + "-05"),
    } });
  return { bookId, email: user.email, month, expense, accountId: account.id, categoryId: category.id };
}

const expenses = "/expenses?month=all";
const row = (page: Page, description: string) => page.getByRole("row").filter({ hasText: description });
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });

async function fits(page: Page) {
  if (page.viewportSize()?.width !== 390) return;
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
}

async function persisted(page: Page, check: () => Promise<void>) {
  await check();
  await fits(page);
  await page.reload();
  await check();
}

test("wrong password, login and logout", async ({ page }) => {
  const { email } = await seed(page, "login");
  await page.goto("/login");
  const login = page.getByRole("region", { name: "Iniciar sesión" });
  await login.getByLabel("Correo electrónico").fill(email);
  await login.getByLabel("Contraseña").fill("wrong-password");
  const submit = login.getByRole("button", { name: "Iniciar sesión" });
  await submit.click();
  await expect(login.getByText("Correo o contraseña incorrectos.")).toBeVisible();
  await fits(page);
  await login.getByLabel("Contraseña").fill(password);
  await submit.click();
  await persisted(page, () => expect(page.getByRole("heading", { name: /Hola/ })).toBeVisible());
  await button(page, "Cerrar sesión").click();
  await persisted(page, () => expect(login).toBeVisible());
  await page.goto("/expenses");
  await expect(page).toHaveURL(/\/login$/);
  await expect(login).toBeVisible();
});

async function purchase(page: Page, description: string, amount: string, msi = false) {
  const { month } = await seed(page);
  await page.goto(expenses);
  await button(page, "Nuevo gasto").click();
  const dialog = page.getByRole("dialog", { name: "Nuevo gasto" });
  await dialog.getByLabel("Descripción").fill(description);
  await dialog.getByLabel("Monto (MXN)").fill(amount);
  await dialog.getByLabel("Fecha").fill(month + "-05");
  await dialog.getByRole("combobox", { name: "Cuenta" }).selectOption({ label: "Visa (Crédito)" });
  await dialog.getByRole("combobox", { name: "Tipo" }).selectOption({ label: "Necesidades" });
  await dialog.getByRole("combobox", { name: "Categoría" }).selectOption({ label: "Comida" });
  if (msi) {
    await dialog.getByRole("checkbox", { name: "¿Meses sin intereses?" }).check();
    await dialog.getByLabel("Número de meses").fill("3");
  }
  await fits(page);
  await button(page, "Crear gasto").click();
  await expect(dialog).toBeHidden();
  return month;
}

test("create an expense in the modal", async ({ page }) => {
  await purchase(page, "Desayuno", "42.75");
  await persisted(page, async () => {
    const item = row(page, "Desayuno");
    for (const name of ["Visa", "Comida", "Necesidades", "$42.75"]) {
      await expect(item.getByRole("cell", { name, exact: true })).toBeVisible();
    }
  });
});

test("MSI shows all installments and counts only the first in the purchase month", async ({ page }) => {
  const month = await purchase(page, "Estufa", "300", true);
  await persisted(page, async () => {
    const original = row(page, "Estufa").filter({ has: page.getByText("MSI", { exact: true }) });
    await expect(original.getByText("$300.00")).toBeVisible();
    await expect(original.getByRole("checkbox")).toHaveCount(0);
    for (const n of [1, 2, 3]) {
      await expect(row(page, `Estufa ${n}/3`).getByText("$100.00")).toBeVisible();
    }
  });
  await page.goto("/?month=" + month);
  await expect(page.getByRole("paragraph").filter({ hasText: /^\$100\.00$/ })).toBeVisible();
});

test("inline account and category pickers stay open and save", async ({ page }) => {
  const { bookId, expense } = await seed(page);
  await db.account.create({ data: { bookId, name: "Caja", type: "Efectivo" } });
  await db.category.create({ data: { bookId, name: "Hogar" } });
  await expense("Mercado");
  await page.goto(expenses);
  const item = row(page, "Mercado");
  for (const [field, before, after, label] of [
    ["Cuenta", "Visa", "Caja", "Caja (Efectivo)"],
    ["Categoría", "Comida", "Hogar", "Hogar"],
  ]) {
    await item.getByRole("cell", { name: before }).dblclick();
    const picker = item.getByRole("combobox", { name: field });
    await picker.click();
    await expect.poll(() => picker.evaluate(el => el.matches(":open"))).toBe(true);
    await picker.getByRole("option", { name: label }).click();
    await expect(picker).toHaveCount(0);
    await expect(item.getByRole("cell", { name: after, exact: true })).toBeVisible();
  }
  await persisted(page, async () => {
    await expect(item.getByText("Caja", { exact: true })).toBeVisible();
    await expect(item.getByText("Hogar", { exact: true })).toBeVisible();
  });
});

test("edit an expense in the modal", async ({ page }) => {
  const { expense } = await seed(page);
  await expense("Cena");
  await page.goto(expenses);
  await row(page, "Cena").getByRole("button", { name: "Editar" }).click();
  const dialog = page.getByRole("dialog", { name: "Editar gasto" });
  await dialog.getByLabel("Descripción").fill("Almuerzo");
  await dialog.getByLabel("Monto (MXN)").fill("68.50");
  await button(page, "Guardar cambios").click();
  await expect(dialog).toBeHidden();
  await persisted(page, async () => {
    await expect(row(page, "Almuerzo").getByText("$68.50")).toBeVisible();
    await expect(row(page, "Cena")).toHaveCount(0);
  });
});

async function confirmDelete(page: Page, name: string) {
  await button(page, name).click();
  const dialog = page.getByRole("dialog", { name });
  await dialog.getByRole("button", { name, exact: true }).click();
  await expect(dialog).toBeHidden();
}

test("delete only after confirmation", async ({ page }) => {
  const { expense } = await seed(page);
  await expense("Café");
  await page.goto(expenses);
  await button(page, "Eliminar").click();
  await button(page, "Cancelar").click();
  await expect(row(page, "Café")).toBeVisible();
  await confirmDelete(page, "Eliminar");
  await persisted(page, async () => {
    await expect(page.getByText("No hay gastos que coincidan con tu búsqueda.")).toBeVisible();
    await expect(row(page, "Café")).toHaveCount(0);
  });
});

test("filter by period and remove account and category chips", async ({ page }) => {
  const { bookId, expense, month, accountId } = await seed(page);
  const cash = await db.account.create({ data: { bookId, name: "Caja", type: "Efectivo" } });
  const travel = await db.category.create({ data: { bookId, name: "Viajes" } });
  await expense("Pan");
  await expense("Leche", 500, previousMonthKey(month));
  await expense("Fruta", 600, month, cash.id);
  await expense("Tren", 700, month, accountId, travel.id);

  await page.goto("/accounts");
  await page.getByRole("link", { name: "Visa" }).click();
  const accountChip = page.getByRole("link", { name: "Quitar filtro: Visa" });
  await expect(accountChip).toBeVisible();
  await expect(row(page, "Leche")).toBeVisible();
  await expect(row(page, "Fruta")).toHaveCount(0);
  await page.getByRole("combobox", { name: "Periodo" }).selectOption(month);
  await persisted(page, async () => {
    await expect(row(page, "Pan")).toBeVisible();
    await expect(row(page, "Leche")).toHaveCount(0);
    await expect(row(page, "Fruta")).toHaveCount(0);
    await expect(accountChip).toBeVisible();
  });
  await accountChip.click();
  await expect(row(page, "Fruta")).toBeVisible();
  await expect(row(page, "Leche")).toHaveCount(0);
  await expect(accountChip).toHaveCount(0);

  await page.goto("/categories");
  await page.getByRole("link", { name: "Comida" }).click();
  const categoryChip = page.getByRole("link", { name: "Quitar filtro: Comida" });
  await persisted(page, async () => {
    await expect(categoryChip).toBeVisible();
    await expect(row(page, "Leche")).toBeVisible();
    await expect(row(page, "Tren")).toHaveCount(0);
  });
  await categoryChip.click();
  await expect(categoryChip).toHaveCount(0);
  await expect(row(page, "Tren")).toBeVisible();
});

test("sum selected rows and clear the temporary selection", async ({ page }) => {
  const { expense } = await seed(page);
  await expense("Pan", 1050);
  await expense("Leche", 2025);
  await expense("Café", 9000);
  await page.goto(expenses);
  await persisted(page, async () => {
    for (const description of ["Pan", "Leche"]) {
      await row(page, description).getByRole("checkbox", { name: "Seleccionar para sumar" }).check();
    }
    await expect(page.getByText("Seleccionados: 2 · Total: $30.75")).toBeVisible();
    await button(page, "Quitar selección").click();
    await expect(page.getByRole("checkbox", { checked: true })).toHaveCount(0);
  });
});

test("save a monthly budget and show progress on the home page", async ({ page }) => {
  const { expense, month } = await seed(page);
  await expense("Pan");
  await page.goto("/budget");
  const needs = page.getByLabel("Necesidades (MXN)");
  await needs.fill("100");
  await button(page, "Guardar presupuesto").click();
  await expect(page.getByLabel("Ahorro (MXN)")).toHaveValue("0.00");
  await page.reload();
  await expect(needs).toHaveValue("100.00");
  await fits(page);
  await page.goto("/?month=" + month);
  await persisted(page, async () => {
    await expect(page.getByText("$25.00 de $100.00")).toBeVisible();
    await expect(page.getByText("25 %", { exact: true })).toHaveCount(2);
    await expect(page.getByText("$75.00 restante")).toHaveCount(2);
  });
});

test("viewer can read expenses, accounts, categories and budgets without edit controls", async ({ page }) => {
  const { expense } = await seed(page, "viewer");
  await expense("Mercado");
  await page.goto(expenses);
  await persisted(page, async () => {
    const item = row(page, "Mercado");
    await expect(item).toBeVisible();
    await expect(page.getByRole("button", { name: /Nuevo gasto|Editar|Eliminar/ })).toHaveCount(0);
    await item.getByRole("cell", { name: "Visa" }).dblclick();
    await expect(item.getByRole("combobox")).toHaveCount(0);
  });
  for (const [path, name] of [["/accounts", "Visa"], ["/categories", "Comida"]]) {
    await page.goto(path);
    await expect(page.getByRole("link", { name })).toBeVisible();
    await expect(page.getByRole("link", { name: /Nueva|Editar/ })).toHaveCount(0);
    await expect(button(page, "Eliminar")).toHaveCount(0);
    await fits(page);
  }
  await page.goto("/budget");
  await expect(page.getByLabel("Necesidades (MXN)")).toHaveAttribute("readonly", "");
  await expect(page.getByRole("button", { name: /Guardar|Agregar/ })).toHaveCount(0);
});

test("create a shortcut key, post an expense and revoke the key", async ({ page, request }) => {
  const { accountId, categoryId } = await seed(page);
  await page.goto("/shortcut");
  await button(page, "Crear clave").click();
  const key = page.getByText(/^[a-f0-9]{64}$/);
  await expect(key).toBeVisible();
  await fits(page);
  const headers = { Authorization: "Bearer " + await key.innerText() };
  const post = () => request.post("/api/quick-expense", {
    headers, data: { description: "Atajo", amount: "13.50", type: "needs", accountId, categoryId },
  });
  expect((await post()).status()).toBe(200);
  await page.goto(expenses);
  await persisted(page, () => expect(row(page, "Atajo").getByText("$13.50")).toBeVisible());
  await page.goto("/shortcut");
  await expect(button(page, "Reemplazar clave")).toBeVisible();
  await expect(key).toHaveCount(0);
  await confirmDelete(page, "Eliminar clave");
  await persisted(page, () => expect(page.getByText("Aún no tienes una clave.")).toBeVisible());
  expect((await post()).status()).toBe(401);
});

const themeSwitch = (page: Page) => page.getByRole("switch", { name: "Modo oscuro" }).filter({ visible: true });
const background = (page: Page) => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
const lightCanvas = "rgb(246, 247, 249)";
const darkCanvas = "rgb(9, 23, 32)";

test("theme follows the device with missing or invalid cookies", async ({ page }) => {
  await seed(page);
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/");
  await expect.poll(() => background(page)).toBe(darkCanvas);
  await expect(themeSwitch(page)).toBeChecked();
  await page.emulateMedia({ colorScheme: "light" });
  await expect.poll(() => background(page)).toBe(lightCanvas);
  await expect(themeSwitch(page)).not.toBeChecked();
  await page.context().addCookies([{ name: "theme", value: "invalid", url: browserUrl }]);
  await page.emulateMedia({ colorScheme: "dark" });
  const response = await page.reload();
  expect(await response!.text()).not.toMatch(/<html\b[^>]*data-theme=/);
  await expect.poll(() => background(page)).toBe(darkCanvas);
  await expect(themeSwitch(page)).toBeChecked();
});

test("theme survives reload and keyboard toggle restores device preference", async ({ page }) => {
  await seed(page);
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/categories/new");
  const toggle = themeSwitch(page);
  const name = page.getByLabel("Nombre", { exact: true });
  await name.fill("Café");
  await expect.poll(() => background(page)).toBe(lightCanvas);
  await toggle.click();
  await expect(toggle).toBeChecked();
  await expect.poll(() => background(page)).toBe(darkCanvas);
  await expect(name).toHaveValue("Café");
  await fits(page);
  const response = await page.reload();
  expect(await response!.text()).toMatch(/<html\b[^>]*data-theme="dark"/);
  await expect(toggle).toBeChecked();
  await expect.poll(() => background(page)).toBe(darkCanvas);
  await toggle.press("Space");
  await expect(toggle).not.toBeChecked();
  await expect.poll(() => background(page)).toBe(lightCanvas);
  expect((await page.context().cookies()).some(cookie => cookie.name === "theme")).toBe(false);
  await page.emulateMedia({ colorScheme: "dark" });
  await expect(toggle).toBeChecked();
  await expect.poll(() => background(page)).toBe(darkCanvas);
});

test("light override survives a server action and logout at 360px", async ({ page }) => {
  await seed(page);
  await page.setViewportSize({ width: 360, height: 800 });
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/categories/new");
  await expect(themeSwitch(page)).toBeChecked();
  await themeSwitch(page).click();
  await expect.poll(() => background(page)).toBe(lightCanvas);
  await button(page, "EN").click();
  await expect(page.getByRole("switch", { name: "Dark mode" })).not.toBeChecked();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  await button(page, "Log out").click();
  await expect(page).toHaveURL(/\/login$/);
  await page.reload();
  await expect(page.getByRole("switch", { includeHidden: true })).toHaveCount(0);
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await expect.poll(() => background(page)).toBe(lightCanvas);
});

test("both switches stay in sync when writing cookies fails", async ({ page }) => {
  await seed(page);
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/");
  await page.evaluate(() => {
    Object.defineProperty(document, "cookie", {
      set() { throw new DOMException("Cookies blocked", "SecurityError"); },
    });
  });
  await themeSwitch(page).click();
  await expect(page.locator('[role="switch"][aria-checked="true"]')).toHaveCount(2);
  await expect.poll(() => background(page)).toBe(darkCanvas);
  await page.context().addCookies([{ name: "theme", value: "light", url: browserUrl }]);
  await button(page, "EN").click();
  await expect(page.getByRole("switch", { name: "Dark mode" })).toBeChecked();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect.poll(() => background(page)).toBe(darkCanvas);
  await page.reload();
  await expect.poll(() => background(page)).toBe(lightCanvas);
});

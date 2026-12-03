import { count, eq } from "drizzle-orm";
import { db } from "@/db";
import { admins, categories, products } from "@/db/schema";
import { hashPassword, verifyPassword } from "@/lib/auth";

const DEFAULT_EMAIL = "admin@example.com";
const isProd = () => process.env.NODE_ENV === "production";

/**
 * Credenciais só vêm do ambiente. Não existe fallback "admin123": se as
 * variáveis faltarem, o admin simplesmente não é criado (e em produção o
 * boot falha com uma mensagem clara — ver env.ts).
 */
async function syncOwner() {
  const email = (process.env.ADMIN_EMAIL ?? "").trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD ?? "";
  if (!email || !password) {
    if (!isProd()) console.warn("[seed] ADMIN_EMAIL/ADMIN_PASSWORD ausentes: nenhum admin criado.");
    return;
  }

  const [byEmail] = await db.select().from(admins).where(eq(admins.email, email)).limit(1);

  if (byEmail) {
    const updates: { passwordHash?: string; role: "owner" } = { role: "owner" };
    // Só regrava quando a senha do ambiente difere da gravada.
    if (!verifyPassword(password, byEmail.passwordHash))
      updates.passwordHash = hashPassword(password);
    await db.update(admins).set(updates).where(eq(admins.email, email));
    return;
  }

  // E-mail reconfigurado: migra a conta padrão em vez de criar uma segunda.
  const [fallback] = await db
    .select()
    .from(admins)
    .where(eq(admins.email, DEFAULT_EMAIL))
    .limit(1);
  if (fallback) {
    await db
      .update(admins)
      .set({ email, passwordHash: hashPassword(password), role: "owner" })
      .where(eq(admins.email, DEFAULT_EMAIL));
    return;
  }

  const [{ total }] = await db.select({ total: count() }).from(admins);
  if (total === 0)
    await db
      .insert(admins)
      .values({ email, passwordHash: hashPassword(password), role: "owner" });
}

/**
 * Admin secundário (equipe) opcional via ambiente:
 *   STAFF_EMAIL / STAFF_PASSWORD — só produtos (cadastro) e vendas.
 * Roda sempre (não depende do catálogo estar vazio).
 */
async function syncStaff() {
  const staffEmail = (process.env.STAFF_EMAIL ?? "").trim().toLowerCase();
  const staffPassword = process.env.STAFF_PASSWORD ?? "";
  if (!staffEmail || !staffPassword) return;

  const [staff] = await db
    .select()
    .from(admins)
    .where(eq(admins.email, staffEmail))
    .limit(1);

  if (!staff) {
    await db.insert(admins).values({
      email: staffEmail,
      passwordHash: hashPassword(staffPassword),
      role: "staff",
    });
    return;
  }

  const updates: { role: "staff"; passwordHash?: string } = { role: "staff" };
  if (!verifyPassword(staffPassword, staff.passwordHash))
    updates.passwordHash = hashPassword(staffPassword);
  await db.update(admins).set(updates).where(eq(admins.email, staffEmail));
}

/** Sincroniza os acessos configurados por ambiente. Chamado no boot. */
export async function syncAdmin() {
  await syncOwner();
  await syncStaff();
}

function inDays(n: number) {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return d.toISOString().slice(0, 10);
}

/**
 * Catálogo de exemplo: APENAS fora de produção e opt-out com
 * SEED_DEMO_DATA=0. Produção nunca ganha "Produto 1" automaticamente.
 */
export async function seedDemoCatalog() {
  if (isProd() || process.env.SEED_DEMO_DATA === "0") return;
  await seedIfEmpty();
}

/** Popula catálogo genérico quando o banco está vazio. Idempotente. */
export async function seedIfEmpty() {
  await syncAdmin();

  const [{ value: catCount }] = await db.select({ value: count() }).from(categories);
  const [{ value: prodCount }] = await db.select({ value: count() }).from(products);
  if (catCount > 0 || prodCount > 0) return;

  const cats = await db
    .insert(categories)
    .values([
      { name: "Categoria A", slug: "categoria-a", displayOrder: 1 },
      { name: "Categoria B", slug: "categoria-b", displayOrder: 2 },
      { name: "Categoria C", slug: "categoria-c", displayOrder: 3 },
    ])
    .returning();
  const id = (slug: string) => cats.find((c) => c.slug === slug)!.id;

  await db.insert(products).values([
    {
      categoryId: id("categoria-a"),
      name: "Produto 1",
      slug: "produto-1",
      variant: "Variante 1",
      description: "Descrição do produto 1.",
      specs: "Especificação 1\nEspecificação 2",
      priceCents: 9900,
      stockQuantity: 10,
      stockStatus: "available",
    },
    {
      categoryId: id("categoria-a"),
      name: "Produto 2",
      slug: "produto-2",
      variant: "Variante 2",
      description: "Descrição do produto 2.",
      priceCents: 12900,
      stockQuantity: 10,
      stockStatus: "preorder",
      expectedDate: inDays(7),
    },
    {
      categoryId: id("categoria-b"),
      name: "Produto 3",
      slug: "produto-3",
      variant: "Variante 3",
      description: "Descrição do produto 3.",
      priceCents: 7900,
      stockQuantity: 0,
      stockStatus: "sold_out",
    },
    {
      categoryId: id("categoria-b"),
      name: "Produto 4",
      slug: "produto-4",
      variant: "Variante 4",
      description: "Descrição do produto 4.",
      priceCents: 14900,
      stockQuantity: 10,
      stockStatus: "available",
    },
    {
      categoryId: id("categoria-c"),
      name: "Produto 5",
      slug: "produto-5",
      variant: "Variante 5",
      description: "Descrição do produto 5.",
      priceCents: 5900,
      stockQuantity: 10,
      stockStatus: "available",
    },
  ]);
}

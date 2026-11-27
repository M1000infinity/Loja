import { count, eq } from "drizzle-orm";
import { db } from "@/db";
import { admins, categories, products } from "@/db/schema";
import { hashPassword, verifyPassword } from "@/lib/auth";

const DEFAULT_EMAIL = "admin@example.com";

/**
 * Mantém a conta de admin em sincronia com ADMIN_EMAIL / ADMIN_PASSWORD.
 *
 * Sem isso, quem troca as credenciais no .env depois da primeira subida
 * continua com a conta antiga no banco e não consegue entrar: a senha
 * configurada nunca passa a valer.
 */
export async function syncAdmin() {
  const email = (process.env.ADMIN_EMAIL || DEFAULT_EMAIL).trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD || "admin123";

  const [byEmail] = await db
    .select()
    .from(admins)
    .where(eq(admins.email, email))
    .limit(1);

  if (byEmail) {
    // Só regrava quando a senha do ambiente difere da gravada.
    if (!verifyPassword(password, byEmail.passwordHash))
      await db
        .update(admins)
        .set({ passwordHash: hashPassword(password) })
        .where(eq(admins.email, email));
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
      .set({ email, passwordHash: hashPassword(password) })
      .where(eq(admins.email, DEFAULT_EMAIL));
    return;
  }

  const [{ total }] = await db.select({ total: count() }).from(admins);
  if (total === 0)
    await db.insert(admins).values({ email, passwordHash: hashPassword(password) });
}

function inDays(n: number) {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return d.toISOString().slice(0, 10);
}

/** Popula admin e catálogo genérico quando o banco está vazio. Idempotente. */
export async function seedIfEmpty() {
  await syncAdmin();

  const [{ value: catCount }] = await db
    .select({ value: count() })
    .from(categories);
  const [{ value: prodCount }] = await db
    .select({ value: count() })
    .from(products);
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
      stockStatus: "available",
    },
    {
      categoryId: id("categoria-a"),
      name: "Produto 2",
      slug: "produto-2",
      variant: "Variante 2",
      description: "Descrição do produto 2.",
      priceCents: 12900,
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
      stockStatus: "sold_out",
    },
    {
      categoryId: id("categoria-b"),
      name: "Produto 4",
      slug: "produto-4",
      variant: "Variante 4",
      description: "Descrição do produto 4.",
      priceCents: 14900,
      stockStatus: "available",
    },
    {
      categoryId: id("categoria-c"),
      name: "Produto 5",
      slug: "produto-5",
      variant: "Variante 5",
      description: "Descrição do produto 5.",
      priceCents: 5900,
      stockStatus: "available",
    },
  ]);
}

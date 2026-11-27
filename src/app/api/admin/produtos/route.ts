import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { products } from "@/db/schema";
import { getAdminEmail } from "@/lib/auth";
import { verifyCsrf } from "@/lib/csrf";
import { slugify } from "@/lib/format";
import { parseMoneyToCents } from "@/lib/validation";

export const dynamic = "force-dynamic";

const go = (req: Request, path: string, error?: string) =>
  NextResponse.redirect(
    new URL(error ? `${path}?error=${encodeURIComponent(error)}` : path, req.url),
    303,
  );

export async function POST(req: Request) {
  if (!(await getAdminEmail()))
    return NextResponse.redirect(new URL("/admin/login", req.url), 303);

  const fd = await req.formData();
  const path = "/admin/produtos";
  if (!(await verifyCsrf(req, fd))) return go(req, path, "Não foi possível confirmar a operação. Atualize a página e tente novamente.");
  const intent = String(fd.get("intent") ?? "save");
  const id = String(fd.get("id") ?? "").trim();

  if (intent === "delete") {
    if (!/^[0-9a-f-]{36}$/i.test(id)) return go(req, path, "Registro inválido.");
    await db.delete(products).where(eq(products.id, id));
    return go(req, path);
  }

  const name = String(fd.get("name") ?? "").trim();
  const slug = slugify(String(fd.get("slug") ?? "") || name);
  const priceCents = parseMoneyToCents(String(fd.get("price") ?? ""));

  if (!name) return go(req, path, "Informe o nome.");
  if (!slug) return go(req, path, "Slug inválido.");
  if (priceCents === null || priceCents < 0)
    return go(req, path, "Preço inválido (ex.: 99,90).");

  const status = String(fd.get("stockStatus") ?? "");
  const categoryId = String(fd.get("categoryId") ?? "").trim();
  const expectedDate = String(fd.get("expectedDate") ?? "").trim() || null;

  const values = {
    categoryId: /^[0-9a-f-]{36}$/i.test(categoryId) ? categoryId : null,
    name,
    slug,
    variant: String(fd.get("variant") ?? "").trim() || null,
    description: String(fd.get("description") ?? "").trim() || null,
    specs: String(fd.get("specs") ?? "").trim() || null,
    priceCents,
    imageUrl: String(fd.get("imageUrl") ?? "").trim() || null,
    gallery: String(fd.get("gallery") ?? "").trim() || null,
    stockStatus: (["available", "preorder", "sold_out"].includes(status)
      ? status
      : "available") as "available" | "preorder" | "sold_out",
    expectedDate,
    isActive: fd.get("isActive") === "on",
  };

  try {
    if (/^[0-9a-f-]{36}$/i.test(id))
      await db.update(products).set(values).where(eq(products.id, id));
    else await db.insert(products).values(values);
  } catch {
    return go(req, path, "Slug já existe ou dados inválidos.");
  }

  return go(req, path);
}

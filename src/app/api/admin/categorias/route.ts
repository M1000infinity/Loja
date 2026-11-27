import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { categories } from "@/db/schema";
import { getAdminEmail } from "@/lib/auth";
import { verifyCsrf } from "@/lib/csrf";
import { slugify } from "@/lib/format";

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
  const path = "/admin/categorias";
  if (!(await verifyCsrf(req, fd))) return go(req, path, "Não foi possível confirmar a operação. Atualize a página e tente novamente.");
  const intent = String(fd.get("intent") ?? "save");
  const id = String(fd.get("id") ?? "").trim();

  if (intent === "delete") {
    if (!/^[0-9a-f-]{36}$/i.test(id)) return go(req, path, "Registro inválido.");
    await db.delete(categories).where(eq(categories.id, id));
    return go(req, path);
  }

  const name = String(fd.get("name") ?? "").trim();
  const slug = slugify(String(fd.get("slug") ?? "") || name);
  if (!name) return go(req, path, "Informe o nome.");
  if (!slug) return go(req, path, "Slug inválido.");

  const values = {
    name,
    slug,
    imageUrl: String(fd.get("imageUrl") ?? "").trim() || null,
    displayOrder: parseInt(String(fd.get("displayOrder") ?? ""), 10) || 0,
    isActive: fd.get("isActive") === "on",
  };

  try {
    if (/^[0-9a-f-]{36}$/i.test(id))
      await db.update(categories).set(values).where(eq(categories.id, id));
    else await db.insert(categories).values(values);
  } catch {
    return go(req, path, "Slug já existe ou dados inválidos.");
  }

  return go(req, path);
}

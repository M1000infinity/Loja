import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { reservations } from "@/db/schema";
import { getAdminEmail } from "@/lib/auth";
import { verifyCsrf } from "@/lib/csrf";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const path = "/admin/reservas";
  if (!(await getAdminEmail()))
    return NextResponse.redirect(new URL("/admin/login", req.url), 303);

  const fd = await req.formData();
  const id = String(fd.get("id") ?? "").trim();
  const status = String(fd.get("status") ?? "");

  const fail = (msg: string) =>
    NextResponse.redirect(
      new URL(`${path}?error=${encodeURIComponent(msg)}`, req.url),
      303,
    );

  if (!(await verifyCsrf(req, fd)))
    return fail("Não foi possível confirmar a operação. Atualize a página e tente novamente.");
  if (
    !/^[0-9a-f-]{36}$/i.test(id) ||
    !["pending", "confirmed", "cancelled"].includes(status)
  )
    return fail("Dados inválidos.");

  await db
    .update(reservations)
    .set({ status: status as "pending" | "confirmed" | "cancelled" })
    .where(eq(reservations.id, id));

  return NextResponse.redirect(new URL(path, req.url), 303);
}

import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { admins } from "@/db/schema";
import { SESSION_COOKIE, verifySessionToken } from "@/lib/session";


/** Em desenvolvimento o painel fica aberto para facilitar testes/edições. */
export function devAuthDisabled() {
  return process.env.NODE_ENV !== "production";
}

export function hashPassword(password: string) {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

export function verifyPassword(password: string, stored: string) {
  const [salt, hash] = stored.split(":");
  if (!salt || !hash) return false;
  const test = scryptSync(password, salt, 64);
  const orig = Buffer.from(hash, "hex");
  return test.length === orig.length && timingSafeEqual(test, orig);
}

export async function getAdminEmail() {
  if (devAuthDisabled()) return process.env.ADMIN_EMAIL?.trim().toLowerCase() || "admin@example.com";
  const store = await cookies();
  const email = verifySessionToken(store.get(SESSION_COOKIE)?.value);
  if (!email) return null;
  const rows = await db
    .select({ email: admins.email })
    .from(admins)
    .where(eq(admins.email, email))
    .limit(1);
  return rows[0]?.email ?? null;
}

export async function requireAdmin() {
  if (devAuthDisabled()) return process.env.ADMIN_EMAIL?.trim().toLowerCase() || "admin@example.com";
  const email = await getAdminEmail();
  if (!email) redirect("/admin/login");
  return email;
}

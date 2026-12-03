import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { admins } from "@/db/schema";
import { SESSION_COOKIE, verifySessionToken } from "@/lib/session";

export type Role = "owner" | "staff";

export type AdminUser = {
  email: string;
  role: Role;
};

/**
 * Não existe mais "painel aberto em desenvolvimento": o acesso ao admin é
 * sempre por e-mail e senha, inclusive localmente. Facilidade de teste não
 * justifica uma porta destrancada que pode vazar para produção.
 */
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

async function findAdminBySession(): Promise<AdminUser | null> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  let email: string | null = null;
  try {
    email = verifySessionToken(token);
  } catch {
    // SESSION_SECRET ausente/curta em produção: sem sessão válida.
    return null;
  }
  if (!email) return null;
  const rows = await db
    .select({ email: admins.email, role: admins.role })
    .from(admins)
    .where(eq(admins.email, email))
    .limit(1);
  const row = rows[0];
  if (!row) return null;
  return { email: row.email, role: row.role === "staff" ? "staff" : "owner" };
}

/** Usuário logado (ou null). */
export async function getAdminUser(): Promise<AdminUser | null> {
  return findAdminBySession();
}

/** Compat: e-mail do admin logado (ou null). */
export async function getAdminEmail() {
  return (await getAdminUser())?.email ?? null;
}

/** Exige qualquer admin (owner ou staff). */
export async function requireAdmin(): Promise<AdminUser> {
  const user = await getAdminUser();
  if (!user) redirect("/admin/login");
  return user;
}

/** Exige o admin principal (dono). Staff é mandado para a área dele. */
export async function requireOwner(): Promise<AdminUser> {
  const user = await requireAdmin();
  if (user.role !== "owner") redirect("/admin/produtos");
  return user;
}

export function isOwner(user: AdminUser | null | undefined): boolean {
  return user?.role === "owner";
}

/** Caminho inicial de cada papel após o login. */
export function homeFor(role: Role) {
  return role === "owner" ? "/admin" : "/admin/produtos";
}

import { eq } from "drizzle-orm";
import { db } from "@/db";
import { admins } from "@/db/schema";
import { hashPassword, type AdminUser } from "@/lib/auth";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function normalizeEmail(raw: string) {
  const email = raw.trim().toLowerCase();
  return EMAIL_RE.test(email) && email.length <= 160 ? email : null;
}

export function validPassword(pw: string) {
  return typeof pw === "string" && pw.length >= 6 && pw.length <= 200;
}

export async function listAdmins() {
  return db
    .select({ email: admins.email, role: admins.role })
    .from(admins)
    .orderBy(admins.role, admins.email);
}

/**
 * Cria o acesso da equipe (admin secundário).
 *
 * Se `replaceEmail` for informado, esse acesso (que precisa ser staff) é
 * removido na mesma operação — assim a loja nunca acumula mais de um
 * colaborador, atendendo à regra "exatamente um admin secundário".
 */
export async function createStaff(
  emailRaw: string,
  password: string,
  replaceEmail?: string | null,
) {
  const email = normalizeEmail(emailRaw);
  if (!email) return { error: "E-mail inválido." };
  if (!validPassword(password))
    return { error: "A senha precisa ter pelo menos 6 caracteres." };

  const [ownerRow] = await db
    .select({ email: admins.email })
    .from(admins)
    .where(eq(admins.role, "owner"))
    .limit(1);
  if (ownerRow && ownerRow.email === email)
    return { error: "Esse e-mail é do admin principal. Use outro para a equipe." };

  const [existing] = await db
    .select({ email: admins.email, role: admins.role })
    .from(admins)
    .where(eq(admins.email, email))
    .limit(1);
  if (existing) return { error: "Já existe um acesso com esse e-mail." };

  const others = await db
    .select({ email: admins.email })
    .from(admins)
    .where(eq(admins.role, "staff"));
  const placeholder = others.length > 0;

  let removed: string | null = null;
  if (placeholder) {
    const replace = normalizeEmail(replaceEmail ?? "");
    const current = others[0]!.email;
    if (replace !== current)
      return {
        error:
          "Já existe um acesso da equipe. Marque a opção de substituir o acesso atual para trocar o colaborador.",
      };
    removed = current;
  }

  await db.transaction(async (tx) => {
    if (removed) await tx.delete(admins).where(eq(admins.email, removed));
    await tx.insert(admins).values({
      email,
      passwordHash: hashPassword(password),
      role: "staff",
    });
  });

  return { ok: true };
}

/** Remove um acesso da equipe. Nunca remove o owner nem a si mesmo. */
export async function removeStaff(emailRaw: string, actor: AdminUser) {
  const email = normalizeEmail(emailRaw);
  if (!email) return { error: "E-mail inválido." };
  if (email === actor.email) return { error: "Você não pode remover o próprio acesso." };

  const [target] = await db
    .select({ email: admins.email, role: admins.role })
    .from(admins)
    .where(eq(admins.email, email))
    .limit(1);
  if (!target) return { error: "Acesso não encontrado." };
  if (target.role !== "staff")
    return { error: "O admin principal não pode ser removido por aqui." };

  await db.delete(admins).where(eq(admins.email, email));
  return { ok: true };
}

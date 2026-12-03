import { getAdminUser, isOwner } from "@/lib/auth";
import { verifyCsrf } from "@/lib/csrf";
import { redirectTo, redirectWithError, redirectWithSuccess } from "@/lib/adminUrl";
import { isSameOriginRequest } from "@/lib/http";
import { createStaff, removeStaff } from "@/lib/team";

export const dynamic = "force-dynamic";

const PATH = "/admin/equipe";

/**
 * Gestão do admin secundário — exclusiva do owner.
 *
 * Não existe mais troca/redefinição de senha pelo site: senhas vivem apenas
 * nas variáveis de ambiente do servidor (Railway). Para trocar a senha, o
 * owner atualiza ADMIN_PASSWORD/STAFF_PASSWORD e reinicia o serviço.
 */
export async function POST(req: Request) {
  const user = await getAdminUser();
  if (!user) return redirectTo(req, "/admin/login");
  // A equipe não tem nada a fazer aqui: manda de volta para os produtos.
  if (!isOwner(user))
    return redirectWithError(
      req,
      "/admin/produtos",
      "A gestão de equipe é exclusiva do admin principal.",
    );
  if (!isSameOriginRequest(req)) return redirectWithError(req, PATH, "Origem não permitida.");

  const fd = await req.formData().catch(() => null);
  if (!fd) return redirectWithError(req, PATH, "Requisição inválida.");
  if (!(await verifyCsrf(req, fd)))
    return redirectWithError(
      req,
      PATH,
      "Não foi possível confirmar a operação. Atualize a página e tente novamente.",
    );

  const intent = String(fd.get("intent") ?? "");
  const email = String(fd.get("email") ?? "");
  const password = String(fd.get("password") ?? "");

  let result: { error?: string; ok?: boolean };
  let okMsg: string;

  if (intent === "create") {
    result = await createStaff(email, password, String(fd.get("replaceEmail") ?? ""));
    okMsg = "Acesso da equipe criado.";
  } else if (intent === "remove") {
    result = await removeStaff(email, user);
    okMsg = "Acesso removido.";
  } else if (intent === "change_password" || intent === "reset") {
    return redirectWithError(
      req,
      PATH,
      "Senhas são definidas apenas nas variáveis de ambiente do servidor (ADMIN_PASSWORD / STAFF_PASSWORD).",
    );
  } else {
    return redirectWithError(req, PATH, "Ação inválida.");
  }

  if (result.error) return redirectWithError(req, PATH, result.error);
  return redirectWithSuccess(req, PATH, okMsg);
}

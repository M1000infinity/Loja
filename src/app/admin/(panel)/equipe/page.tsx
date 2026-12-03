import Link from "next/link";
import { redirect } from "next/navigation";
import { requireAdmin, isOwner } from "@/lib/auth";
import { getCsrfToken } from "@/lib/csrf";
import { listAdmins } from "@/lib/team";

export const dynamic = "force-dynamic";

export default async function AdminTeam({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; ok?: string }>;
}) {
  const user = await requireAdmin();
  const owner = isOwner(user);
  // A gestão da equipe é exclusiva do admin principal.
  if (!owner) redirect("/admin/produtos");
  const { error, ok } = await searchParams;
  const csrf = await getCsrfToken();
  const admins = await listAdmins();
  const staff = admins.filter((a) => a.role === "staff");
  const hasStaff = staff.length > 0;

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold">Equipe</h1>
        <p className="text-sm text-neutral-500">
          A loja tem um único acesso de equipe: cadastrar produtos com fotos e ver as vendas.
        </p>
      </div>

      {error && (
        <p className="rounded-lg border border-red-900 p-3 text-sm text-red-400">{error}</p>
      )}
      {ok && (
        <p className="rounded-lg border border-neon/40 bg-neon/5 p-3 text-sm text-neon">{ok}</p>
      )}

      <section className="space-y-3 rounded-xl border border-line bg-surface p-5">
        <h2 className="font-semibold">Como funciona o acesso</h2>
        <ul className="list-disc space-y-1 pl-5 text-sm text-neutral-400">
          <li>
            A equipe vê apenas <b className="text-white">Produtos</b> e{" "}
            <b className="text-white">Vendas</b>.
          </li>
          <li>
            Pode cadastrar produtos e enviar fotos. O produto entra{" "}
            <b className="text-white">despublicado</b> e só aparece na loja quando você publica.
          </li>
          <li>Não altera produtos existentes, não exclui, não muda o status das vendas e não acessa banners, categorias, avisos ou configurações.</li>
          <li>
            Senhas <b className="text-white">não são alteradas pelo site</b>. Elas ficam apenas nas
            variáveis de ambiente do servidor (Railway): <code>ADMIN_PASSWORD</code> e{" "}
            <code>STAFF_PASSWORD</code>. Depois de alterar, o serviço precisa ser reiniciado.
          </li>
        </ul>
      </section>

      <section className="space-y-5 rounded-xl border border-line bg-surface p-5">
        <div>
          <h2 className="font-semibold">{hasStaff ? "Substituir acesso da equipe" : "Criar acesso da equipe"}</h2>
          <p className="mt-1 text-xs text-neutral-500">
            {hasStaff
              ? "Já existe um acesso de equipe. Criar um novo substitui o atual (o colaborador anterior perde o acesso na hora)."
              : "O acesso criado aqui é o único admin secundário da loja."}
          </p>
        </div>
        <form
          method="post"
          action="/api/admin/equipe"
          className="grid gap-3 sm:grid-cols-[1fr_1fr_auto]"
        >
          <input type="hidden" name="csrf" value={csrf} />
          <input type="hidden" name="intent" value="create" />
          {hasStaff && <input type="hidden" name="replaceEmail" value={staff[0]!.email} />}
          <input
            name="email"
            type="email"
            required
            placeholder="E-mail do colaborador"
            className="input"
          />
          <input
            name="password"
            type="password"
            required
            minLength={6}
            autoComplete="new-password"
            placeholder="Senha inicial (mín. 6 caracteres)"
            className="input"
          />
          <button className="btn">{hasStaff ? "Substituir acesso" : "Criar acesso"}</button>
        </form>
      </section>

      <section className="space-y-4">
        <h2 className="font-semibold">Acessos</h2>
        <div className="overflow-x-auto rounded-xl border border-line">
          <table className="w-full text-left text-sm">
            <thead className="bg-surface text-neutral-400">
              <tr>
                <th className="p-3">E-mail</th>
                <th className="p-3">Permissão</th>
                <th className="p-3" />
              </tr>
            </thead>
            <tbody>
              {admins.map((a) => (
                <tr key={a.email} className="border-t border-line">
                  <td className="p-3">{a.email}</td>
                  <td className="p-3 text-neutral-400">
                    {a.role === "owner" ? "Admin principal (acesso total)" : "Equipe · produtos e vendas"}
                  </td>
                  <td className="p-3 text-right">
                    {a.role === "staff" ? (
                      <form method="post" action="/api/admin/equipe">
                        <input type="hidden" name="csrf" value={csrf} />
                        <input type="hidden" name="intent" value="remove" />
                        <input type="hidden" name="email" value={a.email} />
                        <button className="btn btn-danger !px-3 !py-1.5">Remover</button>
                      </form>
                    ) : (
                      <span className="text-xs text-neutral-600">senha via servidor</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-xs text-neutral-500">
          Para trocar a senha do admin principal: altere <code>ADMIN_PASSWORD</code> no painel da
          Railway e reinicie o serviço. O hash é atualizado automaticamente no próximo boot.
        </p>
      </section>

      <p className="text-sm">
        <Link href="/admin" className="text-neutral-400 hover:text-neon">
          ← Voltar ao painel
        </Link>
      </p>
    </div>
  );
}

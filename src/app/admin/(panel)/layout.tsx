import Link from "next/link";
import type { ReactNode } from "react";
import { requireAdmin } from "@/lib/auth";
import { getCsrfToken } from "@/lib/csrf";

export const dynamic = "force-dynamic";

const OWNER_LINKS = [
  ["/admin", "Painel"],
  ["/admin/produtos", "Produtos"],
  ["/admin/banners", "Banners"],
  ["/admin/categorias", "Categorias"],
  ["/admin/reservas", "Vendas"],
  ["/admin/metricas", "Métricas"],
  ["/admin/cupons", "Cupons"],
  ["/admin/indicacoes", "Indicações"],
  ["/admin/avisos", "Avisos"],
  ["/admin/notificacoes", "Notificações"],
  ["/admin/comentarios", "Avaliações"],
  ["/admin/equipe", "Equipe"],
  ["/admin/configuracoes", "Configurações"],
] as const;

const STAFF_LINKS = [
  ["/admin/produtos", "Produtos"],
  ["/admin/reservas", "Vendas"],
  ["/admin/metricas", "Métricas"],
  ["/admin/cupons", "Cupons"],
] as const;

export default async function PanelLayout({ children }: { children: ReactNode }) {
  const user = await requireAdmin();
  const csrf = await getCsrfToken();
  const isOwner = user.role === "owner";
  const links = isOwner ? OWNER_LINKS : STAFF_LINKS;

  return (
    <div className="min-h-screen">
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3 text-sm">
          <span className="font-display font-bold">
            Admin<span className="text-neon">.</span>
          </span>
          {links.map(([href, label]) => (
            <Link key={href} href={href} className="text-neutral-300 hover:text-neon">
              {label}
            </Link>
          ))}
          <Link href="/" className="text-neutral-500 hover:text-neon">
            Ver loja
          </Link>
          <span className="ml-auto flex items-center gap-2 text-xs text-neutral-500">
            <span
              className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
                isOwner
                  ? "bg-neon/15 text-neon"
                  : "bg-amber-400/15 text-amber-300"
              }`}
            >
              {isOwner ? "Principal" : "Equipe"}
            </span>
            {user.email}
          </span>
          <form method="post" action="/api/admin/logout">
            <input type="hidden" name="csrf" value={csrf} />
            <button className="cursor-pointer text-neutral-300 hover:text-red-400">
              Sair
            </button>
          </form>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-8">{children}</main>
    </div>
  );
}
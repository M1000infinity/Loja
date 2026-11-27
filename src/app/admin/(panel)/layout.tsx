import Link from "next/link";
import type { ReactNode } from "react";
import { requireAdmin } from "@/lib/auth";
import { getCsrfToken } from "@/lib/csrf";

export const dynamic = "force-dynamic";

const links = [
  ["/admin", "Painel"],
  ["/admin/categorias", "Categorias"],
  ["/admin/produtos", "Produtos"],
  ["/admin/reservas", "Reservas"],
  ["/admin/avisos", "Avisos"],
  ["/admin/configuracoes", "Configurações"],
] as const;

export default async function PanelLayout({ children }: { children: ReactNode }) {
  const email = await requireAdmin();
  const csrf = await getCsrfToken();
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
          <span className="ml-auto text-xs text-neutral-500">{email}</span>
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

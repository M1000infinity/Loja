import type { ReactNode } from "react";

/** Remonta a cada navegação: fade de entrada de página (CSS, sem flash). */
export default function ShopTemplate({ children }: { children: ReactNode }) {
  return <div className="animate-page-in">{children}</div>;
}

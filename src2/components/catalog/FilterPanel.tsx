"use client";

import { useState, type ReactNode } from "react";
import { SlidersHorizontal } from "lucide-react";

/** Em telas pequenas os filtros ficam recolhidos atrás de um botão. */
export default function FilterPanel({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <aside className="lg:sticky lg:top-32 lg:self-start">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="btn btn-ghost w-full lg:hidden"
      >
        <SlidersHorizontal size={16} /> {open ? "Ocultar filtros" : "Filtros"}
      </button>
      <div className={`${open ? "mt-4 block" : "hidden"} lg:block`}>{children}</div>
    </aside>
  );
}

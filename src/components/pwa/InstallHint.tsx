"use client";

import { useState } from "react";
import { Share, X } from "lucide-react";

const STORAGE_KEY = "install-hint-dismissed-v1";

function isIos() {
  const ua = navigator.userAgent;
  // iPadOS 13+ se apresenta como Mac; o touch é o diferencial.
  const iPadOS = /Macintosh/.test(ua) && "ontouchend" in document;
  return /iPad|iPhone|iPod/.test(ua) || iPadOS;
}

function isStandalone() {
  const nav = navigator as Navigator & { standalone?: boolean };
  return (
    window.matchMedia("(display-mode: standalone)").matches || nav.standalone === true
  );
}

/**
 * Cartão com instruções para instalar no iPhone:
 * Compartilhar → Adicionar à Tela de Início.
 *
 * Aparece apenas no Safari/iOS fora do modo instalado, e pode ser dispensado
 * (lembrado em localStorage). Android não é alvo deste fluxo.
 */
function shouldOfferInstall(): boolean {
  try {
    if (typeof window === "undefined") return false;
    if (!isIos() || isStandalone()) return false;
    if (localStorage.getItem(STORAGE_KEY) === "1") return false;
    // Não aparece em navegadores de app (Instagram/WhatsApp usam webview
    // sem o menu Compartilhar do Safari).
    if (!/Safari/.test(navigator.userAgent)) return false;
    if (/CriOS|FxiOS|EdgiOS/.test(navigator.userAgent)) return false;
    return true;
  } catch {
    // Modo privado sem localStorage: não mostra.
    return false;
  }
}

export default function InstallHint() {
  // Derivação preguiçosa no cliente: sem effect, sem render em cascata.
  const [visible, setVisible] = useState(shouldOfferInstall);

  if (!visible) return null;

  return (
    <aside
      aria-label="Instalar o site no iPhone"
      className="fixed inset-x-3 bottom-4 z-40 mx-auto max-w-md rounded-2xl border border-line bg-surface/95 p-4 text-sm shadow-2xl backdrop-blur"
    >
      <button
        type="button"
        onClick={() => {
          try {
            localStorage.setItem(STORAGE_KEY, "1");
          } catch {
            /* ignore */
          }
          setVisible(false);
        }}
        aria-label="Fechar"
        className="absolute right-2 top-2 cursor-pointer rounded p-1 text-neutral-400 hover:text-white"
      >
        <X size={16} />
      </button>
      <div className="flex gap-3 pr-6">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-line bg-background">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/icons/apple-touch-icon.png" alt="" className="h-9 w-9 rounded-lg" />
        </span>
        <div>
          <p className="font-semibold text-white">Adicione à Tela de Início</p>
          <p className="mt-1 text-xs leading-relaxed text-neutral-400">
            Toque em{" "}
            <span className="inline-flex items-center gap-1 text-neon">
              <Share size={13} /> Compartilhar
            </span>{" "}
            na barra do Safari e depois em{" "}
            <b className="text-white">Adicionar à Tela de Início</b>. O site abre como um app, com
            o ícone da loja.
          </p>
        </div>
      </div>
    </aside>
  );
}

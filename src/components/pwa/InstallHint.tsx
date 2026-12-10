"use client";

import { useEffect, useState } from "react";
import { Share, X, Download, MoreVertical } from "lucide-react";
import { usePathname } from "next/navigation";

const STORAGE_KEY = "install-hint-dismissed-v2";
type InstallPrompt = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };

function isStandalone() {
  const nav = navigator as Navigator & { standalone?: boolean };
  return window.matchMedia("(display-mode: standalone)").matches || nav.standalone === true;
}
function isIos() {
  const ua = navigator.userAgent;
  return /iPad|iPhone|iPod/.test(ua) || (/Macintosh/.test(ua) && "ontouchend" in document);
}

/** Dicas de instalação no Safari (iOS) e instalação nativa via Chromium (Android). */
export default function InstallHint() {
  const pathname = usePathname();
  const [platform, setPlatform] = useState<"ios" | "android" | "">("");
  const [promptEvent, setPromptEvent] = useState<InstallPrompt | null>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (isStandalone() || pathname.startsWith("/reserva")) return;
    try { if (localStorage.getItem(STORAGE_KEY) === "1") return; } catch { return; }
    const ios = isIos();
    const android = /Android/i.test(navigator.userAgent);
    if (ios) {
      // No iPhone/iPad, a instalação só está disponível pelo menu Compartilhar do Safari.
      if (/Safari/.test(navigator.userAgent) && !/CriOS|FxiOS|EdgiOS/.test(navigator.userAgent)) {
        window.setTimeout(() => { setPlatform("ios"); setVisible(true); }, 0);
      }
    } else if (android) {
      window.setTimeout(() => { setPlatform("android"); setVisible(true); }, 0);
    }

    const onPrompt = (event: Event) => {
      event.preventDefault();
      setPromptEvent(event as InstallPrompt);
      setPlatform("android");
      setVisible(true);
    };
    const onInstalled = () => { setVisible(false); setPromptEvent(null); };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, [pathname]);

  function dismiss() {
    try { localStorage.setItem(STORAGE_KEY, "1"); } catch { /* armazenamento opcional */ }
    setVisible(false);
  }
  async function install() {
    if (!promptEvent) return;
    await promptEvent.prompt();
    const result = await promptEvent.userChoice;
    setPromptEvent(null);
    if (result.outcome === "accepted") setVisible(false);
  }

  if (!visible || !platform) return null;
  return (
    <aside aria-label="Instalar aplicativo" className="fixed inset-x-3 bottom-[calc(env(safe-area-inset-bottom)+0.75rem)] z-40 mx-auto max-w-md rounded-2xl border border-line bg-surface/95 p-4 text-sm shadow-2xl backdrop-blur">
      <button type="button" onClick={dismiss} aria-label="Fechar" className="absolute right-2 top-2 flex min-h-11 min-w-11 items-center justify-center rounded-xl text-neutral-400 hover:text-white">
        <X size={18} />
      </button>
      <div className="flex items-start gap-3 pr-8">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-line bg-background">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/icone?size=192" alt="" className="h-9 w-9 rounded-lg" />
        </span>
        <div>
          <p className="font-semibold text-white">Adicione a loja à tela inicial</p>
          {platform === "ios" ? (
            <p className="mt-1 text-xs leading-relaxed text-neutral-400">No Safari, toque em <span className="inline-flex items-center gap-1 text-neon"><Share size={13} /> Compartilhar</span> e escolha <b className="text-white">Adicionar à Tela de Início</b>.</p>
          ) : (
            <p className="mt-1 text-xs leading-relaxed text-neutral-400">Instale como aplicativo para abrir a loja direto da tela inicial do Android.</p>
          )}
        </div>
      </div>
      {platform === "android" && (promptEvent ? (
        <button type="button" onClick={install} className="btn mt-3 w-full"><Download size={16} /> Instalar aplicativo</button>
      ) : (
        <p className="mt-3 flex items-start gap-2 rounded-xl border border-line bg-background p-3 text-xs leading-relaxed text-neutral-400"><MoreVertical size={15} className="mt-0.5 shrink-0 text-neon" />No Chrome, abra o menu ⋮ e toque em <b className="text-white">Instalar app</b> ou <b className="text-white">Adicionar à tela inicial</b>.</p>
      ))}
    </aside>
  );
}

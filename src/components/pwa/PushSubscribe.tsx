"use client";

import { useEffect, useState } from "react";
import { Bell, BellRing, LoaderCircle, ShieldCheck } from "lucide-react";

type PushConfig = { enabled: boolean; publicKey: string | null };
function applicationKey(key: string) {
  const padded = `${key}${"=".repeat((4 - (key.length % 4)) % 4)}`;
  const raw = atob(padded.replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (character) => character.charCodeAt(0));
}

/** The browser is asked for permission only after an explicit button tap. */
export default function PushSubscribe() {
  const [config, setConfig] = useState<PushConfig | null>(null);
  const [status, setStatus] = useState<"idle" | "loading" | "subscribed" | "working" | "error">("loading");
  const [message, setMessage] = useState("");

  useEffect(() => {
    let active = true;
    fetch("/api/push/config", { cache: "no-store" }).then((response) => response.json()).then(async (data: PushConfig) => {
      if (!active) return;
      setConfig(data);
      if (!data.enabled || !window.isSecureContext || !("serviceWorker" in navigator) || !("PushManager" in window)) { setStatus("idle"); return; }
      try {
        const registration = await navigator.serviceWorker.getRegistration("/");
        const subscription = await registration?.pushManager.getSubscription();
        if (active) setStatus(subscription ? "subscribed" : "idle");
      } catch { if (active) setStatus("idle"); }
    }).catch(() => { if (active) setStatus("idle"); });
    return () => { active = false; };
  }, []);

  async function subscribe() {
    if (!config?.enabled || !config.publicKey) return;
    setStatus("working"); setMessage("");
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") { setStatus("error"); setMessage(permission === "denied" ? "As notificações foram bloqueadas no navegador. Você pode liberar nas configurações do aparelho." : "Permissão não concedida."); return; }
      const registration = await navigator.serviceWorker.register("/sw.js", { scope: "/" });
      const subscription = await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: applicationKey(config.publicKey) as BufferSource });
      const response = await fetch("/api/push/subscribe", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ subscription: subscription.toJSON() }) });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Não foi possível ativar as notificações.");
      setStatus("subscribed"); setMessage("Pronto! Você receberá os avisos da loja neste aparelho.");
    } catch (error) { setStatus("error"); setMessage((error as Error).message || "Não foi possível ativar as notificações."); }
  }

  if (!config?.enabled || status === "loading") return null;
  return <div className="push-subscribe-card flex flex-col gap-3 rounded-2xl border border-line bg-background/70 p-4 sm:flex-row sm:items-center sm:justify-between">
    <div className="flex items-start gap-3"><span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-neon/20 bg-neon/10 text-neon">{status === "subscribed" ? <BellRing size={18} /> : <Bell size={18} />}</span><div><p className="text-sm font-semibold text-neutral-100">Novidades direto no seu aparelho</p><p className="mt-1 max-w-md text-xs leading-relaxed text-neutral-500">Receba avisos de novidades, ofertas e reposições. Você escolhe se quer ativar.</p>{message && <p role="status" className={`mt-2 text-xs ${status === "error" ? "text-amber-300" : "text-emerald-300"}`}>{message}</p>}</div></div>
    {status === "subscribed" ? <span className="inline-flex min-h-11 items-center gap-2 text-xs font-semibold text-emerald-300"><ShieldCheck size={16} /> Ativadas</span> : <button type="button" onClick={subscribe} disabled={status === "working"} className="btn min-h-11 shrink-0 !px-4 !py-2.5 text-xs">{status === "working" ? <><LoaderCircle className="animate-spin" size={15} /> Ativando…</> : <><Bell size={15} /> Ativar notificações</>}</button>}
  </div>;
}

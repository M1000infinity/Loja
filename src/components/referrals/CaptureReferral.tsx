"use client";
import { useEffect } from "react";
export default function CaptureReferral({ code }: { code: string }) {
  useEffect(() => { try { localStorage.setItem("loja-referral-attribution-v1", code); } catch { /* local storage opcional */ } }, [code]);
  return <p role="status" className="mt-5 rounded-xl border border-emerald-400/20 bg-emerald-400/5 p-3 text-sm text-emerald-200">Convite aplicado a este navegador. A indicação será associada quando sua compra for confirmada.</p>;
}

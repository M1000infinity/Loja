"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/** Atualiza a página enquanto o pagamento automático ainda está pendente. */
export default function AutoRefresh({ enabled }: { enabled: boolean }) {
  const router = useRouter();
  useEffect(() => {
    if (!enabled) return;
    const interval = setInterval(() => router.refresh(), 5000);
    const stop = setTimeout(() => clearInterval(interval), 15 * 60 * 1000);
    return () => {
      clearInterval(interval);
      clearTimeout(stop);
    };
  }, [enabled, router]);
  return null;
}

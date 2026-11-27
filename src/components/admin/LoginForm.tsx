"use client";

import { useState } from "react";
import { Lock } from "lucide-react";

export default function LoginForm() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setPending(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Erro ao entrar.");

      const sess = await fetch("/api/admin/session", {
        credentials: "same-origin",
        cache: "no-store",
      })
        .then((r) => r.json())
        .catch(() => ({ authenticated: false }));

      if (sess?.authenticated) {
        window.location.assign("/admin");
        return;
      }

      if (data.token) {
        window.location.assign(`/admin?_auth=${encodeURIComponent(data.token)}`);
        return;
      }

      try {
        if (window.top && window.top !== window.self) {
          window.top.location.assign("/admin");
          return;
        }
      } catch {
        /* origem cruzada: navega normalmente */
      }
      window.location.assign("/admin");
    } catch (err) {
      setError((err as Error).message);
      setPending(false);
    }
  }

  return (
    <form
      onSubmit={submit}
      className="w-full max-w-sm space-y-4 rounded-2xl border border-line bg-surface p-8"
    >
      <div className="flex items-center gap-2.5">
        <span className="flex h-9 w-9 items-center justify-center rounded-lg border border-line bg-background text-neon">
          <Lock size={16} />
        </span>
        <h1 className="text-xl font-bold">Painel</h1>
      </div>

      <input
        type="email"
        placeholder="E-mail"
        required
        autoComplete="email"
        className="input"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
      />
      <input
        type="password"
        placeholder="Senha"
        required
        autoComplete="current-password"
        className="input"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
      />

      {error && <p className="text-sm text-red-400">{error}</p>}

      <button className="btn w-full" disabled={pending}>
        {pending ? "Entrando..." : "Entrar"}
      </button>
    </form>
  );
}

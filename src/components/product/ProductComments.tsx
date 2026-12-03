"use client";

import { useState } from "react";
import { MessageSquareText, Send } from "lucide-react";
import RatingInput from "@/components/reviews/RatingInput";
import Stars from "@/components/reviews/Stars";

type Comment = {
  id: string;
  authorName: string;
  content: string;
  rating: number | null;
  createdAt: string;
};

export default function ProductComments({
  productId,
  comments,
  average,
  count,
}: {
  productId: string;
  comments: Comment[];
  average: number;
  count: number;
}) {
  const [name, setName] = useState("");
  const [content, setContent] = useState("");
  const [rating, setRating] = useState(0);
  const [website, setWebsite] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (rating < 1) {
      setMessage({ ok: false, text: "Escolha uma nota de 1 a 5 estrelas." });
      return;
    }
    setBusy(true);
    setMessage(null);
    try {
      const res = await fetch("/api/comentarios", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId, authorName: name, content, rating, website }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Não foi possível enviar.");
      setName("");
      setContent("");
      setRating(0);
      setMessage({
        ok: true,
        text:
          data.message ||
          "Avaliação enviada! Ela aparece após a aprovação da loja.",
      });
    } catch (err) {
      setMessage({ ok: false, text: (err as Error).message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <MessageSquareText size={20} className="text-neon" />
          <h2 className="font-display text-xl font-semibold">
            Avaliações {count > 0 && `(${count})`}
          </h2>
        </div>
        {count > 0 && (
          <div className="flex items-center gap-2">
            <Stars value={average} size={17} />
            <span className="text-sm text-neutral-400">
              {average.toFixed(1).replace(".", ",")} de 5
            </span>
          </div>
        )}
      </div>

      <form
        onSubmit={submit}
        className="space-y-3 rounded-2xl border border-line bg-surface p-5"
      >
        <p className="text-sm text-neutral-400">
          Comprou ou quer deixar uma opinião? Sua avaliação aparece depois que a loja
          aprovar.
        </p>
        <RatingInput value={rating} onChange={setRating} />
        <input
          className="input"
          placeholder="Seu nome"
          maxLength={60}
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
        />
        <textarea
          className="input"
          rows={3}
          maxLength={1000}
          placeholder="Conte o que achou do produto"
          value={content}
          onChange={(e) => setContent(e.target.value)}
          required
        />
        <input
          type="text"
          tabIndex={-1}
          autoComplete="off"
          aria-hidden="true"
          className="hidden"
          value={website}
          onChange={(e) => setWebsite(e.target.value)}
        />
        {message && (
          <p className={`text-sm ${message.ok ? "text-neon" : "text-red-400"}`}>
            {message.text}
          </p>
        )}
        <button className="btn" disabled={busy}>
          <Send size={15} />
          {busy ? "Enviando…" : "Enviar avaliação"}
        </button>
      </form>

      {comments.length === 0 ? (
        <p className="text-sm text-neutral-500">
          Ainda não há avaliações publicadas para este produto.
        </p>
      ) : (
        <ul className="space-y-3">
          {comments.map((c) => (
            <li key={c.id} className="rounded-2xl border border-line bg-surface p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="font-semibold">{c.authorName}</p>
                  {c.rating ? <Stars value={c.rating} size={13} /> : null}
                </div>
                <time className="text-xs text-neutral-500">
                  {new Date(c.createdAt).toLocaleDateString("pt-BR")}
                </time>
              </div>
              <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-neutral-300">
                {c.content}
              </p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

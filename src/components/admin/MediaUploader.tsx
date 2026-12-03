"use client";

import { useRef, useState } from "react";
import { ImagePlus, Loader2, Trash2, Video } from "lucide-react";

type Props = {
  csrf: string;
  /** URLs já salvas. */
  initial: string[];
  /** Nome do campo de formulário. Se omitido, o valor não é enviado com o form. */
  name?: string;
  /** Tipo aceito no envio. */
  accept?: "image" | "video";
  label: string;
  hint?: string;
  /** Permite mais de um arquivo. */
  multiple?: boolean;
  /** Disparado a cada mudança (usado pelo banner para espelhar a imagem). */
  onChange?: (urls: string[]) => void;
};

type Item = { url: string };

export default function MediaUploader({
  csrf,
  initial,
  name,
  accept = "image",
  label,
  hint,
  multiple = true,
  onChange,
}: Props) {
  const [items, setItems] = useState<Item[]>(initial.filter(Boolean).map((url) => ({ url })));
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState("");
  const [error, setError] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  function update(next: Item[]) {
    setItems(next);
    onChange?.(next.map((i) => i.url));
  }

  async function upload(files: FileList | null) {
    if (!files || files.length === 0) return;
    setBusy(true);
    setError("");
    const list = Array.from(files);
    let next = items;
    for (let i = 0; i < list.length; i++) {
      const file = list[i]!;
      setProgress(list.length > 1 ? `Enviando ${i + 1} de ${list.length}…` : `Enviando ${file.name}…`);
      try {
        const fd = new FormData();
        fd.append("csrf", csrf);
        fd.append("kind", accept);
        fd.append("file", file);
        const res = await fetch("/api/admin/upload", {
          method: "POST",
          body: fd,
          credentials: "same-origin",
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || "Falha no envio.");
        const item = { url: String(data.url) };
        next = multiple ? [...next, item] : [item];
        update(next);
      } catch (err) {
        setError((err as Error).message);
      }
    }
    setBusy(false);
    setProgress("");
    if (inputRef.current) inputRef.current.value = "";
  }

  function remove(url: string) {
    update(items.filter((i) => i.url !== url));
  }

  const value = items.map((i) => i.url).join("\n");
  const isVideo = accept === "video";

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-sm text-neutral-400">{label}</span>
        <label
          className={`btn btn-ghost !px-3 !py-1.5 text-xs ${
            busy ? "pointer-events-none opacity-60" : "cursor-pointer"
          }`}
        >
          {busy ? (
            <Loader2 size={14} className="animate-spin" />
          ) : isVideo ? (
            <Video size={14} />
          ) : (
            <ImagePlus size={14} />
          )}
          {busy ? "Enviando…" : "Enviar do aparelho"}
          <input
            ref={inputRef}
            type="file"
            accept={isVideo ? "video/*" : "image/*"}
            multiple={multiple}
            className="hidden"
            disabled={busy}
            onChange={(e) => upload(e.target.files)}
          />
        </label>
      </div>

      {hint && <p className="text-xs text-neutral-500">{hint}</p>}
      {progress && <p className="text-xs text-neon">{progress}</p>}
      {error && <p className="text-xs text-red-400">{error}</p>}

      {name && <input type="hidden" name={name} value={value} />}

      {items.length > 0 && (
        <ul className="grid grid-cols-3 gap-2 sm:grid-cols-5">
          {items.map((item) => (
            <li
              key={item.url}
              className="group relative aspect-square overflow-hidden rounded-lg border border-line bg-background"
            >
              {isVideo ? (
                <video
                  src={item.url}
                  className="h-full w-full object-cover"
                  muted
                  playsInline
                  preload="metadata"
                />
              ) : (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={item.url} alt="" className="h-full w-full object-cover" />
              )}
              <button
                type="button"
                onClick={() => remove(item.url)}
                className="absolute right-1 top-1 cursor-pointer rounded bg-black/70 p-1 text-red-300 opacity-100 transition-opacity sm:opacity-0 sm:group-hover:opacity-100"
                aria-label="Remover"
              >
                <Trash2 size={12} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

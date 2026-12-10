"use client";

import { useState } from "react";
import MediaUploader from "@/components/admin/MediaUploader";

export default function PwaIconForm({ csrf, initial }: { csrf: string; initial: string }) {
  const [image, setImage] = useState(initial);
  return (
    <form method="post" action="/api/admin/pwa-icon" className="space-y-4 rounded-xl border border-line bg-surface p-5">
      <input type="hidden" name="csrf" value={csrf} />
      <input type="hidden" name="imageUrl" value={image} />
      <div>
        <h2 className="font-semibold text-white">Ícone do aplicativo</h2>
        <p className="mt-1 text-sm text-neutral-400">
          Envie uma imagem quadrada (PNG, JPG ou WEBP). Ela será usada como ícone Android/PWA e no atalho da tela inicial do iPhone.
        </p>
      </div>
      <MediaUploader csrf={csrf} initial={initial ? [initial] : []} multiple={false} label="Imagem do ícone" hint="Use imagem quadrada, com a marca centralizada e margem para o recorte circular do Android. Até 8 MB." onChange={(urls) => setImage(urls[0] ?? "")} />
      {image && <div className="flex items-center gap-3 text-xs text-neutral-400"><span role="img" aria-label="Prévia do ícone selecionado" style={{ backgroundImage: `url(${image})` }} className="h-16 w-16 rounded-2xl border border-line bg-cover bg-center" />Prévia da imagem selecionada.</div>}
      <p className="text-xs leading-relaxed text-amber-200/80">Depois de salvar, navegadores poderão atualizar o manifesto. O ícone de um app que já foi instalado pode depender do Android/iOS; talvez seja necessário remover e instalar o atalho novamente.</p>
      <button className="btn" disabled={image === initial}>Salvar ícone</button>
      {initial && <button type="button" className="btn btn-ghost ml-2" onClick={() => setImage("")}>Usar ícone padrão</button>}
    </form>
  );
}

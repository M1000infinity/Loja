"use client";

import { useState } from "react";
import MediaUploader from "@/components/admin/MediaUploader";

type Props = {
  csrf: string;
  banner?: {
    id: string;
    title: string;
    subtitle: string | null;
    imageUrl: string;
    ctaLabel: string | null;
    ctaHref: string | null;
    displayOrder: number;
    isActive: boolean;
  };
};

export default function BannerForm({ csrf, banner }: Props) {
  const [image, setImage] = useState(banner?.imageUrl ?? "");

  return (
    <form
      method="post"
      action="/api/admin/banners"
      className="grid gap-4 rounded-xl border border-line bg-surface p-5 sm:grid-cols-2"
    >
      <h2 className="font-semibold sm:col-span-2">
        {banner ? "Editar banner" : "Novo banner"}
      </h2>
      <input type="hidden" name="csrf" value={csrf} />
      <input type="hidden" name="intent" value="save" />
      {banner && <input type="hidden" name="id" value={banner.id} />}
      <input type="hidden" name="imageUrl" value={image} />

      <label className="block text-sm sm:col-span-2">
        <span className="mb-1 block text-neutral-400">Título (obrigatório)</span>
        <input
          name="title"
          required
          maxLength={80}
          className="input"
          defaultValue={banner?.title ?? ""}
          placeholder="Ex.: Nova coleção chegou"
        />
      </label>

      <label className="block text-sm sm:col-span-2">
        <span className="mb-1 block text-neutral-400">Texto de apoio</span>
        <input
          name="subtitle"
          maxLength={160}
          className="input"
          defaultValue={banner?.subtitle ?? ""}
          placeholder="Ex.: Reserve pelo site e receba em casa"
        />
      </label>

      <div className="rounded-xl border border-line bg-background/40 p-4 sm:col-span-2">
        <MediaUploader
          csrf={csrf}
          accept="image"
          multiple={false}
          label="Imagem do banner"
          hint="JPG, PNG ou WEBP · até 8 MB. Prefira imagem horizontal (ex.: 1600×900). Ela aparece como fundo do banner."
          initial={banner?.imageUrl ? [banner.imageUrl] : []}
          onChange={(urls) => setImage(urls[0] ?? "")}
        />
        {!image && (
          <p className="mt-2 text-xs text-amber-400">
            Envie uma imagem para poder salvar o banner.
          </p>
        )}
        {image && (
          <div className="relative mt-3 aspect-[16/7] overflow-hidden rounded-lg border border-line">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={image} alt="" className="h-full w-full object-cover" />
          </div>
        )}
      </div>

      <label className="block text-sm">
        <span className="mb-1 block text-neutral-400">Texto do botão (opcional)</span>
        <input
          name="ctaLabel"
          maxLength={40}
          className="input"
          defaultValue={banner?.ctaLabel ?? ""}
          placeholder="Ex.: Ver produtos"
        />
      </label>

      <label className="block text-sm">
        <span className="mb-1 block text-neutral-400">Link do botão (opcional)</span>
        <input
          name="ctaHref"
          maxLength={500}
          className="input"
          defaultValue={banner?.ctaHref ?? ""}
          placeholder="/categorias"
        />
      </label>

      <label className="block text-sm">
        <span className="mb-1 block text-neutral-400">Ordem no carrossel</span>
        <input
          name="displayOrder"
          type="number"
          min={0}
          max={999}
          className="input"
          defaultValue={banner?.displayOrder ?? 0}
        />
      </label>

      <label className="flex items-center gap-2 self-end text-sm">
        <input type="checkbox" name="isActive" defaultChecked={banner ? banner.isActive : true} />
        Visível na página inicial
      </label>

      <div className="flex flex-wrap gap-2 sm:col-span-2">
        <button className="btn" disabled={!image}>
          {banner ? "Salvar banner" : "Adicionar banner"}
        </button>
        {banner && (
          <a href="/admin/banners" className="btn btn-ghost">
            Cancelar edição
          </a>
        )}
      </div>
    </form>
  );
}

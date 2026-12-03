"use client";

import { useState } from "react";
import { Play } from "lucide-react";

/** Vídeo do produto: só carrega o player quando o usuário clica (leve no celular). */
export default function ProductVideo({
  src,
  name,
}: {
  src: string;
  name: string;
}) {
  const [play, setPlay] = useState(false);

  return (
    <div className="relative aspect-video overflow-hidden rounded-3xl border border-line bg-black">
      {play ? (
        <video
          src={src}
          controls
          autoPlay
          playsInline
          className="h-full w-full"
          aria-label={`Vídeo de ${name}`}
        />
      ) : (
        <button
          type="button"
          onClick={() => setPlay(true)}
          className="group flex h-full w-full cursor-pointer items-center justify-center"
          aria-label={`Assistir vídeo de ${name}`}
        >
          <video
            src={src}
            muted
            playsInline
            preload="metadata"
            className="absolute inset-0 h-full w-full object-cover opacity-70"
          />
          <span className="relative flex h-16 w-16 items-center justify-center rounded-full bg-neon text-[#1a1206] transition-transform duration-300 group-hover:scale-110">
            <Play size={26} fill="currentColor" />
          </span>
        </button>
      )}
    </div>
  );
}
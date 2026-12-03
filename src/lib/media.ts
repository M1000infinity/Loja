import { db } from "@/db";
import { media } from "@/db/schema";

/** Limites pensados para upload pelo celular. */
export const MAX_IMAGE_BYTES = 8 * 1024 * 1024; // 8 MB
export const MAX_VIDEO_BYTES = 60 * 1024 * 1024; // 60 MB

const IMAGE_SIGNATURES: { mime: string; test: (b: Buffer) => boolean }[] = [
  { mime: "image/jpeg", test: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  {
    mime: "image/png",
    test: (b) => b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
  },
  { mime: "image/gif", test: (b) => b.subarray(0, 4).toString() === "GIF8" },
  {
    mime: "image/webp",
    test: (b) => b.subarray(0, 4).toString() === "RIFF" && b.subarray(8, 12).toString() === "WEBP",
  },
  {
    mime: "image/avif",
    test: (b) => b.subarray(4, 12).toString() === "ftypavif",
  },
  {
    mime: "image/heic",
    test: (b) => ["ftypheic", "ftypheix", "ftyphevc", "ftypmif1"].includes(b.subarray(4, 12).toString()),
  },
];

const VIDEO_SIGNATURES: { mime: string; test: (b: Buffer) => boolean }[] = [
  {
    mime: "video/mp4",
    test: (b) => ["ftypisom", "ftypmp42", "ftypmp41", "ftypM4V "].some((s) => b.subarray(4, 12).toString().includes(s)),
  },
  {
    mime: "video/quicktime",
    test: (b) => b.subarray(4, 12).toString().includes("ftypqt"),
  },
  {
    mime: "video/webm",
    test: (b) => b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3,
  },
  {
    mime: "video/ogg",
    test: (b) => b.subarray(0, 4).toString() === "OggS",
  },
];

/**
 * Descobre o tipo real pelo conteúdo (magic bytes), ignorando o MIME
 * declarado pelo navegador, que é facilmente forjado.
 */
export function detectMedia(buffer: Buffer): { mime: string; kind: "image" | "video" } | null {
  for (const sig of IMAGE_SIGNATURES) if (sig.test(buffer)) return { mime: sig.mime, kind: "image" };
  for (const sig of VIDEO_SIGNATURES) if (sig.test(buffer)) {
    // "M4V " vem como "ftypM4V " mas o mime é mp4
    return { mime: sig.mime === "video/ogv" ? "video/ogg" : sig.mime, kind: "video" };
  }
  return null;
}

export function mediaUrl(id: string) {
  return `/api/media/${id}`;
}

export function humanSize(bytes: number) {
  return bytes >= 1024 * 1024
    ? `${(bytes / 1024 / 1024).toFixed(0)} MB`
    : `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

export async function saveMedia(
  file: File,
  options: { kind?: "image" | "video" } = {},
): Promise<SaveMediaResult> {
  if (file.size <= 0) return { error: "Arquivo vazio." };

  const max = options.kind === "video" ? MAX_VIDEO_BYTES : MAX_IMAGE_BYTES;
  if (options.kind && file.size > max)
    return {
      error: `Arquivo muito grande (${humanSize(file.size)}). Máximo: ${humanSize(max)}.`,
    };
  if (file.size > MAX_VIDEO_BYTES)
    return { error: `Arquivo muito grande (${humanSize(file.size)}).` };

  const buffer = Buffer.from(await file.arrayBuffer());
  const detected = detectMedia(buffer);
  if (!detected)
    return {
      error: "Formato não reconhecido. Envie imagem (JPG, PNG, WEBP) ou vídeo (MP4, WEBM).",
    };
  if (options.kind && detected.kind !== options.kind)
    return {
      error: `O arquivo enviado é um ${detected.kind === "image" ? "imagem" : "vídeo"}. Envie um ${options.kind === "image" ? "imagem" : "vídeo"}.`,
    };
  if (file.size > (detected.kind === "image" ? MAX_IMAGE_BYTES : MAX_VIDEO_BYTES))
    return {
      error: `Arquivo muito grande (${humanSize(file.size)}).`,
    };

  const [row] = await db
    .insert(media)
    .values({
      filename: file.name.replace(/[^\w.\- ]+/g, "_").slice(0, 180) || "arquivo",
      mimeType: detected.mime,
      kind: detected.kind,
      dataBase64: buffer.toString("base64"),
      sizeBytes: file.size,
    })
    .returning({ id: media.id });

  return {
    id: row.id,
    kind: detected.kind,
    url: mediaUrl(row.id),
    filename: file.name,
    size: file.size,
  };
}

export type SaveMediaResult =
  | { id: string; kind: "image" | "video"; url: string; filename: string; size: number }
  | { error: string };

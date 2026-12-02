import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { media } from "@/db/schema";

export const dynamic = "force-dynamic";

/** Somente tipos que o upload aceita. Nada de SVG/HTML servido inline. */
const SAFE_MIME = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "image/avif",
  "image/heic",
  "image/heif",
  "video/mp4",
  "video/webm",
  "video/quicktime",
  "video/ogg",
]);

/** Serve as mídias enviadas pelo painel (imagens e vídeos). */
export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id))
    return new NextResponse("Não encontrado", { status: 404 });

  const [row] = await db.select().from(media).where(eq(media.id, id)).limit(1);
  if (!row) return new NextResponse("Não encontrado", { status: 404 });

  const mime = SAFE_MIME.has(row.mimeType) ? row.mimeType : "application/octet-stream";
  const buffer = Buffer.from(row.dataBase64, "base64");

  return new NextResponse(new Uint8Array(buffer), {
    headers: {
      "Content-Type": mime,
      "Content-Length": String(buffer.length),
      "Cache-Control": "public, max-age=31536000, immutable",
      // Impede o navegador de "adivinhar" HTML/JS a partir do conteúdo.
      "X-Content-Type-Options": "nosniff",
      // Se aberto direto, o arquivo não executa nada.
      "Content-Security-Policy": "default-src 'none'; sandbox",
      "Cross-Origin-Resource-Policy": "same-site",
      "Content-Disposition": `inline; filename="${(row.filename || "arquivo")
        .replace(/[^\w.\- ]+/g, "_")
        .slice(0, 120)}"`,
    },
  });
}

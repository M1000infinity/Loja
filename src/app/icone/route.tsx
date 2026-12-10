import { ImageResponse } from "next/og";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { appSettings, media } from "@/db/schema";

/**
 * Gera os ícones do PWA/Apple dinamicamente a partir de STORE_NAME.
 *
 * Evita manter binários no repositório e deixa o ícone com a marca da loja.
 * /icone?size=180&maskable=1 → PNG quadrado, fundo opaco.
 */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const SIZES = new Set([120, 152, 167, 180, 192, 512]);

function initials(name: string) {
  const words = name
    .replace(/[^\p{L}\p{N}\s]/gu, "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 0) return "LOJA";
  if (words.length === 1) return words[0]!.slice(0, 2).toUpperCase();
  return (words[0]![0]! + words[1]![0]!).toUpperCase();
}

export async function GET(req: Request) {
  const url = new URL(req.url);
  const sizeRaw = parseInt(url.searchParams.get("size") ?? "512", 10);
  const size = SIZES.has(sizeRaw) ? sizeRaw : 512;
  const maskable = url.searchParams.get("maskable") === "1";
  const [setting] = await db.select({ value: appSettings.value }).from(appSettings)
    .where(eq(appSettings.key, "pwa_icon_url")).limit(1);
  const mediaId = setting?.value.match(/^\/api\/media\/([0-9a-f-]{36})$/i)?.[1];
  if (mediaId) {
    const [uploaded] = await db.select({ dataBase64: media.dataBase64, mimeType: media.mimeType })
      .from(media).where(eq(media.id, mediaId)).limit(1);
    if (uploaded && ["image/jpeg", "image/png", "image/webp"].includes(uploaded.mimeType)) {
      const source = `data:${uploaded.mimeType};base64,${uploaded.dataBase64}`;
      // Normaliza a imagem escolhida em PNG nos tamanhos exatos do manifesto,
      // independente do formato ou dimensões do arquivo enviado.
      return new ImageResponse(
        <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "#0b0a09" }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={source} alt="" width={Math.round(size * 0.86)} height={Math.round(size * 0.86)} style={{ objectFit: "contain" }} />
        </div>,
        { width: size, height: size, headers: { "Cache-Control": "no-store, max-age=0, must-revalidate", "Content-Type": "image/png" } },
      );
    }
  }
  // Área segura do ícone maskable: conteúdo menor para sobreviver à máscara.
  const inner = maskable ? Math.round(size * 0.6) : Math.round(size * 0.72);
  const name = (process.env.STORE_NAME ?? "Loja").trim() || "Loja";
  const text = initials(name);

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "linear-gradient(145deg, #0b0a09 0%, #15110b 55%, #1d1508 100%)",
        }}
      >
        <div
          style={{
            width: inner,
            height: inner,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            borderRadius: Math.round(inner * 0.28),
            border: `${Math.max(2, Math.round(size * 0.012))}px solid #d8a24a`,
            color: "#f0c778",
            fontSize: Math.round(inner * (text.length > 2 ? 0.34 : 0.42)),
            fontWeight: 800,
            letterSpacing: -1,
            fontFamily: "sans-serif",
          }}
        >
          {text}
        </div>
      </div>
    ),
    {
      width: size,
      height: size,
      headers: {
        "Cache-Control": "no-store, max-age=0, must-revalidate",
        "Content-Type": "image/png",
      },
    },
  );
}

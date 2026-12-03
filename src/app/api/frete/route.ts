import { jsonError, jsonNoStore } from "@/lib/security";

/** A taxa de entrega deixou de ser calculada: é combinada pelo WhatsApp. */
export async function POST() {
  return jsonNoStore(
    {
      valor_cents: 0,
      prazo_dias: 0,
      combinada: true,
      mensagem: "Entrega/retirada e taxa combinadas pelo WhatsApp.",
    },
    { status: 200 },
  );
}

export async function GET() {
  return jsonError("Use a reserva para combinar a entrega.", 405);
}

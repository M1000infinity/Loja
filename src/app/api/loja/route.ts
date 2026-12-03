import { getSettings } from "@/lib/config";
import { jsonNoStore } from "@/lib/http";

export const dynamic = "force-dynamic";

export function GET() {
  const { whatsapp } = getSettings();
  return jsonNoStore({ whatsapp });
}

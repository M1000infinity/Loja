import { jsonNoStore } from "@/lib/http";
import { pushConfiguration } from "@/lib/push";

export const dynamic = "force-dynamic";
export function GET() {
  const config = pushConfiguration();
  return jsonNoStore({ enabled: config.ready, publicKey: config.ready ? config.publicKey : null });
}

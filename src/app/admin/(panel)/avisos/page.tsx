import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { notifyRequests, products } from "@/db/schema";
import { formatDateTime } from "@/lib/format";
import { whatsappUrl } from "@/lib/config";
import { requireOwner } from "@/lib/auth";

function normalizeWhatsapp(raw: string) {
  const digits = raw.replace(/\D/g, "");
  return digits.length <= 11 ? `55${digits}` : digits;
}

export default async function AdminNotices() {
  await requireOwner();
  const list = await db
    .select({
      id: notifyRequests.id,
      whatsapp: notifyRequests.whatsapp,
      createdAt: notifyRequests.createdAt,
      product: products.name,
    })
    .from(notifyRequests)
    .leftJoin(products, eq(notifyRequests.productId, products.id))
    .orderBy(desc(notifyRequests.createdAt));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Avisos</h1>
        <p className="text-sm text-neutral-500">Pedidos de “Avise-me” de produtos esgotados.</p>
      </div>
      <div className="overflow-x-auto rounded-xl border border-line">
        <table className="w-full text-left text-sm">
          <thead className="bg-surface text-neutral-400">
            <tr>
              <th className="p-3">Produto</th>
              <th className="p-3">WhatsApp</th>
              <th className="p-3">Data</th>
            </tr>
          </thead>
          <tbody>
            {list.map((n) => (
              <tr key={n.id} className="border-t border-line">
                <td className="p-3">{n.product ?? "—"}</td>
                <td className="p-3">
                  <a
                    href={whatsappUrl(normalizeWhatsapp(n.whatsapp))}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-neon hover:underline"
                  >
                    {n.whatsapp}
                  </a>
                </td>
                <td className="p-3 text-neutral-400">{formatDateTime(n.createdAt)}</td>
              </tr>
            ))}
            {list.length === 0 && (
              <tr>
                <td colSpan={3} className="p-4 text-neutral-500">
                  Nenhum aviso.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// Testes do novo fluxo: comentários moderados e baixa de estoque.
// Rode com o app no ar: BASE=http://127.0.0.1:3000 node scripts/test-comentarios-estoque.mjs
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";

try {
  for (const line of readFileSync(new URL("../.env.local", import.meta.url), "utf8").split("\n")) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
} catch { /* sem .env.local */ }

const require = createRequire(import.meta.url);
const { Client: PgClient } = require("pg");
const BASE = process.env.BASE || "http://127.0.0.1:3000";
let pass = 0, fail = 0;
const ok = (name, cond, extra = "") => {
  if (cond) { pass++; console.log(`PASS  ${name}`); }
  else { fail++; console.log(`FAIL  ${name} ${extra}`); }
};

const pg = new PgClient({ connectionString: process.env.DATABASE_URL });
await pg.connect();

try {
  const { rows } = await pg.query(
    "select id, stock_quantity from products where is_active = true and stock_quantity > 0 limit 1",
  );
  if (!rows.length) {
    ok("existe produto com estoque", false);
  } else {
    const product = rows[0];
    const before = Number(product.stock_quantity);

    // Comentário público entra pendente.
    const commentRes = await fetch(`${BASE}/api/comentarios`, {
      method: "POST",
      headers: { "content-type": "application/json", origin: BASE },
      body: JSON.stringify({
        productId: product.id,
        authorName: "Cliente Teste",
        content: "Comentário de teste do novo fluxo.",
      }),
    });
    const commentData = await commentRes.json().catch(() => ({}));
    ok("comentário recebido", commentRes.status === 200 && commentData.ok === true, JSON.stringify(commentData));

    const { rows: comments } = await pg.query(
      "select is_approved from product_comments where product_id = $1 order by created_at desc limit 1",
      [product.id],
    );
    ok("comentário começa pendente", comments[0]?.is_approved === false);

    // Reserva sem CPF/endereço.
    const res = await fetch(`${BASE}/api/reserva`, {
      method: "POST",
      headers: { "content-type": "application/json", origin: BASE },
      body: JSON.stringify({
        name: "Cliente Estoque",
        instagram: "@cliente.estoque",
        whatsapp: "(54) 99999-0000",
        deliveryNote: "A combinar",
        paymentMethod: "pix",
        items: [{ productId: product.id, quantity: 1 }],
      }),
    });
    const data = await res.json().catch(() => ({}));
    ok("reserva sem CPF criada", res.status === 200 && !!data.reservationId, JSON.stringify(data));

    const { rows: afterRows } = await pg.query(
      "select stock_quantity from products where id = $1",
      [product.id],
    );
    ok(
      "estoque baixou uma unidade",
      Number(afterRows[0]?.stock_quantity) === before - 1,
      `antes=${before} depois=${afterRows[0]?.stock_quantity}`,
    );

    if (data.reservationId) {
      await pg.query("update reservations set status = 'cancelled' where id = $1", [data.reservationId]);
      // A rota de admin é quem repõe; o teste SQL acima apenas marca o estado.
      await pg.query("delete from reservations where id = $1", [data.reservationId]);
      // Limpeza do teste: recompõe manualmente a unidade.
      await pg.query("update products set stock_quantity = $2 where id = $1", [product.id, before]);
    }
    await pg.query("delete from product_comments where product_id = $1 and author_name = 'Cliente Teste'", [product.id]);
  }
} finally {
  await pg.end();
}

console.log(`\n${pass} passaram, ${fail} falharam`);
process.exit(fail ? 1 : 0);

// Testes de contrato do Pix automático (webhook + status da reserva).
// Roda contra o servidor em BASE (dev ou prod). Não precisa de conta Asaas:
// exercita as defesas do webhook e o endpoint de status.
//
// Uso:
//   node scripts/test-pagamentos.mjs
//   ASAAS_WEBHOOK_TOKEN=... BASE=http://127.0.0.1:3000 node scripts/test-pagamentos.mjs
import { readFileSync } from "node:fs";
// Carrega .env.local sem depender de dotenv.
try {
  for (const line of readFileSync(new URL("../.env.local", import.meta.url), "utf8").split("\n")) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
} catch { /* sem .env.local: usa o ambiente */ }

const BASE = process.env.BASE || "http://127.0.0.1:3000";
const TOKEN = process.env.ASAAS_WEBHOOK_TOKEN || "";
let pass = 0, fail = 0;
const ok = (name, cond, extra = "") => {
  if (cond) { pass++; console.log(`PASS  ${name}`); }
  else { fail++; console.log(`FAIL  ${name} ${extra}`); }
};

async function hook(body, headers = {}) {
  return fetch(`${BASE}/api/payments/webhook`, {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: JSON.stringify(body),
  });
}

const EVENT = {
  id: "evt_test_0001",
  event: "PAYMENT_CONFIRMED",
  payment: { id: "pay_test_0001", status: "CONFIRMED", externalReference: "00000000-0000-0000-0000-000000000000", value: 10 },
};

// ---------- webhook ----------
{
  const noToken = await hook(EVENT);
  const withWrong = await hook(EVENT, { "asaas-access-token": "x".repeat(40) });

  if (!TOKEN) {
    // Sem config: webhook deve se comportar como inexistente.
    ok("webhook desabilitado -> 404", noToken.status === 404, noToken.status);
    ok("token errado com pix desligado -> 404", withWrong.status === 404, withWrong.status);
  } else {
    ok("webhook sem token -> 401", noToken.status === 401, noToken.status);
    ok("webhook token errado -> 401", withWrong.status === 401, withWrong.status);

    const good = await hook(EVENT, { "asaas-access-token": TOKEN });
    ok("webhook token correto -> 200", good.status === 200, good.status);
    const dup = await hook(EVENT, { "asaas-access-token": TOKEN });
    const dupBody = await dup.json().catch(() => ({}));
    ok("evento repetido -> 200 duplicate", dup.status === 200 && dupBody.duplicate === true, JSON.stringify(dupBody));

    const noId = await hook({ event: "PAYMENT_RECEIVED" }, { "asaas-access-token": TOKEN });
    ok("payload sem id -> 400", noId.status === 400, noId.status);

    const big = await fetch(`${BASE}/api/payments/webhook`, {
      method: "POST",
      headers: { "content-type": "application/json", "asaas-access-token": TOKEN },
      body: JSON.stringify({ ...EVENT, id: "evt_big", pad: "x".repeat(300_000) }),
    });
    ok("payload gigante -> 413", big.status === 413, big.status);
  }
}

// ---------- status da reserva ----------
{
  const id = "00000000-0000-0000-0000-000000000000";
  const bad = await fetch(`${BASE}/api/reserva/nao-e-uuid/pagamento`);
  ok("status de id inválido -> 404", bad.status === 404, bad.status);
  const unauth = await fetch(`${BASE}/api/reserva/${id}/pagamento`);
  ok("status sem token da reserva -> 404", unauth.status === 404, unauth.status);
}

/**
 * Reserva pix com CPF inválido é rejeitada (só quando o pix automático está
 * ligado). Com o pix estático, CPF é opcional e a reserva passa.
 */
{
  const { createRequire } = await import("node:module");
  process.env.NODE_TLS_REJECT_UNAUTHORIZED = "0";
  const { Client: PgClient } = createRequire(import.meta.url)("/home/user/loja/node_modules/pg/lib/index.js");
  const pg = new PgClient({ connectionString: process.env.DATABASE_URL });
  await pg.connect();
  const { rows } = await pg.query("select id from products where is_active = true and stock_status <> 'sold_out' limit 1");
  await pg.end();
  if (!rows.length) {
    ok("existe produto para reservar", false);
  } else {
    const body = {
      name: "Cliente Teste", instagram: "@cliente.teste", whatsapp: "(54) 99999-0000",
      neighborhood: "Centro", address: "Rua A", number: "10", reference: "Perto da praça",
      paymentMethod: "pix", document: "111.111.111-11",
      items: [{ productId: rows[0].id, quantity: 1 }],
    };
    const res = await fetch(`${BASE}/api/reserva`, {
      method: "POST",
      headers: { "content-type": "application/json", origin: BASE },
      body: JSON.stringify(body),
    });
    if (TOKEN) {
      ok("pix automático: CPF inválido -> 400", res.status === 400, res.status);
    } else {
      ok("pix estático: CPF é opcional (reserva passa)", res.status === 200, res.status);
    }
  }
}

console.log(`\n${pass} passaram, ${fail} falharam`);
process.exit(fail ? 1 : 0);

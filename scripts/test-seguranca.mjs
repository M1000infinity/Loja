// Testes de segurança/papéis contra o servidor de desenvolvimento.
// Uso: node test-secure.mjs
import { readFileSync } from "node:fs";
// Carrega .env.local (DATABASE_URL, admins) se o ambiente não trouxer.
try {
  for (const line of readFileSync(new URL("../.env.local", import.meta.url), "utf8").split("\n")) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
} catch { /* sem .env.local */ }
const BASE = process.env.BASE || "http://127.0.0.1:3000";
let pass = 0, fail = 0;
const ok = (name, cond, extra = "") => {
  if (cond) { pass++; console.log(`PASS  ${name}`); }
  else { fail++; console.log(`FAIL  ${name} ${extra}`); }
};

class Client {
  constructor() { this.cookies = new Map(); }
  cookieHeader() {
    return [...this.cookies.entries()].map(([k, v]) => `${k}=${v}`).join("; ");
  }
  store(res) {
    for (const c of res.headers.getSetCookie?.() ?? []) {
      const [pair] = c.split(";");
      const i = pair.indexOf("=");
      const k = pair.slice(0, i), v = pair.slice(i + 1);
      if (v === "") this.cookies.delete(k); else this.cookies.set(k, v);
    }
  }
  async req(path, opts = {}) {
    const headers = { ...(opts.headers || {}) };
    // O navegador sempre envia Origin em POST de formulário/fetch; o Node não.
    // Sem isso, o check de same-origin (fail-closed em produção) recusa.
    if (opts.method && opts.method !== "GET") headers.origin ??= BASE;
    if (this.cookies.size) headers.cookie = this.cookieHeader();
    const res = await fetch(BASE + path, { ...opts, headers, redirect: opts.redirect ?? "manual" });
    this.store(res);
    return res;
  }
  async json(path, body, method = "POST") {
    const res = await this.req(path, {
      method, headers: { "content-type": "application/json", origin: BASE },
      body: JSON.stringify(body),
    });
    return { res, data: await res.json().catch(() => ({})) };
  }
  /** token CSRF derivado do cookie de sessão (como a página faz). */
  async csrf() {
    const html = await (await this.req("/admin/produtos")).text();
    const m = html.match(/name="csrf" value="([^"]+)"/);
    return m ? m[1] : "";
  }
}

const OWNER = { email: process.env.ADMIN_EMAIL || "admin@example.com", password: process.env.ADMIN_PASSWORD || "admin123" };
const STAFF = { email: process.env.STAFF_EMAIL || "equipe@loja.com", password: process.env.STAFF_PASSWORD || "equipe123" };

function form(fields) {
  const fd = new FormData();
  for (const [k, v] of Object.entries(fields)) fd.append(k, v);
  return fd;
}

// ---------- 1. login ----------
{
  const c = new Client();
  const { res, data } = await c.json("/api/admin/login", { email: OWNER.email, password: "errada" });
  ok("login senha errada -> 401", res.status === 401, res.status);
  ok("mensagem genérica", data.error === "E-mail ou senha inválidos.", data.error);

  const { res: r2, data: d2 } = await c.json("/api/admin/login", OWNER);
  ok("login owner -> 200", r2.status === 200, r2.status);
  ok("token NÃO vai no JSON", !("token" in d2), JSON.stringify(d2));
  const sc = r2.headers.getSetCookie().join(";");
  ok("cookie HttpOnly", /HttpOnly/i.test(sc));
  ok("cookie SameSite=Lax", /SameSite=lax/i.test(sc));

  const s = await (await c.req("/api/admin/session")).json();
  ok("sessão autenticada", s.authenticated === true);
  ok("sessão não expõe e-mail", !("email" in s), JSON.stringify(s));

  const admin = await c.req("/admin");
  ok("painel acessível ao owner", admin.status === 200, admin.status);
}

// ---------- 2. _auth na query não vale mais ----------
{
  const c = new Client();
  const r = await c.req("/admin?_auth=abc.def");
  ok("_auth não autentica", r.status === 307 && r.headers.get("location")?.includes("/admin/login"), `${r.status} ${r.headers.get("location")}`);
}

// ---------- 3. staff: permissões ----------
const staff = new Client();
{
  const { res } = await staff.json("/api/admin/login", STAFF);
  ok("login staff -> 200", res.status === 200, res.status);

  const page = await (await staff.req("/admin/produtos")).text();
  ok("staff NÃO vê botão Editar", !/>\s*Editar\s*</.test(page));
  ok("staff VÊ formulário de cadastro", page.includes("Novo produto"));

  const csrf = await staff.csrf();
  ok("csrf obtido", csrf.length > 10);

  const editar = await staff.req("/api/admin/produtos", {
    method: "POST", body: form({ csrf, intent: "save", id: "00000000-0000-0000-0000-000000000000", name: "Hack", price: "1,00" }),
  });
  const loc = editar.headers.get("location") || "";
  ok("staff bloqueado ao editar produto", /error=/.test(loc) && /n%C3%A3o\+alterar|equipe\+pode\+cadastrar/.test(loc), loc);

  const cat = await staff.req("/api/admin/categorias", { method: "POST", body: form({ csrf, intent: "delete", id: "00000000-0000-0000-0000-000000000000" }) });
  ok("staff bloqueado em categorias", (cat.headers.get("location") || "").includes("/admin/produtos"), cat.status);

  const banner = await staff.req("/api/admin/banners", { method: "POST", body: form({ csrf, intent: "delete", id: "00000000-0000-0000-0000-000000000000" }) });
  ok("staff bloqueado em banners", (banner.headers.get("location") || "").includes("/admin/produtos"), banner.status);

  const resStatus = await staff.req("/api/admin/reservas", { method: "POST", body: form({ csrf, id: "00000000-0000-0000-0000-000000000000", status: "confirmed" }) });
  ok("staff bloqueado ao mudar status de venda", /error=.*Somente\+o\+admin\+principal/.test(resStatus.headers.get("location") || ""), resStatus.headers.get("location"));

  const reset = await staff.req("/api/admin/equipe", { method: "POST", body: form({ csrf, intent: "change_password", password: "nova123" }) });
  ok("staff não chama troca de senha (redirecionado)", reset.status === 307 || reset.status === 303, reset.status);


  const equipe = await staff.req("/admin/equipe");
  ok("staff não acessa equipe", equipe.status === 307, equipe.status);

  const painel = await staff.req("/admin");
  ok("staff não acessa painel do owner", painel.status === 307, painel.status);

  // upload de "imagem" falsa (texto com mime de imagem)
  const fake = new File([Buffer.from("#!/bin/sh\necho hack")], "x.png", { type: "image/png" });
  const fd = form({ csrf, kind: "image" });
  fd.append("file", fake);
  const up = await staff.req("/api/admin/upload", { method: "POST", body: fd });
  ok("upload valida conteúdo real (rejeita falso PNG)", up.status === 400, up.status);

  // staff não envia vídeo
  const vid = new File([Buffer.from("00000000000000000000")], "v.mp4", { type: "video/mp4" });
  const fd2 = form({ csrf, kind: "video" });
  fd2.append("file", vid);
  const up2 = await staff.req("/api/admin/upload", { method: "POST", body: fd2 });
  ok("staff não envia vídeo", up2.status === 403, up2.status);
}

// ---------- 4. owner: banners + publicação ----------
const owner = new Client();
let bannerId = null, productId = null;
const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64",
);
{
  await owner.json("/api/admin/login", OWNER);
  const csrf = await owner.csrf();

  const upFd = form({ csrf, kind: "image" });
  upFd.append("file", new File([PNG], "banner.png", { type: "image/png" }));
  const up = await owner.req("/api/admin/upload", { method: "POST", body: upFd });
  const upData = await up.json();
  ok("owner envia imagem real", up.status === 200 && upData.url?.startsWith("/api/media/"), JSON.stringify(upData));

  const create = await owner.req("/api/admin/banners", {
    method: "POST",
    body: form({ csrf, intent: "save", title: "Teste Carrossel", subtitle: "Banner de teste", imageUrl: upData.url, ctaLabel: "Ver produtos", ctaHref: "/produtos", displayOrder: "1", isActive: "on" }),
  });
  ok("owner cria banner", create.status === 303, create.status);

  const home = await (await owner.req("/")).text();
  ok("banner aparece na home", home.includes("Teste Carrossel") && home.includes("aria-roledescription=\"carrossel\""));

  const page = await (await owner.req("/admin/banners")).text();
  const m = page.match(/name="intent" value="toggle"[\s\S]*?name="id" value="([0-9a-f-]{36})"/);
  bannerId = m?.[1] ?? null;
  ok("banner listado no admin", !!bannerId);

  const badHref = await owner.req("/api/admin/banners", {
    method: "POST",
    body: form({ csrf, intent: "save", title: "X", imageUrl: upData.url, ctaLabel: "Clique", ctaHref: "javascript:alert(1)" }),
  });
  ok("link javascript: bloqueado", /error=Link\+do\+bot/.test(badHref.headers.get("location") || ""), badHref.headers.get("location"));

  if (bannerId) {
    const off = await owner.req("/api/admin/banners", { method: "POST", body: form({ csrf, intent: "toggle", id: bannerId, active: "0" }) });
    ok("owner oculta banner", off.status === 303, off.status);
    const home2 = await (await owner.req("/")).text();
    ok("banner oculto sai da home", !home2.includes("Teste Carrossel"));
  }

  // staff cria produto -> entra despublicado
  const scsrf = await staff.csrf();
  const slug = "produto-teste-" + Date.now();
  const prod = await staff.req("/api/admin/produtos", {
    method: "POST",
    body: form({ csrf: scsrf, intent: "save", name: "Produto Teste Staff", slug, price: "10,00", stockStatus: "available" }),
  });
  const prodLoc = prod.headers.get("location") || "";
  ok("staff cria produto (para revisão)", prodLoc.includes("/admin/produtos?edit="), prodLoc);
  const publicList = await (await staff.req("/produtos")).text();
  ok("produto do staff NÃO aparece publicado", !publicList.includes("Produto Teste Staff"));

  productId = prodLoc.match(/edit=([0-9a-f-]{36})/)?.[1] ?? null;
  if (productId) {
    const publish = await owner.req("/api/admin/produtos", { method: "POST", body: form({ csrf, intent: "publish", id: productId, active: "1" }) });
    ok("owner publica produto", publish.status === 303, publish.status);
    const home3 = await (await owner.req("/produtos")).text();
    ok("produto publicado aparece", home3.includes("Produto Teste Staff"));
  }

  // limpeza de produto
  if (productId) await owner.req("/api/admin/produtos", { method: "POST", body: form({ csrf, intent: "delete", id: productId }) });
  if (bannerId) await owner.req("/api/admin/banners", { method: "POST", body: form({ csrf, intent: "delete", id: bannerId }) });
}

// ---------- 4b. checkout público x /admin ----------
{
  const c = new Client();
  const checkout = await c.req("/reserva");
  ok("checkout /reserva é público (não vai ao login)", checkout.status === 200, checkout.status);
  const admin = await c.req("/admin");
  ok("painel /admin exige login", admin.status === 307 && (admin.headers.get("location") || "").includes("/admin/login"), admin.status);
}

// ---------- 5. reserva: link com token ----------
{
  const c = new Client();
  const list = await (await c.req("/produtos")).text();
  // pega um produto disponível direto do banco seria mais simples; usamos a API via página
  const pid = (await (await c.req("/api/health")).json()).ok ? null : null;
  void list; void pid;

  const { createRequire } = await import("node:module");
  process.env.NODE_TLS_REJECT_UNAUTHORIZED = "0";
  const require = createRequire(import.meta.url);
  const { Client: PgClient } = require("pg");
  const pg = new PgClient({ connectionString: process.env.DATABASE_URL });
  await pg.connect();
  const { rows } = await pg.query("select id, name from products where is_active = true and stock_status <> 'sold_out' and stock_quantity > 0 limit 1");
  await pg.end();
  ok("existe produto para reservar", rows.length > 0);
  if (rows.length) {
    const { res, data } = await c.json("/api/reserva", {
      name: "Cliente Teste", instagram: "@cliente.teste", whatsapp: "(54) 99999-0000",
      deliveryNote: "Retirada combinada pelo WhatsApp",
      paymentMethod: "pix",
      items: [{ productId: rows[0].id, quantity: 1 }],
    });
    ok("reserva criada", res.status === 200 && !!data.reservationId, JSON.stringify(data));
    ok("resposta traz URL com token", typeof data.url === "string" && data.url.includes("?t="), data.url);

    const noToken = await c.req(`/reserva/${data.reservationId}`);
    const noTokenHtml = await noToken.text();
    ok("reserva sem token é privada", noToken.status === 200 && noTokenHtml.includes("Esta reserva é privada"));

    const withToken = await c.req(data.url);
    ok("link com token redireciona (limpa URL)", withToken.status === 307, withToken.status);
    ok("redirect sem ?t=", !(withToken.headers.get("location") || "").includes("?t="), withToken.headers.get("location"));
    const page = await (await c.req(`/reserva/${data.reservationId}`)).text();
    ok("reserva abre pelo cookie", page.includes("Reserva registrada") && page.includes("Itens"));
    ok("Pix com valor e identificação da reserva", page.includes("Pix copia e cola") && page.includes("br.gov.bcb.pix"));
    ok("checkout não pede CPF", !page.includes("CPF *") && !page.includes("CPF (opcional)"));
    ok("entrega é combinada", page.includes("A combinar pelo WhatsApp"));

    // Sem cookie nenhum, token inválido não revela a reserva.
    const anon = new Client();
    const fakeToken = await anon.req(`/reserva/${data.reservationId}?t=aaa.bbb`);
    ok("token inválido não abre (sem cookie)", (await fakeToken.text()).includes("privada"));
  }
}

// ---------- 6. api/setup não expõe dados ----------
{
  const r = await fetch(BASE + "/api/setup");
  const j = await r.json();
  ok("setup não vaza credenciais", !JSON.stringify(j).toLowerCase().includes("password"));
}

console.log(`\n${pass} passaram, ${fail} falharam`);
process.exit(fail ? 1 : 0);

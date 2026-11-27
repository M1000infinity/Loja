# Como publicar o site (produção)

## Visão geral

O site é um app Next.js com banco PostgreSQL. Para publicar você precisa de:

1. Um **host para o app** (Vercel, Railway, Render, etc.)
2. Um **banco PostgreSQL** (Neon, Supabase, Railway Postgres, etc.)
3. As **variáveis de ambiente** configuradas no host

## Opção A — Vercel + Neon (recomendado, gratuito para começar)

### 1. Banco de dados (Neon)
1. Crie uma conta em https://neon.tech (grátis).
2. Crie um projeto e copie a **connection string** (algo como
   `postgresql://user:pass@host/db?sslmode=require`).
3. Guarde essa URL — será o `DATABASE_URL`.

### 2. App (Vercel)
1. Crie uma conta em https://vercel.com.
2. Suba o código para um repositório GitHub (ou importe o zip).
3. No Vercel: **New Project** → selecione o repositório → **Deploy**.
4. Em **Settings → Environment Variables**, adicione (para Production):

   | Variável | Valor |
   |---|---|
   | `DATABASE_URL` | a connection string do Neon |
   | `ADMIN_EMAIL` | seu e-mail de admin |
   | `ADMIN_PASSWORD` | uma senha forte e única |
   | `SESSION_SECRET` | gere com `openssl rand -hex 32` |
   | `STORE_NAME` | nome da sua loja |
   | `WHATSAPP_NUMBER` | seu número (com DDD, ex.: 5554999999999) |
   | `PIX_KEY` | sua chave Pix (opcional) |
   | `DELIVERY_CITY` | cidade de entrega |
   | `DELIVERY_FEE` | taxa de entrega em R$ (ex.: 0) |
   | `DELIVERY_DAYS` | prazo em dias (ex.: 1) |

5. Em **Settings → General**, confirme que o **Framework Preset** é "Next.js".

### 3. Criar as tabelas no banco
Após o primeiro deploy, rode uma vez (localmente, apontando para o banco de produção):

```bash
DATABASE_URL="sua-connection-string-do-neon" npx drizzle-kit push
```

Isso cria as tabelas. O seed popula o admin e dados de exemplo no primeiro boot.

### 4. Domínio próprio (opcional)
No Vercel: **Settings → Domains** → adicione seu domínio (ex.: `sualoja.com.br`)
e configure o DNS conforme instruções.

## Opção B — Railway (tudo em um lugar)

1. Crie conta em https://railway.app.
2. **New Project → Deploy from GitHub repo** (ou upload do zip).
3. Adicione um serviço **PostgreSQL** no mesmo projeto.
4. Railway injeta `DATABASE_URL` automaticamente.
5. Adicione as demais variáveis em **Variables**.
6. Rode `npx drizzle-kit push` uma vez (via Railway CLI ou localmente com a URL).

## Checklist antes de publicar

- [ ] Trocar `ADMIN_PASSWORD` por uma senha forte (não use `admin123`).
- [ ] Gerar um `SESSION_SECRET` aleatório (`openssl rand -hex 32`).
- [ ] Trocar `DELIVERY_CEP` e `DELIVERY_UF` em `src/lib/config.ts` se a cidade de entrega for diferente de Ibirubá/RS.
- [ ] Cadastrar produtos e categorias reais pelo painel `/admin`.
- [ ] Remover ou substituir os dados de exemplo (Categoria A/B/C, Produto 1–5).
- [ ] Configurar `WHATSAPP_NUMBER` e `PIX_KEY` reais.
- [ ] Testar o fluxo completo: adicionar ao carrinho → reserva → aparece em `/admin/reservas`.
- [ ] Confirmar que o modal de 18 anos aparece na primeira visita.
- [ ] (Opcional) Configurar domínio próprio.

## Segurança em produção

- O painel `/admin` exige login em produção (`NODE_ENV=production`).
- Cookies de sessão são `HttpOnly`, `Secure` e `SameSite` adequado.
- O `.env.local` está no `.gitignore` — nunca commite segredos.
- As variáveis sensíveis são lidas apenas no servidor.

## Observações

- O seed cria dados de exemplo apenas se o banco estiver vazio.
  Para começar do zero, limpe as tabelas e reinicie.
- O AgeGate (modal 18+) usa `localStorage`; a escolha fica salva no navegador do cliente.
- Imagens de produtos são URLs (você pode usar links do seu storage/CDN).

## Sobre o Pix

O site **não processa pagamentos**. O Pix é feito diretamente na sua conta bancária:

1. O cliente escolhe "Pix" no checkout.
2. Na tela de confirmação da reserva, o site exibe:
   - Um **QR Code Pix** (com o valor já preenchido).
   - A **chave Pix** (copiar e colar).
   - O **código "Pix copia e cola"** (BR Code completo).
3. O cliente paga pelo app do banco e envia o comprovante pelo WhatsApp.
4. O dinheiro cai direto na sua conta (a conta vinculada à chave Pix).

### Como configurar
No `.env.local` (ou nas variáveis do host em produção):

```
PIX_KEY=sua-chave-pix-aqui
```

Aceita qualquer chave Pix válida: e-mail, CPF, CNPJ, telefone ou chave aleatória.

- Se `PIX_KEY` estiver vazio, a tela de confirmação mostra "A chave Pix será enviada pelo WhatsApp após o contato."
- O QR Code é gerado automaticamente com o valor exato da reserva.
- O nome e a cidade do recebedor no QR vêm de `STORE_NAME` e `DELIVERY_CITY`.

### Boas práticas
- Use uma chave Pix dedicada à loja (não sua chave pessoal principal, se possível).
- Conferir sempre o comprovante antes de liberar o produto.
- O status da reserva no painel (`/admin/reservas`) pode ser atualizado manualmente (pendente → confirmada).

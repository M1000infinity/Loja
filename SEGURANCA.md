# Segurança e configuração de segredos

## Onde ficam as senhas (nunca no site)

Todos os segredos ficam em **variáveis de ambiente do servidor** (arquivo `.env.local`),
que o Next.js lê **apenas no servidor**. O navegador nunca recebe esses valores.

Variáveis sensíveis (ficam só no servidor):

- `DATABASE_URL` — conexão com o banco de dados
- `ADMIN_EMAIL` / `ADMIN_PASSWORD` — login do painel admin
- `SESSION_SECRET` — chave usada para assinar o cookie de sessão
- `PIX_KEY` — chave Pix (exibida ao cliente após a reserva, mas não listada publicamente)

Variáveis públicas (aparecem no site, intencionalmente):

- `STORE_NAME`, `WHATSAPP_NUMBER`, `DELIVERY_CITY`, `DELIVERY_FEE`, `DELIVERY_DAYS`

## Como trocar as credenciais do admin

1. Edite o arquivo `.env.local` na raiz do projeto:

   ```
   ADMIN_EMAIL=seu-novo-email@exemplo.com
   ADMIN_PASSWORD=uma-senha-forte-e-unica
   SESSION_SECRET=um-segredo-longo-e-aleatorio
   ```

2. Reinicie o servidor (ou faça o deploy novamente).

3. O sistema atualiza a conta do admin automaticamente no boot
   (`syncAdmin`), então não é preciso mexer no banco.

## Regras importantes

- **Nunca** commite o `.env.local` (já está no `.gitignore`).
- Em produção, configure as variáveis no painel do host (Vercel, Railway, etc.),
  **não** no código.
- Gere o `SESSION_SECRET` com algo aleatório (ex.: `openssl rand -hex 32`).
- Use uma senha forte e única para o admin; troque periodicamente.
- O painel `/admin` exige login em produção (`NODE_ENV=production`).
  Em desenvolvimento ele fica aberto para facilitar testes.

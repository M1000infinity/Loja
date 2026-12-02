# Testes de segurança

`test-seguranca.mjs` cobre os pontos críticos sem precisar de navegador:

- login (senha errada, token fora do JSON, cookie HttpOnly/SameSite);
- `?_auth=` não autentica mais;
- staff: não vê "Editar", não edita produto existente, não exclui, não muda status de venda,
  não acessa banners/categorias/equipe/painel, não envia vídeo;
- upload rejeita arquivo falso (MIME mentiroso);
- owner: envia imagem, cria/oculta/exclui banner, publica produto do staff, bloqueia
  `javascript:` em link de banner;
- reserva: link com token, UUID sozinho é privado, token inválido não abre;
- `/api/setup` não vaza credenciais.

## Como rodar

Com o app rodando (dev ou produção) e as variáveis carregadas:

```bash
set -a; . ./.env.local; set +a
node scripts/test-seguranca.mjs
```

Variáveis usadas: `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `STAFF_EMAIL`, `STAFF_PASSWORD`,
`DATABASE_URL`. O teste cria e apaga os próprios produtos/banners; as reservas de teste
ficam no banco com os nomes "Cliente Teste"/"Cliente Cookie" (apague se quiser).
Atenção: ele usa as credenciais reais do ambiente em que roda — não rode contra produção
com senhas de produção.
## Pix automático (Asaas)

`test-pagamentos.mjs` exercita as defesas do Pix automático sem precisar de conta no
Asaas (novamente: app rodando em `BASE`, padrão `http://127.0.0.1:3000`):

- webhook: sem token → 401, token errado → 401, token certo → 200, evento repetido →
  `{duplicate:true}`, payload sem `id` → 400, payload acima de 64 KB → 413;
- com `PAYMENT_PROVIDER=static`: webhook responde 404 e o CPF segue opcional;
- reserva Pix com CPF inválido/ausente é rejeitada quando o Pix automático está ligado;
- `/api/reserva/{id}/pagamento` exige o token da reserva (404 sem ele).

```bash
# contra o dev com Pix automático desligado
node scripts/test-pagamentos.mjs

# contra um servidor com o provedor ligado
ASAAS_WEBHOOK_TOKEN=<token> BASE=http://127.0.0.1:3102 node scripts/test-pagamentos.mjs
```

O script lê `.env.local` sozinho (sem exportar nada). Ele cria uma reserva de teste com
CPF válido (`111.111.111-11` só é usado no modo estático); limpe as reservas de teste
pelo painel se quiser.

### Fluxo completo, sem conta real

Para validar QR + confirmação automática localmente: ligue o Pix automático com uma
chave falsa (`ASAAS_API_KEY=fake`), crie uma reserva e, no banco, simule a cobrança
(`update payments set status='awaiting_payment', qr_payload=..., qr_image_base64=...
where reservation_id=...`). A página mostra o QR e o "Aguardando o pagamento"; ao marcar
`status='paid'`, o polling de 5 s troca para "Pagamento confirmado". Foi assim que a UI
foi validada em produção (`next start`), já que o `next dev` deste ambiente não hidrata.

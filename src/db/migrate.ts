import { sql } from "drizzle-orm";
import { db } from "./index";

/**
 * Cria as tabelas do banco caso ainda não existam.
 * Permite que o app se auto-inicialize em ambientes onde não é possível
 * rodar `drizzle-kit push` (ex.: Railway sem CLI).
 */
export async function ensureSchema() {
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS "app_settings" (
      "key" text PRIMARY KEY,
      "value" text NOT NULL,
      "updated_at" timestamptz DEFAULT now()
    );
  `);

  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS "push_subscriptions" (
      "endpoint" text PRIMARY KEY,
      "p256dh" text NOT NULL,
      "auth" text NOT NULL,
      "user_agent" text,
      "created_at" timestamptz DEFAULT now(),
      "updated_at" timestamptz DEFAULT now()
    );
  `);
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS "push_campaigns" (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      "title" text NOT NULL,
      "body" text NOT NULL,
      "target_url" text NOT NULL DEFAULT '/',
      "sent_count" integer NOT NULL DEFAULT 0,
      "failed_count" integer NOT NULL DEFAULT 0,
      "created_by" text NOT NULL,
      "created_at" timestamptz DEFAULT now()
    );
  `);

  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS "categories" (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      "name" text NOT NULL,
      "slug" text NOT NULL UNIQUE,
      "image_url" text,
      "display_order" integer DEFAULT 0,
      "is_active" boolean DEFAULT true,
      "created_at" timestamptz DEFAULT now()
    );
  `);

  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS "products" (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      "category_id" uuid REFERENCES "categories"("id") ON DELETE SET NULL,
      "name" text NOT NULL,
      "slug" text NOT NULL UNIQUE,
      "variant" text,
      "description" text,
      "specs" text,
      "price_cents" integer NOT NULL,
      "image_url" text,
      "gallery" text,
      "stock_status" text DEFAULT 'available',
      "expected_date" date,
      "is_active" boolean DEFAULT true,
      "created_at" timestamptz DEFAULT now()
    );
  `);

  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS "reservations" (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      "buyer_name" text NOT NULL,
      "buyer_instagram" text NOT NULL,
      "buyer_whatsapp" text NOT NULL,
      "cep" text,
      "address" text,
      "number" text,
      "complement" text,
      "neighborhood" text,
      "city" text,
      "uf" text,
      "reference_point" text,
      "payment_method" text NOT NULL DEFAULT 'pix',
      "change_for_cents" integer,
      "shipping_cents" integer DEFAULT 0,
      "total_cents" integer NOT NULL,
      "status" text DEFAULT 'pending',
      "created_at" timestamptz DEFAULT now()
    );
  `);

  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS "reservation_items" (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      "reservation_id" uuid REFERENCES "reservations"("id") ON DELETE CASCADE,
      "product_id" uuid REFERENCES "products"("id") ON DELETE SET NULL,
      "product_name" text,
      "variant" text,
      "quantity" integer NOT NULL,
      "unit_price_cents" integer NOT NULL
    );
  `);

  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS "admins" (
      "email" text PRIMARY KEY,
      "password_hash" text NOT NULL
    );
  `);

  // Atualizações incrementais (bancos criados em versões anteriores).
  await db.execute(sql`
    ALTER TABLE "admins"
      ADD COLUMN IF NOT EXISTS "role" text NOT NULL DEFAULT 'owner';
  `);
  await db.execute(sql`
    ALTER TABLE "products" ADD COLUMN IF NOT EXISTS "video_url" text;
  `);
  // Preço anterior para a estratégia "De/Por" (opcional).
  await db.execute(sql`
    ALTER TABLE "products" ADD COLUMN IF NOT EXISTS "compare_at_price_cents" integer;
  `);
  // Adiciona sem default primeiro: assim o UPDATE abaixo só preenche linhas
  // antigas (NULL). Em boots seguintes, estoque zerado continua zerado —
  // nunca é resetado para 99.
  await db.execute(sql`
    ALTER TABLE "products" ADD COLUMN IF NOT EXISTS "stock_quantity" integer;
  `);
  await db.execute(sql`
    UPDATE "products"
    SET "stock_quantity" = CASE WHEN "stock_status" = 'sold_out' THEN 0 ELSE 99 END
    WHERE "stock_quantity" IS NULL;
  `);
  await db.execute(sql`
    ALTER TABLE "products" ALTER COLUMN "stock_quantity" SET DEFAULT 0;
  `);
  await db.execute(sql`
    ALTER TABLE "products" ALTER COLUMN "stock_quantity" SET NOT NULL;
  `);

  // Mídias enviadas pelo painel (imagens e vídeos do celular/computador).
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS "media" (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      "filename" text NOT NULL,
      "mime_type" text NOT NULL,
      "kind" text NOT NULL,
      "data_base64" text NOT NULL,
      "size_bytes" integer NOT NULL,
      "created_at" timestamptz DEFAULT now()
    );
  `);

  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS "notify_requests" (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      "product_id" uuid REFERENCES "products"("id") ON DELETE CASCADE,
      "whatsapp" text NOT NULL,
      "created_at" timestamptz DEFAULT now()
    );
  `);

  // Banners da página inicial (carrossel administrável).
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS "banners" (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      "title" text NOT NULL,
      "subtitle" text,
      "image_url" text NOT NULL,
      "cta_label" text,
      "cta_href" text,
      "display_order" integer NOT NULL DEFAULT 0,
      "is_active" boolean NOT NULL DEFAULT true,
      "created_at" timestamptz DEFAULT now()
    );
  `);

  // Índices úteis para as consultas mais frequentes.
  await db.execute(sql`
    CREATE INDEX IF NOT EXISTS "banners_active_order_idx"
      ON "banners" ("is_active", "display_order");
  `);
  await db.execute(sql`
    CREATE INDEX IF NOT EXISTS "reservations_created_at_idx"
      ON "reservations" ("created_at" DESC);
  `);

  // Entrega combinada com a loja.
  await db.execute(sql`
    ALTER TABLE "reservations"
      ADD COLUMN IF NOT EXISTS "delivery_method" text NOT NULL DEFAULT 'to_arrange';
  `);
  await db.execute(sql`
    ALTER TABLE "reservations" ADD COLUMN IF NOT EXISTS "delivery_note" text;
  `);

  // Avaliações e comentários de clientes (moderação pelo admin).
  await db.execute(sql`
    ALTER TABLE "products"
      ADD COLUMN IF NOT EXISTS "rating_average" integer NOT NULL DEFAULT 0;
  `);
  await db.execute(sql`
    ALTER TABLE "products"
      ADD COLUMN IF NOT EXISTS "rating_count" integer NOT NULL DEFAULT 0;
  `);
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS "product_comments" (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      "product_id" uuid NOT NULL REFERENCES "products"("id") ON DELETE CASCADE,
      "author_name" text NOT NULL,
      "content" text NOT NULL,
      "rating" integer,
      "is_approved" boolean NOT NULL DEFAULT false,
      "created_at" timestamptz DEFAULT now()
    );
  `);
  await db.execute(sql`
    CREATE INDEX IF NOT EXISTS "product_comments_product_idx"
      ON "product_comments" ("product_id", "is_approved", "created_at" DESC);
  `);
  await db.execute(sql`
    ALTER TABLE "product_comments" ADD COLUMN IF NOT EXISTS "rating" integer;
  `);

  // Eventos internos para o painel de métricas.
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS "store_events" (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      "type" text NOT NULL,
      "product_id" uuid REFERENCES "products"("id") ON DELETE SET NULL,
      "value_cents" integer,
      "created_at" timestamptz DEFAULT now()
    );
  `);
  await db.execute(sql`
    CREATE INDEX IF NOT EXISTS "store_events_type_created_idx"
      ON "store_events" ("type", "created_at" DESC);
  `);
  await db.execute(sql`
    CREATE INDEX IF NOT EXISTS "store_events_product_idx"
      ON "store_events" ("product_id", "type", "created_at" DESC);
  `);

  // Cupons de desconto criados pelo admin.
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS "coupons" (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      "code" text NOT NULL UNIQUE,
      "description" text,
      "discount_type" text NOT NULL DEFAULT 'percent',
      "discount_value" integer NOT NULL,
      "min_subtotal_cents" integer NOT NULL DEFAULT 0,
      "max_uses" integer,
      "used_count" integer NOT NULL DEFAULT 0,
      "starts_at" timestamptz,
      "expires_at" timestamptz,
      "is_active" boolean NOT NULL DEFAULT true,
      "created_at" timestamptz DEFAULT now()
    );
  `);
  await db.execute(sql`
    ALTER TABLE "reservations"
      ADD COLUMN IF NOT EXISTS "coupon_id" uuid REFERENCES "coupons"("id") ON DELETE SET NULL;
  `);
  await db.execute(sql`
    ALTER TABLE "reservations" ADD COLUMN IF NOT EXISTS "coupon_code" text;
  `);
  await db.execute(sql`
    ALTER TABLE "reservations"
      ADD COLUMN IF NOT EXISTS "discount_cents" integer NOT NULL DEFAULT 0;
  `);

  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS "referral_accounts" (
      "code" text PRIMARY KEY,
      "contact_hash" text NOT NULL UNIQUE,
      "created_at" timestamptz DEFAULT now()
    );
  `);
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS "referral_conversions" (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      "referral_code" text NOT NULL REFERENCES "referral_accounts"("code") ON DELETE CASCADE,
      "reservation_id" uuid NOT NULL UNIQUE REFERENCES "reservations"("id") ON DELETE CASCADE,
      "buyer_hash" text NOT NULL UNIQUE,
      "status" text NOT NULL DEFAULT 'pending',
      "created_at" timestamptz DEFAULT now(),
      "qualified_at" timestamptz
    );
  `);
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS "referral_rewards" (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      "referral_code" text NOT NULL REFERENCES "referral_accounts"("code") ON DELETE CASCADE,
      "tier_id" text NOT NULL,
      "reward_type" text NOT NULL,
      "reward_value" text NOT NULL,
      "coupon_id" uuid REFERENCES "coupons"("id") ON DELETE SET NULL,
      "created_at" timestamptz DEFAULT now(),
      UNIQUE ("referral_code", "tier_id")
    );
  `);
  await db.execute(sql`CREATE INDEX IF NOT EXISTS "referral_conversions_code_status_idx" ON "referral_conversions" ("referral_code", "status");`);


  // Pagamento online via Asaas (Pix dinâmico + webhook).
  await db.execute(sql`
    ALTER TABLE "reservations"
      ADD COLUMN IF NOT EXISTS "payment_provider" text,
      ADD COLUMN IF NOT EXISTS "payment_status" text NOT NULL DEFAULT 'pending',
      ADD COLUMN IF NOT EXISTS "asaas_customer_id" text,
      ADD COLUMN IF NOT EXISTS "asaas_payment_id" text,
      ADD COLUMN IF NOT EXISTS "asaas_checkout_id" text,
      ADD COLUMN IF NOT EXISTS "asaas_checkout_url" text,
      ADD COLUMN IF NOT EXISTS "payment_error" text,
      ADD COLUMN IF NOT EXISTS "pix_payload" text,
      ADD COLUMN IF NOT EXISTS "pix_encoded_image" text,
      ADD COLUMN IF NOT EXISTS "pix_expiration_at" timestamptz,
      ADD COLUMN IF NOT EXISTS "paid_at" timestamptz;
  `);
  await db.execute(sql`
    CREATE UNIQUE INDEX IF NOT EXISTS "reservations_asaas_payment_id_key"
      ON "reservations" ("asaas_payment_id")
      WHERE "asaas_payment_id" IS NOT NULL;
  `);
  await db.execute(sql`
    CREATE UNIQUE INDEX IF NOT EXISTS "reservations_asaas_checkout_id_key"
      ON "reservations" ("asaas_checkout_id")
      WHERE "asaas_checkout_id" IS NOT NULL;
  `);
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS "asaas_webhook_events" (
      "id" text PRIMARY KEY,
      "event" text NOT NULL,
      "payment_id" text,
      "received_at" timestamptz DEFAULT now(),
      "processed_at" timestamptz
    );
  `);

}

/**
 * Executado no boot de produção (Railway): nunca falha o app por causa de
 * migração; registra o erro para aparecer nos logs.
 */
export async function ensureSchemaSafe() {
  try {
    await ensureSchema();
    return true;
  } catch (err) {
    console.warn("[migrate] ignorado:", (err as Error).message);
    return false;
  }
}

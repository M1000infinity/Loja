import { sql } from "drizzle-orm";
import { db } from "./index";

/**
 * Cria as tabelas do banco caso ainda não existam.
 * Permite que o app se auto-inicialize em ambientes onde não é possível
 * rodar `drizzle-kit push` (ex.: Railway sem CLI).
 */
export async function ensureSchema() {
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

  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS "notify_requests" (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      "product_id" uuid REFERENCES "products"("id") ON DELETE CASCADE,
      "whatsapp" text NOT NULL,
      "created_at" timestamptz DEFAULT now()
    );
  `);
}

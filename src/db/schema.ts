import {
  boolean,
  date,
  integer,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";

export const categories = pgTable("categories", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  slug: text("slug").notNull().unique(),
  imageUrl: text("image_url"),
  displayOrder: integer("display_order").default(0),
  isActive: boolean("is_active").default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
});

export const products = pgTable("products", {
  id: uuid("id").primaryKey().defaultRandom(),
  categoryId: uuid("category_id").references(() => categories.id, {
    onDelete: "set null",
  }),
  name: text("name").notNull(),
  slug: text("slug").notNull().unique(),
  // Opções separadas por vírgula (ex.: "P, M, G")
  variant: text("variant"),
  description: text("description"),
  // Especificações: uma por linha
  specs: text("specs"),
  priceCents: integer("price_cents").notNull(),
  imageUrl: text("image_url"),
  // Imagens adicionais da galeria: uma URL por linha
  gallery: text("gallery"),
  stockStatus: text("stock_status", {
    enum: ["available", "preorder", "sold_out"],
  }).default("available"),
  expectedDate: date("expected_date"),
  isActive: boolean("is_active").default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
});

export const reservations = pgTable("reservations", {
  id: uuid("id").primaryKey().defaultRandom(),
  buyerName: text("buyer_name").notNull(),
  buyerInstagram: text("buyer_instagram").notNull(),
  buyerWhatsapp: text("buyer_whatsapp").notNull(),
  // Entrega: CEP/UF/cidade fixos (definidos no servidor)
  cep: text("cep"),
  address: text("address"),
  number: text("number"),
  complement: text("complement"),
  neighborhood: text("neighborhood"),
  city: text("city"),
  uf: text("uf"),
  referencePoint: text("reference_point"),
  // Pagamento: somente Pix ou dinheiro
  paymentMethod: text("payment_method", { enum: ["pix", "cash"] })
    .notNull()
    .default("pix"),
  changeForCents: integer("change_for_cents"),
  shippingCents: integer("shipping_cents").default(0),
  totalCents: integer("total_cents").notNull(),
  status: text("status", {
    enum: ["pending", "confirmed", "cancelled"],
  }).default("pending"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
});

export const reservationItems = pgTable("reservation_items", {
  id: uuid("id").primaryKey().defaultRandom(),
  reservationId: uuid("reservation_id").references(() => reservations.id, {
    onDelete: "cascade",
  }),
  productId: uuid("product_id").references(() => products.id, {
    onDelete: "set null",
  }),
  productName: text("product_name"),
  variant: text("variant"),
  quantity: integer("quantity").notNull(),
  unitPriceCents: integer("unit_price_cents").notNull(),
});

export const admins = pgTable("admins", {
  email: text("email").primaryKey(),
  passwordHash: text("password_hash").notNull(),
});

export const notifyRequests = pgTable("notify_requests", {
  id: uuid("id").primaryKey().defaultRandom(),
  productId: uuid("product_id").references(() => products.id, {
    onDelete: "cascade",
  }),
  whatsapp: text("whatsapp").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
});

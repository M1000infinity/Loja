import {
  boolean,
  date,
  integer,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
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
  // Vídeo do produto (arquivo enviado pelo admin).
  videoUrl: text("video_url"),
  // Quantidade disponível para venda. 0 = esgotado.
  stockQuantity: integer("stock_quantity").notNull().default(0),
  stockStatus: text("stock_status", {
    enum: ["available", "preorder", "sold_out"],
  }).default("available"),
  expectedDate: date("expected_date"),
  isActive: boolean("is_active").default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
});

/** Imagens/vídeos enviados pelo painel (celular ou computador). */
export const media = pgTable("media", {
  id: uuid("id").primaryKey().defaultRandom(),
  filename: text("filename").notNull(),
  mimeType: text("mime_type").notNull(),
  kind: text("kind", { enum: ["image", "video"] }).notNull(),
  dataBase64: text("data_base64").notNull(),
  sizeBytes: integer("size_bytes").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
});

export const reservations = pgTable("reservations", {
  id: uuid("id").primaryKey().defaultRandom(),
  buyerName: text("buyer_name").notNull(),
  buyerInstagram: text("buyer_instagram").notNull(),
  buyerWhatsapp: text("buyer_whatsapp").notNull(),
  // Entrega combinada com a loja (sem endereço obrigatório no checkout).
  cep: text("cep"),
  address: text("address"),
  number: text("number"),
  complement: text("complement"),
  neighborhood: text("neighborhood"),
  city: text("city"),
  uf: text("uf"),
  referencePoint: text("reference_point"),
  // Forma de entrega combinada: a combinar, entrega ou retirada.
  deliveryMethod: text("delivery_method").notNull().default("to_arrange"),
  deliveryNote: text("delivery_note"),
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
  // owner: acesso total | staff: somente produtos e vendas
  role: text("role", { enum: ["owner", "staff"] }).notNull().default("owner"),
});

export const notifyRequests = pgTable("notify_requests", {
  id: uuid("id").primaryKey().defaultRandom(),
  productId: uuid("product_id").references(() => products.id, {
    onDelete: "cascade",
  }),
  whatsapp: text("whatsapp").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
});

/** Banners da página inicial, administráveis pelo admin principal. */
export const banners = pgTable("banners", {
  id: uuid("id").primaryKey().defaultRandom(),
  title: text("title").notNull(),
  subtitle: text("subtitle"),
  imageUrl: text("image_url").notNull(),
  ctaLabel: text("cta_label"),
  ctaHref: text("cta_href"),
  displayOrder: integer("display_order").notNull().default(0),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
});

/**
 * Cobrança Pix automática vinculada a uma reserva (1:1).
 * O payload/imagem ficam aqui para não gerar cobrança nova a cada visita.
 */
export const payments = pgTable("payments", {
  id: uuid("id").primaryKey().defaultRandom(),
  reservationId: uuid("reservation_id")
    .notNull()
    .unique()
    .references(() => reservations.id, { onDelete: "cascade" }),
  provider: text("provider").notNull().default("asaas"),
  providerPaymentId: text("provider_payment_id"),
  providerCustomerId: text("provider_customer_id"),
  // pending | creating | awaiting_payment | in_review | paid | refunded | failed
  status: text("status").notNull().default("pending"),
  // Último status cru do provedor (CONFIRMED, RECEIVED...), para diagnóstico.
  providerStatus: text("provider_status"),
  amountCents: integer("amount_cents").notNull(),
  qrPayload: text("qr_payload"),
  qrImageBase64: text("qr_image_base64"),
  expiresAt: timestamp("expires_at", { withTimezone: true }),
  paidAt: timestamp("paid_at", { withTimezone: true }),
  lastAttemptAt: timestamp("last_attempt_at", { withTimezone: true }),
  lastError: text("last_error"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
});

/**
 * Eventos de webhook recebidos, para idempotência e auditoria.
 * Guardamos o mínimo: nada de dados do comprador.
 */
export const paymentEvents = pgTable(
  "payment_events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    provider: text("provider").notNull().default("asaas"),
    eventId: text("event_id").notNull(),
    eventType: text("event_type").notNull(),
    providerPaymentId: text("provider_payment_id"),
    routed: boolean("routed").notNull().default(false),
    receivedAt: timestamp("received_at", { withTimezone: true }).defaultNow(),
  },
  (table) => [uniqueIndex("payment_events_provider_event_idx").on(table.provider, table.eventId)],
);

/** Comentários de clientes nos produtos (entram como pendentes). */
export const productComments = pgTable("product_comments", {
  id: uuid("id").primaryKey().defaultRandom(),
  productId: uuid("product_id")
    .notNull()
    .references(() => products.id, { onDelete: "cascade" }),
  authorName: text("author_name").notNull(),
  content: text("content").notNull(),
  isApproved: boolean("is_approved").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
});

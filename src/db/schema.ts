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
  // Preço anterior para exibir "De/Por". Só mostra desconto se for maior que o preço atual.
  compareAtPriceCents: integer("compare_at_price_cents"),
  imageUrl: text("image_url"),
  // Imagens adicionais da galeria: uma URL por linha
  gallery: text("gallery"),
  // Vídeo do produto (arquivo enviado pelo admin).
  videoUrl: text("video_url"),
  // Quantidade disponível para venda. 0 = esgotado.
  stockQuantity: integer("stock_quantity").notNull().default(0),
  // Média das avaliações aprovadas em centésimos (4,7 = 470).
  ratingAverage: integer("rating_average").notNull().default(0),
  ratingCount: integer("rating_count").notNull().default(0),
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

export const coupons = pgTable("coupons", {
  id: uuid("id").primaryKey().defaultRandom(),
  code: text("code").notNull().unique(),
  description: text("description"),
  discountType: text("discount_type", { enum: ["percent", "fixed"] })
    .notNull()
    .default("percent"),
  discountValue: integer("discount_value").notNull(),
  minSubtotalCents: integer("min_subtotal_cents").notNull().default(0),
  maxUses: integer("max_uses"),
  usedCount: integer("used_count").notNull().default(0),
  startsAt: timestamp("starts_at", { withTimezone: true }),
  expiresAt: timestamp("expires_at", { withTimezone: true }),
  isActive: boolean("is_active").notNull().default(true),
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
  couponId: uuid("coupon_id").references(() => coupons.id, {
    onDelete: "set null",
  }),
  couponCode: text("coupon_code"),
  discountCents: integer("discount_cents").notNull().default(0),
  totalCents: integer("total_cents").notNull(),
  status: text("status", {
    enum: ["pending", "confirmed", "cancelled"],
  }).default("pending"),
  // Pagamento online (Asaas). O pagador informa os dados na página segura
  // do Asaas; a loja não coleta nem persiste CPF/CNPJ.
  paymentProvider: text("payment_provider"),
  paymentStatus: text("payment_status").notNull().default("pending"),
  asaasCustomerId: text("asaas_customer_id"),
  asaasPaymentId: text("asaas_payment_id"),
  asaasCheckoutId: text("asaas_checkout_id"),
  asaasCheckoutUrl: text("asaas_checkout_url"),
  paymentError: text("payment_error"),
  pixPayload: text("pix_payload"),
  pixEncodedImage: text("pix_encoded_image"),
  pixExpirationAt: timestamp("pix_expiration_at", { withTimezone: true }),
  paidAt: timestamp("paid_at", { withTimezone: true }),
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

/** Comentários de clientes nos produtos (entram como pendentes). */
export const productComments = pgTable("product_comments", {
  id: uuid("id").primaryKey().defaultRandom(),
  productId: uuid("product_id")
    .notNull()
    .references(() => products.id, { onDelete: "cascade" }),
  authorName: text("author_name").notNull(),
  content: text("content").notNull(),
  // Nota de 1 a 5. Comentários antigos podem não ter nota.
  rating: integer("rating"),
  isApproved: boolean("is_approved").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
});

/** Eventos internos da loja para o painel de métricas (sem dados pessoais). */
export const storeEvents = pgTable("store_events", {
  id: uuid("id").primaryKey().defaultRandom(),
  type: text("type").notNull(),
  productId: uuid("product_id").references(() => products.id, {
    onDelete: "set null",
  }),
  valueCents: integer("value_cents"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
});

/** Eventos de webhook do Asaas (idempotência, sem guardar payload/CPF). */
export const asaasWebhookEvents = pgTable("asaas_webhook_events", {
  id: text("id").primaryKey(),
  event: text("event").notNull(),
  paymentId: text("payment_id"),
  receivedAt: timestamp("received_at", { withTimezone: true }).defaultNow(),
  processedAt: timestamp("processed_at", { withTimezone: true }),
});


/** Configurações administráveis da loja. */
export const appSettings = pgTable("app_settings", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow(),
});


/** Participantes do programa de indicação; o telefone é guardado como HMAC, nunca em texto puro. */
export const referralAccounts = pgTable("referral_accounts", {
  code: text("code").primaryKey(),
  contactHash: text("contact_hash").notNull().unique(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
});

/** Uma indicação só conta após a reserva do amigo ser confirmada/paga. */
export const referralConversions = pgTable("referral_conversions", {
  id: uuid("id").primaryKey().defaultRandom(),
  referralCode: text("referral_code").notNull().references(() => referralAccounts.code, { onDelete: "cascade" }),
  reservationId: uuid("reservation_id").notNull().unique().references(() => reservations.id, { onDelete: "cascade" }),
  buyerHash: text("buyer_hash").notNull().unique(),
  status: text("status", { enum: ["pending", "qualified"] }).notNull().default("pending"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
  qualifiedAt: timestamp("qualified_at", { withTimezone: true }),
});

/** Recompensas emitidas uma única vez por pessoa/nível do programa. */
export const referralRewards = pgTable("referral_rewards", {
  id: uuid("id").primaryKey().defaultRandom(),
  referralCode: text("referral_code").notNull().references(() => referralAccounts.code, { onDelete: "cascade" }),
  tierId: text("tier_id").notNull(),
  rewardType: text("reward_type", { enum: ["coupon", "product"] }).notNull(),
  rewardValue: text("reward_value").notNull(),
  couponId: uuid("coupon_id").references(() => coupons.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
});


/** Inscrições push voluntárias; endpoint e chaves criptográficas pertencem ao navegador. */
export const pushSubscriptions = pgTable("push_subscriptions", {
  endpoint: text("endpoint").primaryKey(),
  p256dh: text("p256dh").notNull(),
  auth: text("auth").notNull(),
  userAgent: text("user_agent"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow(),
});

/** Histórico de mensagens broadcast disparadas pelo painel. */
export const pushCampaigns = pgTable("push_campaigns", {
  id: uuid("id").primaryKey().defaultRandom(),
  title: text("title").notNull(),
  body: text("body").notNull(),
  targetUrl: text("target_url").notNull().default("/"),
  sentCount: integer("sent_count").notNull().default(0),
  failedCount: integer("failed_count").notNull().default(0),
  createdBy: text("created_by").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
});

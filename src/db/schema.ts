import { relations } from 'drizzle-orm';
import {
  boolean,
  index,
  integer,
  jsonb,
  numeric,
  pgTable,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';

export const administrators = pgTable('administrators', {
  id: serial('id').primaryKey(),
  firebaseUid: text('firebase_uid').unique(),
  fullName: text('full_name').notNull(),
  email: text('email').notNull().unique(),
  passwordHash: text('password_hash'),
  role: text('role').notNull().default('admin'), // super_admin | admin | editor
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export const categories = pgTable(
  'categories',
  {
    id: serial('id').primaryKey(),
    name: text('name').notNull(),
    slug: text('slug').notNull().unique(),
    description: text('description'),
    icon: text('icon').notNull().default('Layers'),
    image: text('image'),
    isActive: boolean('is_active').notNull().default(true),
    sortOrder: integer('sort_order').notNull().default(0),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('categories_active_sort_idx').on(table.isActive, table.sortOrder)]
);

export const customers = pgTable(
  'customers',
  {
    id: serial('id').primaryKey(),
    fullName: text('full_name').notNull(),
    phone: text('phone').notNull(),
    phoneNormalized: text('phone_normalized').notNull().unique(),
    whatsapp: text('whatsapp'),
    city: text('city'),
    email: text('email').notNull().unique(),
    passwordHash: text('password_hash').notNull(),
    status: text('status').notNull().default('active'), // active | suspended | banned
    suspensionReason: text('suspension_reason'),
    emailVerified: boolean('email_verified').notNull().default(false),
    emailVerifyCodeHash: text('email_verify_code_hash'),
    emailVerifyExpiresAt: timestamp('email_verify_expires_at', { withTimezone: true }),
    resetTokenHash: text('reset_token_hash'),
    resetTokenExpiresAt: timestamp('reset_token_expires_at', { withTimezone: true }),
    lastLoginAt: timestamp('last_login_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('customers_status_idx').on(table.status, table.createdAt),
  ]
);

export const packages = pgTable(
  'packages',
  {
    id: serial('id').primaryKey(),
    name: text('name').notNull(),
    description: text('description').notNull().default(''),
    price: numeric('price', { precision: 12, scale: 2 }).notNull(),
    promoPrice: numeric('promo_price', { precision: 12, scale: 2 }),
    currency: text('currency').notNull().default('ر.س'),
    adCredits: integer('ad_credits').notNull(),
    validityDays: integer('validity_days').notNull(),
    features: jsonb('features').$type<string[]>().notNull().default([]),
    additionalBenefits: text('additional_benefits'),
    badge: text('badge'),
    sortOrder: integer('sort_order').notNull().default(0),
    isActive: boolean('is_active').notNull().default(true),
    isArchived: boolean('is_archived').notNull().default(false),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('packages_active_sort_idx').on(table.isActive, table.isArchived, table.sortOrder)]
);

export const packagePurchases = pgTable(
  'package_purchases',
  {
    id: serial('id').primaryKey(),
    customerId: integer('customer_id')
      .references(() => customers.id, { onDelete: 'cascade' })
      .notNull(),
    packageId: integer('package_id')
      .references(() => packages.id, { onDelete: 'restrict' })
      .notNull(),
    packageName: text('package_name').notNull(),
    packageSnapshot: jsonb('package_snapshot').$type<Record<string, unknown>>().notNull().default({}),
    totalCredits: integer('total_credits').notNull(),
    validityDays: integer('validity_days').notNull(),
    status: text('status').notNull().default('pending'), // pending | active | expired | cancelled | refunded
    startsAt: timestamp('starts_at', { withTimezone: true }),
    expiresAt: timestamp('expires_at', { withTimezone: true }),
    approvedByAdminId: integer('approved_by_admin_id').references(() => administrators.id, {
      onDelete: 'set null',
    }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('package_purchases_customer_status_idx').on(table.customerId, table.status),
    index('package_purchases_expires_idx').on(table.status, table.expiresAt),
  ]
);

export const paymentTransactions = pgTable(
  'payment_transactions',
  {
    id: serial('id').primaryKey(),
    reference: text('reference').notNull().unique(),
    customerId: integer('customer_id')
      .references(() => customers.id, { onDelete: 'cascade' })
      .notNull(),
    packageId: integer('package_id')
      .references(() => packages.id, { onDelete: 'restrict' })
      .notNull(),
    packagePurchaseId: integer('package_purchase_id')
      .references(() => packagePurchases.id, { onDelete: 'cascade' })
      .notNull(),
    amount: numeric('amount', { precision: 12, scale: 2 }).notNull(),
    currency: text('currency').notNull().default('ر.س'),
    paymentMethod: text('payment_method').notNull().default('bank_transfer'),
    paymentProofUrl: text('payment_proof_url'),
    payerNotes: text('payer_notes'),
    status: text('status').notNull().default('pending'), // pending | under_review | approved | rejected | cancelled | refunded
    adminNotes: text('admin_notes'),
    reviewedByAdminId: integer('reviewed_by_admin_id').references(() => administrators.id, {
      onDelete: 'set null',
    }),
    reviewedAt: timestamp('reviewed_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('payments_customer_status_idx').on(table.customerId, table.status),
    index('payments_status_created_idx').on(table.status, table.createdAt),
  ]
);

export const advertisementCredits = pgTable(
  'advertisement_credits',
  {
    id: serial('id').primaryKey(),
    customerId: integer('customer_id')
      .references(() => customers.id, { onDelete: 'cascade' })
      .notNull(),
    packagePurchaseId: integer('package_purchase_id')
      .references(() => packagePurchases.id, { onDelete: 'cascade' })
      .notNull()
      .unique(),
    totalCredits: integer('total_credits').notNull(),
    usedCredits: integer('used_credits').notNull().default(0),
    reservedCredits: integer('reserved_credits').notNull().default(0),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    status: text('status').notNull().default('active'), // active | exhausted | expired | revoked
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('ad_credits_customer_status_idx').on(table.customerId, table.status, table.expiresAt),
  ]
);

export const advertisements = pgTable(
  'advertisements',
  {
    id: serial('id').primaryKey(),
    title: text('title').notNull(),
    slug: text('slug').notNull().unique(),
    description: text('description').notNull(),
    advertisementType: text('advertisement_type').notNull().default('general'), // job | product | store | real_estate | service | general
    categoryId: integer('category_id')
      .references(() => categories.id, { onDelete: 'restrict' })
      .notNull(),
    customerId: integer('customer_id').references(() => customers.id, { onDelete: 'set null' }),
    packagePurchaseId: integer('package_purchase_id').references(() => packagePurchases.id, {
      onDelete: 'set null',
    }),
    creditAllocationId: integer('credit_allocation_id').references(() => advertisementCredits.id, {
      onDelete: 'set null',
    }),
    mainImage: text('main_image'),
    price: numeric('price', { precision: 12, scale: 2 }),
    oldPrice: numeric('old_price', { precision: 12, scale: 2 }),
    currency: text('currency').notNull().default('ر.س'),
    city: text('city'),
    location: text('location'),
    advertiserName: text('advertiser_name'),
    contactPhone: text('contact_phone'),
    whatsapp: text('whatsapp'),
    externalUrl: text('external_url'),
    customFields: jsonb('custom_fields')
      .$type<Record<string, unknown>>()
      .notNull()
      .default({}),
    isFeatured: boolean('is_featured').notNull().default(false),
    status: text('status').notNull().default('draft'), // draft | pending_review | active | rejected | revision_requested | paused | suspended | expired | archived
    customerEditCount: integer('customer_edit_count').notNull().default(0),
    adminFinalEditRequested: boolean('admin_final_edit_requested').notNull().default(false),
    adminFinalEditUsed: boolean('admin_final_edit_used').notNull().default(false),
    editingLocked: boolean('editing_locked').notNull().default(false),
    reviewNotes: text('review_notes'),
    reviewedAt: timestamp('reviewed_at', { withTimezone: true }),
    reviewedByAdminId: integer('reviewed_by_admin_id').references(() => administrators.id, {
      onDelete: 'set null',
    }),
    suspendedReason: text('suspended_reason'),
    startAt: timestamp('start_at', { withTimezone: true }).notNull().defaultNow(),
    expiresAt: timestamp('expires_at', { withTimezone: true }),
    viewCount: integer('view_count').notNull().default(0),
    sortOrder: integer('sort_order').notNull().default(0),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('ads_status_expires_idx').on(table.status, table.expiresAt),
    index('ads_category_idx').on(table.categoryId),
    index('ads_customer_idx').on(table.customerId, table.status),
    index('ads_type_idx').on(table.advertisementType),
    index('ads_city_idx').on(table.city),
    index('ads_featured_sort_idx').on(table.isFeatured, table.sortOrder),
    index('ads_created_at_idx').on(table.createdAt),
  ]
);

export const creditTransactions = pgTable(
  'credit_transactions',
  {
    id: serial('id').primaryKey(),
    customerId: integer('customer_id')
      .references(() => customers.id, { onDelete: 'cascade' })
      .notNull(),
    creditAllocationId: integer('credit_allocation_id')
      .references(() => advertisementCredits.id, { onDelete: 'cascade' })
      .notNull(),
    advertisementId: integer('advertisement_id').references(() => advertisements.id, {
      onDelete: 'set null',
    }),
    type: text('type').notNull(), // allocate | reserve | consume | release | refund | admin_adjust
    amount: integer('amount').notNull(),
    balanceAfter: integer('balance_after').notNull(),
    note: text('note'),
    actorType: text('actor_type').notNull().default('system'), // customer | admin | system
    actorId: integer('actor_id'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('credit_tx_customer_idx').on(table.customerId, table.createdAt),
    index('credit_tx_ad_idx').on(table.advertisementId),
  ]
);

export const advertisementReviews = pgTable(
  'advertisement_reviews',
  {
    id: serial('id').primaryKey(),
    advertisementId: integer('advertisement_id')
      .references(() => advertisements.id, { onDelete: 'cascade' })
      .notNull(),
    adminId: integer('admin_id').references(() => administrators.id, { onDelete: 'set null' }),
    action: text('action').notNull(), // submit | approve | reject | request_revision | suspend | reactivate | final_edit
    fromStatus: text('from_status'),
    toStatus: text('to_status').notNull(),
    notes: text('notes'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('ad_reviews_ad_idx').on(table.advertisementId, table.createdAt)]
);

export const advertisementEditRequests = pgTable(
  'advertisement_edit_requests',
  {
    id: serial('id').primaryKey(),
    advertisementId: integer('advertisement_id')
      .references(() => advertisements.id, { onDelete: 'cascade' })
      .notNull(),
    customerId: integer('customer_id')
      .references(() => customers.id, { onDelete: 'cascade' })
      .notNull(),
    requestedChanges: text('requested_changes').notNull(),
    explanation: text('explanation').notNull(),
    supportingImages: jsonb('supporting_images').$type<string[]>().notNull().default([]),
    status: text('status').notNull().default('pending'), // pending | approved | rejected | clarification_needed | completed
    adminNotes: text('admin_notes'),
    reviewedByAdminId: integer('reviewed_by_admin_id').references(() => administrators.id, {
      onDelete: 'set null',
    }),
    completedAt: timestamp('completed_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('ad_edit_req_status_idx').on(table.status, table.createdAt),
    index('ad_edit_req_ad_idx').on(table.advertisementId),
  ]
);

export const advertisementEditHistory = pgTable(
  'advertisement_edit_history',
  {
    id: serial('id').primaryKey(),
    advertisementId: integer('advertisement_id')
      .references(() => advertisements.id, { onDelete: 'cascade' })
      .notNull(),
    actorType: text('actor_type').notNull(), // customer | admin
    actorId: integer('actor_id').notNull(),
    editType: text('edit_type').notNull(), // customer_edit | customer_resubmit | admin_final_edit | admin_direct_edit
    editNumber: integer('edit_number').notNull().default(0),
    previousSnapshot: jsonb('previous_snapshot')
      .$type<Record<string, unknown>>()
      .notNull()
      .default({}),
    newSnapshot: jsonb('new_snapshot')
      .$type<Record<string, unknown>>()
      .notNull()
      .default({}),
    note: text('note'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('ad_edit_hist_ad_idx').on(table.advertisementId, table.createdAt)]
);

export const customerViolations = pgTable(
  'customer_violations',
  {
    id: serial('id').primaryKey(),
    customerId: integer('customer_id')
      .references(() => customers.id, { onDelete: 'cascade' })
      .notNull(),
    advertisementId: integer('advertisement_id').references(() => advertisements.id, {
      onDelete: 'set null',
    }),
    adminId: integer('admin_id').references(() => administrators.id, { onDelete: 'set null' }),
    reason: text('reason').notNull(),
    severity: text('severity').notNull().default('medium'), // low | medium | high
    notes: text('notes'),
    accountSuspended: boolean('account_suspended').notNull().default(false),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('customer_violations_idx').on(table.customerId, table.createdAt)]
);

export const customerNotifications = pgTable(
  'customer_notifications',
  {
    id: serial('id').primaryKey(),
    customerId: integer('customer_id')
      .references(() => customers.id, { onDelete: 'cascade' })
      .notNull(),
    type: text('type').notNull(),
    title: text('title').notNull(),
    body: text('body').notNull(),
    linkUrl: text('link_url'),
    isRead: boolean('is_read').notNull().default(false),
    playSound: boolean('play_sound').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('customer_notif_idx').on(table.customerId, table.isRead, table.createdAt)]
);

export const customerActivityLogs = pgTable(
  'customer_activity_logs',
  {
    id: serial('id').primaryKey(),
    customerId: integer('customer_id')
      .references(() => customers.id, { onDelete: 'cascade' })
      .notNull(),
    action: text('action').notNull(),
    entityType: text('entity_type').notNull(),
    entityId: text('entity_id'),
    details: jsonb('details').$type<Record<string, unknown>>().default({}),
    ipAddress: text('ip_address'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('customer_activity_idx').on(table.customerId, table.createdAt)]
);

export const advertisementImages = pgTable(
  'advertisement_images',
  {
    id: serial('id').primaryKey(),
    advertisementId: integer('advertisement_id')
      .references(() => advertisements.id, { onDelete: 'cascade' })
      .notNull(),
    imageUrl: text('image_url').notNull(),
    sortOrder: integer('sort_order').notNull().default(0),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('ad_images_ad_idx').on(table.advertisementId, table.sortOrder)]
);

export const banners = pgTable(
  'banners',
  {
    id: serial('id').primaryKey(),
    title: text('title').notNull().default(''),
    description: text('description'),
    mediaType: text('media_type').notNull().default('image'), // image | video
    imageUrl: text('image_url').notNull(),
    targetUrl: text('target_url'),
    placement: text('placement').notNull().default('home_hero'), // site_top | home_hero | home_between | home_bottom | category_page | offers_page
    deviceTarget: text('device_target').notNull().default('all'), // all | desktop | mobile
    bannerSize: text('banner_size').notNull().default('default'), // default | compact | medium | large | square | portrait | custom
    customWidth: text('custom_width'),
    customHeight: integer('custom_height'),
    customHeightMobile: integer('custom_height_mobile'),
    allowSound: boolean('allow_sound').notNull().default(true),
    startAt: timestamp('start_at', { withTimezone: true }),
    expiresAt: timestamp('expires_at', { withTimezone: true }),
    isActive: boolean('is_active').notNull().default(true),
    sortOrder: integer('sort_order').notNull().default(0),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('banners_active_placement_idx').on(table.isActive, table.placement, table.sortOrder)]
);

export const offers = pgTable(
  'offers',
  {
    id: serial('id').primaryKey(),
    title: text('title').notNull(),
    description: text('description'),
    imageUrl: text('image_url'),
    oldPrice: numeric('old_price', { precision: 12, scale: 2 }),
    newPrice: numeric('new_price', { precision: 12, scale: 2 }).notNull(),
    currency: text('currency').notNull().default('ر.س'),
    startAt: timestamp('start_at', { withTimezone: true }),
    expiresAt: timestamp('expires_at', { withTimezone: true }),
    isActive: boolean('is_active').notNull().default(true),
    providerName: text('provider_name'),
    advertisementId: integer('advertisement_id').references(() => advertisements.id, {
      onDelete: 'set null',
    }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('offers_active_expires_idx').on(table.isActive, table.expiresAt)]
);

export const pages = pgTable('pages', {
  id: serial('id').primaryKey(),
  title: text('title').notNull(),
  slug: text('slug').notNull().unique(),
  content: text('content').notNull(),
  featuredImage: text('featured_image'),
  metaDescription: text('meta_description'),
  extraData: jsonb('extra_data').$type<Record<string, unknown>>().default({}),
  isPublished: boolean('is_published').notNull().default(true),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export const settings = pgTable('settings', {
  id: serial('id').primaryKey(),
  settingKey: text('setting_key').notNull().unique(),
  settingValue: text('setting_value').notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export const advertisementRequests = pgTable(
  'advertisement_requests',
  {
    id: serial('id').primaryKey(),
    customerName: text('customer_name').notNull(),
    phone: text('phone').notNull(),
    whatsapp: text('whatsapp'),
    email: text('email'),
    city: text('city'),
    advertisementType: text('advertisement_type').notNull(),
    categoryName: text('category_name'),
    packageName: text('package_name'),
    durationDays: integer('duration_days'),
    isFeatured: boolean('is_featured').notNull().default(false),
    imageUrl: text('image_url'),
    requestDescription: text('request_description').notNull(),
    preferredContact: text('preferred_contact').notNull().default('whatsapp'),
    status: text('status').notNull().default('new'), // new | reviewing | contacted | approved | rejected | completed
    adminNotes: text('admin_notes'),
    convertedAdId: integer('converted_ad_id').references(() => advertisements.id, {
      onDelete: 'set null',
    }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('ad_requests_status_idx').on(table.status, table.createdAt)]
);

export const contactMessages = pgTable(
  'contact_messages',
  {
    id: serial('id').primaryKey(),
    name: text('name').notNull(),
    email: text('email'),
    phone: text('phone'),
    subject: text('subject').notNull(),
    message: text('message').notNull(),
    isRead: boolean('is_read').notNull().default(false),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('contact_messages_read_idx').on(table.isRead, table.createdAt)]
);

export const advertisementViews = pgTable(
  'advertisement_views',
  {
    id: serial('id').primaryKey(),
    advertisementId: integer('advertisement_id')
      .references(() => advertisements.id, { onDelete: 'cascade' })
      .notNull(),
    viewedAt: timestamp('viewed_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('ad_views_ad_date_idx').on(table.advertisementId, table.viewedAt)]
);

export const socialLinks = pgTable('social_links', {
  id: serial('id').primaryKey(),
  platform: text('platform').notNull(),
  url: text('url').notNull(),
  isActive: boolean('is_active').notNull().default(true),
  sortOrder: integer('sort_order').notNull().default(0),
});

export const auditLogs = pgTable(
  'audit_logs',
  {
    id: serial('id').primaryKey(),
    adminEmail: text('admin_email').notNull(),
    action: text('action').notNull(),
    entityType: text('entity_type').notNull(),
    entityId: text('entity_id'),
    details: jsonb('details').$type<Record<string, unknown>>().default({}),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('audit_logs_created_idx').on(table.createdAt)]
);

export const mediaFiles = pgTable('media_files', {
  id: serial('id').primaryKey(),
  filename: text('filename').notNull(),
  mimeType: text('mime_type').notNull(),
  dataBase64: text('data_base64').notNull(),
  sizeBytes: integer('size_bytes').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const aiTrainingEntries = pgTable(
  'ai_training_entries',
  {
    id: serial('id').primaryKey(),
    title: text('title').notNull(),
    category: text('category').notNull().default('general'),
    questionPattern: text('question_pattern'),
    answerGuidance: text('answer_guidance').notNull(),
    priority: integer('priority').notNull().default(0),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('ai_training_active_priority_idx').on(table.isActive, table.priority)]
);

export const notifications = pgTable(
  'notifications',
  {
    id: serial('id').primaryKey(),
    recipientType: text('recipient_type').notNull().default('customer'), // customer | admin | all
    notificationType: text('notification_type').notNull().default('announcement'), // ad_new | offer_new | request_new | message_new | announcement
    title: text('title').notNull(),
    body: text('body').notNull(),
    linkUrl: text('link_url'),
    playSound: boolean('play_sound').notNull().default(true),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('notifications_recipient_active_idx').on(
      table.recipientType,
      table.isActive,
      table.createdAt
    ),
  ]
);

export const mascotSettings = pgTable('mascot_settings', {
  id: serial('id').primaryKey(),
  enabled: boolean('enabled').notNull().default(true),
  floatingButtonEnabled: boolean('floating_button_enabled').notNull().default(true),
  defaultExpression: text('default_expression').notNull().default('neutral'),
  idleExpression: text('idle_expression').notNull().default('relaxed'),
  welcomeExpression: text('welcome_expression').notNull().default('welcome'),
  thinkingExpression: text('thinking_expression').notNull().default('thinking'),
  animationEnabled: boolean('animation_enabled').notNull().default(true),
  animationSpeed: text('animation_speed').notNull().default('normal'), // slow | normal | fast
  mascotSize: text('mascot_size').notNull().default('md'), // sm | md | lg
  mobileVisibility: boolean('mobile_visibility').notNull().default(true),
  desktopVisibility: boolean('desktop_visibility').notNull().default(true),
  greetingText: text('greeting_text')
    .notNull()
    .default('مرحباً بك! أنا دليل، مساعدك التفاعلي داخل المنصة.'),
  buttonPosition: text('button_position').notNull().default('bottom_left'), // bottom_left | bottom_right
  hasUnpublishedChanges: boolean('has_unpublished_changes').notNull().default(false),
  publishedAt: timestamp('published_at', { withTimezone: true }),
  updatedBy: text('updated_by'),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export const mascotExpressions = pgTable(
  'mascot_expressions',
  {
    id: serial('id').primaryKey(),
    nameAr: text('name_ar').notNull(),
    identifier: text('identifier').notNull().unique(),
    imagePath: text('image_path').notNull(),
    active: boolean('active').notNull().default(true),
    isSystem: boolean('is_system').notNull().default(false),
    sortOrder: integer('sort_order').notNull().default(0),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('mascot_expressions_active_sort_idx').on(table.active, table.sortOrder)]
);

export const mascotEventRules = pgTable(
  'mascot_event_rules',
  {
    id: serial('id').primaryKey(),
    ruleName: text('rule_name').notNull(),
    eventKey: text('event_key').notNull(),
    expressionId: integer('expression_id')
      .references(() => mascotExpressions.id, { onDelete: 'restrict' })
      .notNull(),
    priority: text('priority').notNull().default('low'), // critical | high | medium | low
    duration: integer('duration').notNull().default(3500), // ms; 0 = until operation completes / fallback
    cooldown: integer('cooldown').notNull().default(2000), // ms
    conditionConfig: jsonb('condition_config')
      .$type<Record<string, unknown>>()
      .notNull()
      .default({}),
    customMessage: text('custom_message'),
    active: boolean('active').notNull().default(true),
    isCustom: boolean('is_custom').notNull().default(false),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('mascot_rules_event_active_idx').on(table.eventKey, table.active, table.priority),
  ]
);

export const mascotEventLogs = pgTable(
  'mascot_event_logs',
  {
    id: serial('id').primaryKey(),
    eventKey: text('event_key').notNull(),
    expressionId: integer('expression_id').references(() => mascotExpressions.id, {
      onDelete: 'set null',
    }),
    priority: text('priority').notNull().default('low'),
    source: text('source').notNull().default('frontend'), // backend_verified | frontend | admin_test
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('mascot_event_logs_created_idx').on(table.createdAt)]
);

// Relations
export const categoriesRelations = relations(categories, ({ many }) => ({
  advertisements: many(advertisements),
}));

export const customersRelations = relations(customers, ({ many }) => ({
  advertisements: many(advertisements),
  packagePurchases: many(packagePurchases),
  paymentTransactions: many(paymentTransactions),
  advertisementCredits: many(advertisementCredits),
  violations: many(customerViolations),
  notifications: many(customerNotifications),
}));

export const advertisementsRelations = relations(advertisements, ({ one, many }) => ({
  category: one(categories, {
    fields: [advertisements.categoryId],
    references: [categories.id],
  }),
  customer: one(customers, {
    fields: [advertisements.customerId],
    references: [customers.id],
  }),
  images: many(advertisementImages),
  views: many(advertisementViews),
  offers: many(offers),
  reviews: many(advertisementReviews),
  editRequests: many(advertisementEditRequests),
  editHistory: many(advertisementEditHistory),
}));

export const advertisementImagesRelations = relations(advertisementImages, ({ one }) => ({
  advertisement: one(advertisements, {
    fields: [advertisementImages.advertisementId],
    references: [advertisements.id],
  }),
}));

export const advertisementViewsRelations = relations(advertisementViews, ({ one }) => ({
  advertisement: one(advertisements, {
    fields: [advertisementViews.advertisementId],
    references: [advertisements.id],
  }),
}));

export const offersRelations = relations(offers, ({ one }) => ({
  advertisement: one(advertisements, {
    fields: [offers.advertisementId],
    references: [advertisements.id],
  }),
}));

export const mascotEventRulesRelations = relations(mascotEventRules, ({ one }) => ({
  expression: one(mascotExpressions, {
    fields: [mascotEventRules.expressionId],
    references: [mascotExpressions.id],
  }),
}));

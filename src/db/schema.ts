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
    status: text('status').notNull().default('draft'), // draft | active | paused | expired | archived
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
    index('ads_type_idx').on(table.advertisementType),
    index('ads_city_idx').on(table.city),
    index('ads_featured_sort_idx').on(table.isFeatured, table.sortOrder),
    index('ads_created_at_idx').on(table.createdAt),
  ]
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
    title: text('title').notNull(),
    description: text('description'),
    mediaType: text('media_type').notNull().default('image'), // image | video
    imageUrl: text('image_url').notNull(),
    targetUrl: text('target_url'),
    placement: text('placement').notNull().default('home_hero'), // site_top | home_hero | home_between | home_bottom | category_page
    deviceTarget: text('device_target').notNull().default('all'), // all | desktop | mobile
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
    advertisementType: text('advertisement_type').notNull(),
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

// Relations
export const categoriesRelations = relations(categories, ({ many }) => ({
  advertisements: many(advertisements),
}));

export const advertisementsRelations = relations(advertisements, ({ one, many }) => ({
  category: one(categories, {
    fields: [advertisements.categoryId],
    references: [categories.id],
  }),
  images: many(advertisementImages),
  views: many(advertisementViews),
  offers: many(offers),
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

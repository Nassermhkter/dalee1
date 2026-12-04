import { asc, count, desc, eq } from 'drizzle-orm';
import { db } from '../db/index.ts';
import {
  auditLogs,
  mascotEventLogs,
  mascotEventRules,
  mascotExpressions,
  mascotSettings,
  settings,
} from '../db/schema.ts';
import type {
  MascotAnimationSpeed,
  MascotButtonPosition,
  MascotEventRuleItem,
  MascotExpressionItem,
  MascotPriority,
  MascotPublishedBundle,
  MascotRuleConditionConfig,
  MascotSettingsConfig,
  MascotSizePreset,
} from '../types/daleel.ts';

export const MASCOT_PUBLISHED_SETTING_KEY = 'mascot_published_bundle';

export const FRONTEND_ALLOWED_MASCOT_EVENTS = new Set<string>([
  'first_visit',
  'assistant_open',
  'assistant_processing',
  'assistant_searching',
  'assistant_preparing',
  'assistant_success',
  'assistant_error',
  'assistant_no_answer',
  'user_inactive',
  'no_active_event',
]);

export interface MascotCatalogEventDef {
  eventKey: string;
  labelAr: string;
  source: 'frontend' | 'backend_verified';
  suggestedPriority: MascotPriority;
}

export const MASCOT_CATALOG_EVENTS: MascotCatalogEventDef[] = [
  { eventKey: 'first_visit', labelAr: 'أول زيارة للمنصة', source: 'frontend', suggestedPriority: 'low' },
  { eventKey: 'assistant_open', labelAr: 'فتح نافذة المساعد', source: 'frontend', suggestedPriority: 'low' },
  { eventKey: 'assistant_processing', labelAr: 'المساعد يعالج سؤالاً', source: 'frontend', suggestedPriority: 'medium' },
  { eventKey: 'assistant_searching', labelAr: 'المساعد يبحث في المنصة', source: 'frontend', suggestedPriority: 'medium' },
  { eventKey: 'assistant_preparing', labelAr: 'المساعد يجهز الإجابة', source: 'frontend', suggestedPriority: 'medium' },
  { eventKey: 'assistant_success', labelAr: 'نجاح رد المساعد', source: 'frontend', suggestedPriority: 'medium' },
  { eventKey: 'assistant_error', labelAr: 'خطأ في المساعد الذكي', source: 'frontend', suggestedPriority: 'critical' },
  { eventKey: 'assistant_no_answer', labelAr: 'المساعد لم يجد إجابة مباشرة', source: 'frontend', suggestedPriority: 'medium' },
  { eventKey: 'user_inactive', labelAr: 'خمول المستخدم لفترة طويلة', source: 'frontend', suggestedPriority: 'low' },
  { eventKey: 'no_active_event', labelAr: 'عدم وجود حدث نشط (الافتراضي)', source: 'frontend', suggestedPriority: 'low' },
  { eventKey: 'ad_submitted', labelAr: 'إرسال إعلان جديد بنجاح', source: 'backend_verified', suggestedPriority: 'high' },
  { eventKey: 'ad_approved', labelAr: 'اعتماد الإعلان', source: 'backend_verified', suggestedPriority: 'high' },
  { eventKey: 'ad_published', labelAr: 'نشر الإعلان وتفعيله', source: 'backend_verified', suggestedPriority: 'high' },
  { eventKey: 'ad_rejected', labelAr: 'رفض الإعلان', source: 'backend_verified', suggestedPriority: 'high' },
  { eventKey: 'important_warning', labelAr: 'تلقي تنبيه أو تحذير مهم', source: 'backend_verified', suggestedPriority: 'critical' },
  { eventKey: 'registration_success', labelAr: 'إتمام تسجيل العميل بنجاح', source: 'backend_verified', suggestedPriority: 'high' },
  { eventKey: 'login_success', labelAr: 'تسجيل دخول العميل بنجاح', source: 'backend_verified', suggestedPriority: 'low' },
  { eventKey: 'package_purchased', labelAr: 'شراء باقة إعلانات بنجاح', source: 'backend_verified', suggestedPriority: 'high' },
  { eventKey: 'payment_confirmed', labelAr: 'تأكيد الدفع وتفعيل الباقة', source: 'backend_verified', suggestedPriority: 'high' },
  { eventKey: 'payment_failed', labelAr: 'فشل أو رفض الدفع', source: 'backend_verified', suggestedPriority: 'critical' },
  { eventKey: 'package_expiring', labelAr: 'اقتراب انتهاء صلاحية الباقة', source: 'backend_verified', suggestedPriority: 'medium' },
  { eventKey: 'package_expired', labelAr: 'انتهاء صلاحية الباقة', source: 'backend_verified', suggestedPriority: 'high' },
  { eventKey: 'ad_limit_reached', labelAr: 'الوصول إلى الحد الأقصى للإعلانات/الرصيد', source: 'backend_verified', suggestedPriority: 'critical' },
  { eventKey: 'profile_updated', labelAr: 'تحديث الملف الشخصي بنجاح', source: 'backend_verified', suggestedPriority: 'low' },
];

export const INITIAL_MASCOT_EXPRESSIONS: Array<{
  identifier: string;
  nameAr: string;
  imagePath: string;
  sortOrder: number;
}> = [
  { identifier: 'welcome', nameAr: 'مرحب', imagePath: '/mascots/daleel_welcome.png', sortOrder: 1 },
  { identifier: 'happy', nameAr: 'سعيد جداً', imagePath: '/mascots/daleel_happy.png', sortOrder: 2 },
  { identifier: 'excited', nameAr: 'متحمس', imagePath: '/mascots/daleel_excited.png', sortOrder: 3 },
  { identifier: 'thinking', nameAr: 'مفكر', imagePath: '/mascots/daleel_thinking.png', sortOrder: 4 },
  { identifier: 'curious', nameAr: 'فضولي', imagePath: '/mascots/daleel_curious.png', sortOrder: 5 },
  { identifier: 'surprised', nameAr: 'مندهش / تنبيه', imagePath: '/mascots/daleel_surprised.png', sortOrder: 6 },
  { identifier: 'confident', nameAr: 'واثق', imagePath: '/mascots/daleel_confident.png', sortOrder: 7 },
  { identifier: 'laughing', nameAr: 'ضاحك', imagePath: '/mascots/daleel_laughing.png', sortOrder: 8 },
  { identifier: 'relaxed', nameAr: 'مرتاح', imagePath: '/mascots/daleel_relaxed.png', sortOrder: 9 },
  { identifier: 'working', nameAr: 'يعمل / ينجز مهمة', imagePath: '/mascots/daleel_working.png', sortOrder: 10 },
  { identifier: 'neutral', nameAr: 'عادي / محايد', imagePath: '/mascots/daleel_neutral.png', sortOrder: 11 },
  { identifier: 'sad', nameAr: 'حزين', imagePath: '/mascots/daleel_sad.png', sortOrder: 12 },
  { identifier: 'angry', nameAr: 'غاضب', imagePath: '/mascots/daleel_angry.png', sortOrder: 13 },
  { identifier: 'tired', nameAr: 'متعب', imagePath: '/mascots/daleel_tired.png', sortOrder: 14 },
  { identifier: 'loving', nameAr: 'محب', imagePath: '/mascots/daleel_loving.png', sortOrder: 15 },
  { identifier: 'achievement', nameAr: 'تحقيق إنجاز', imagePath: '/mascots/daleel_achievement.png', sortOrder: 16 },
];

export const INITIAL_MASCOT_EVENT_RULES: Array<{
  ruleName: string;
  eventKey: string;
  expressionIdentifier: string;
  priority: MascotPriority;
  duration: number;
  cooldown: number;
  conditionConfig: MascotRuleConditionConfig;
  customMessage: string | null;
}> = [
  {
    ruleName: 'الترحيب بأول زيارة للمنصة',
    eventKey: 'first_visit',
    expressionIdentifier: 'welcome',
    priority: 'low',
    duration: 4200,
    cooldown: 60000,
    conditionConfig: { onlyFirstVisit: true },
    customMessage: 'أهلاً بك في منصة دليل! أنا هنا لمساعدتك في البحث عن الإعلانات والفرص.',
  },
  {
    ruleName: 'فتح نافذة المساعد الذكي',
    eventKey: 'assistant_open',
    expressionIdentifier: 'welcome',
    priority: 'low',
    duration: 3000,
    cooldown: 2000,
    conditionConfig: {},
    customMessage: null,
  },
  {
    ruleName: 'معالجة سؤال في المساعد',
    eventKey: 'assistant_processing',
    expressionIdentifier: 'thinking',
    priority: 'medium',
    duration: 0,
    cooldown: 500,
    conditionConfig: { untilFinished: true },
    customMessage: 'أقوم بتحليل استفسارك الآن...',
  },
  {
    ruleName: 'بحث المساعد في بيانات المنصة',
    eventKey: 'assistant_searching',
    expressionIdentifier: 'curious',
    priority: 'medium',
    duration: 0,
    cooldown: 500,
    conditionConfig: { untilFinished: true },
    customMessage: 'أبحث في أحدث الإعلانات والعروض...',
  },
  {
    ruleName: 'تجهيز إجابة المساعد',
    eventKey: 'assistant_preparing',
    expressionIdentifier: 'thinking',
    priority: 'medium',
    duration: 0,
    cooldown: 500,
    conditionConfig: { untilFinished: true },
    customMessage: null,
  },
  {
    ruleName: 'نجاح استجابة المساعد',
    eventKey: 'assistant_success',
    expressionIdentifier: 'happy',
    priority: 'medium',
    duration: 3500,
    cooldown: 1500,
    conditionConfig: {},
    customMessage: null,
  },
  {
    ruleName: 'إرسال إعلان جديد بنجاح',
    eventKey: 'ad_submitted',
    expressionIdentifier: 'excited',
    priority: 'high',
    duration: 4500,
    cooldown: 2500,
    conditionConfig: { requireAuth: true },
    customMessage: 'تم إرسال إعلانك بنجاح وهو الآن قيد المراجعة!',
  },
  {
    ruleName: 'اعتماد الإعلان من الإدارة',
    eventKey: 'ad_approved',
    expressionIdentifier: 'happy',
    priority: 'high',
    duration: 4500,
    cooldown: 2500,
    conditionConfig: { requireAuth: true },
    customMessage: 'مبارك! تم اعتماد إعلانك بنجاح.',
  },
  {
    ruleName: 'نشر الإعلان على المنصة',
    eventKey: 'ad_published',
    expressionIdentifier: 'achievement',
    priority: 'high',
    duration: 5000,
    cooldown: 3000,
    conditionConfig: { requireAuth: true },
    customMessage: 'تم نشر إعلانك وأصبح متاحاً لجميع الزوار!',
  },
  {
    ruleName: 'رفض الإعلان',
    eventKey: 'ad_rejected',
    expressionIdentifier: 'sad',
    priority: 'high',
    duration: 5000,
    cooldown: 3000,
    conditionConfig: { requireAuth: true },
    customMessage: 'نعتذر، تم رفض الإعلان. يرجى مراجعة ملاحظات الإدارة.',
  },
  {
    ruleName: 'استلام تحذير أو تنبيه مهم',
    eventKey: 'important_warning',
    expressionIdentifier: 'surprised',
    priority: 'critical',
    duration: 5000,
    cooldown: 3000,
    conditionConfig: {},
    customMessage: 'تنبيه مهم في حسابك، يرجى التحقق من التفاصيل.',
  },
  {
    ruleName: 'إتمام تسجيل العميل بنجاح',
    eventKey: 'registration_success',
    expressionIdentifier: 'happy',
    priority: 'high',
    duration: 4500,
    cooldown: 3000,
    conditionConfig: {},
    customMessage: 'أهلاً بك عضواً جديداً في عائلة دليل!',
  },
  {
    ruleName: 'تسجيل الدخول بنجاح',
    eventKey: 'login_success',
    expressionIdentifier: 'welcome',
    priority: 'low',
    duration: 3500,
    cooldown: 3000,
    conditionConfig: {},
    customMessage: 'مرحباً بعودتك إلى دليل!',
  },
  {
    ruleName: 'شراء باقة إعلانية بنجاح',
    eventKey: 'package_purchased',
    expressionIdentifier: 'excited',
    priority: 'high',
    duration: 4500,
    cooldown: 3000,
    conditionConfig: { requireAuth: true },
    customMessage: 'تم تسجيل طلب الباقة بنجاح! بانتظار تأكيد الدفع.',
  },
  {
    ruleName: 'تأكيد الدفع بنجاح',
    eventKey: 'payment_confirmed',
    expressionIdentifier: 'achievement',
    priority: 'high',
    duration: 4500,
    cooldown: 3000,
    conditionConfig: { requireAuth: true },
    customMessage: 'تم تأكيد الدفع وإضافة رصيد الإعلانات لحسابك!',
  },
  {
    ruleName: 'فشل أو رفض عملية الدفع',
    eventKey: 'payment_failed',
    expressionIdentifier: 'sad',
    priority: 'critical',
    duration: 5000,
    cooldown: 3000,
    conditionConfig: { requireAuth: true },
    customMessage: 'لم يتم تأكيد الدفع، يرجى التحقق من بيانات الإيصال.',
  },
  {
    ruleName: 'اقتراب انتهاء صلاحية الباقة',
    eventKey: 'package_expiring',
    expressionIdentifier: 'thinking',
    priority: 'medium',
    duration: 4500,
    cooldown: 15000,
    conditionConfig: { requireAuth: true },
    customMessage: 'باقتك على وشك الانتهاء، ننصح بتجديدها للاستمرار.',
  },
  {
    ruleName: 'انتهاء صلاحية الباقة',
    eventKey: 'package_expired',
    expressionIdentifier: 'sad',
    priority: 'high',
    duration: 5000,
    cooldown: 15000,
    conditionConfig: { requireAuth: true },
    customMessage: 'انتهت صلاحية باقتك الحالية.',
  },
  {
    ruleName: 'بلوغ الحد الأقصى للإعلانات أو الرصيد',
    eventKey: 'ad_limit_reached',
    expressionIdentifier: 'surprised',
    priority: 'critical',
    duration: 5000,
    cooldown: 5000,
    conditionConfig: { requireAuth: true },
    customMessage: 'وصلت إلى الحد الأقصى المتاح من رصيد الإعلانات.',
  },
  {
    ruleName: 'تحديث الملف الشخصي بنجاح',
    eventKey: 'profile_updated',
    expressionIdentifier: 'happy',
    priority: 'low',
    duration: 3500,
    cooldown: 2000,
    conditionConfig: { requireAuth: true },
    customMessage: 'تم تحديث بيانات ملفك الشخصي بنجاح.',
  },
  {
    ruleName: 'حدوث خطأ في المساعد الذكي',
    eventKey: 'assistant_error',
    expressionIdentifier: 'surprised',
    priority: 'critical',
    duration: 4500,
    cooldown: 2000,
    conditionConfig: {},
    customMessage: 'عذراً، واجهت مشكلة مؤقتة أثناء المعالجة.',
  },
  {
    ruleName: 'عدم توفر إجابة لدى المساعد',
    eventKey: 'assistant_no_answer',
    expressionIdentifier: 'thinking',
    priority: 'medium',
    duration: 4000,
    cooldown: 2000,
    conditionConfig: {},
    customMessage: null,
  },
  {
    ruleName: 'خمول المستخدم لفترة طويلة',
    eventKey: 'user_inactive',
    expressionIdentifier: 'relaxed',
    priority: 'low',
    duration: 6000,
    cooldown: 30000,
    conditionConfig: { inactivitySeconds: 90 },
    customMessage: null,
  },
  {
    ruleName: 'الحالة الافتراضية (لا يوجد حدث نشط)',
    eventKey: 'no_active_event',
    expressionIdentifier: 'neutral',
    priority: 'low',
    duration: 0,
    cooldown: 0,
    conditionConfig: {},
    customMessage: null,
  },
];

let mascotSeedPromise: Promise<void> | null = null;

function mapSettingsRow(row: typeof mascotSettings.$inferSelect): MascotSettingsConfig {
  return {
    id: row.id,
    enabled: row.enabled,
    floatingButtonEnabled: row.floatingButtonEnabled,
    defaultExpression: row.defaultExpression,
    idleExpression: row.idleExpression,
    welcomeExpression: row.welcomeExpression,
    thinkingExpression: row.thinkingExpression,
    animationEnabled: row.animationEnabled,
    animationSpeed: (['slow', 'normal', 'fast'].includes(row.animationSpeed)
      ? row.animationSpeed
      : 'normal') as MascotAnimationSpeed,
    mascotSize: (['sm', 'md', 'lg'].includes(row.mascotSize)
      ? row.mascotSize
      : 'md') as MascotSizePreset,
    mobileVisibility: row.mobileVisibility,
    desktopVisibility: row.desktopVisibility,
    greetingText: row.greetingText,
    buttonPosition: (row.buttonPosition === 'bottom_right'
      ? 'bottom_right'
      : 'bottom_left') as MascotButtonPosition,
    hasUnpublishedChanges: row.hasUnpublishedChanges,
    publishedAt: row.publishedAt ? row.publishedAt.toISOString() : null,
    updatedBy: row.updatedBy ?? null,
    updatedAt: row.updatedAt ? row.updatedAt.toISOString() : undefined,
  };
}

export async function getDraftMascotState(): Promise<{
  settings: MascotSettingsConfig;
  expressions: MascotExpressionItem[];
  rules: MascotEventRuleItem[];
}> {
  await ensureMascotDefaults();

  const [settingsRows, exprRows, ruleRows] = await Promise.all([
    db.select().from(mascotSettings).orderBy(asc(mascotSettings.id)).limit(1),
    db
      .select()
      .from(mascotExpressions)
      .orderBy(asc(mascotExpressions.sortOrder), asc(mascotExpressions.id)),
    db
      .select({
        id: mascotEventRules.id,
        ruleName: mascotEventRules.ruleName,
        eventKey: mascotEventRules.eventKey,
        expressionId: mascotEventRules.expressionId,
        expressionIdentifier: mascotExpressions.identifier,
        expressionNameAr: mascotExpressions.nameAr,
        expressionImagePath: mascotExpressions.imagePath,
        priority: mascotEventRules.priority,
        duration: mascotEventRules.duration,
        cooldown: mascotEventRules.cooldown,
        conditionConfig: mascotEventRules.conditionConfig,
        customMessage: mascotEventRules.customMessage,
        active: mascotEventRules.active,
        isCustom: mascotEventRules.isCustom,
        createdAt: mascotEventRules.createdAt,
        updatedAt: mascotEventRules.updatedAt,
      })
      .from(mascotEventRules)
      .leftJoin(mascotExpressions, eq(mascotEventRules.expressionId, mascotExpressions.id))
      .orderBy(asc(mascotEventRules.id)),
  ]);

  const mappedSettings = mapSettingsRow(settingsRows[0]);
  const mappedExpressions: MascotExpressionItem[] = exprRows.map((e) => ({
    id: e.id,
    nameAr: e.nameAr,
    identifier: e.identifier,
    imagePath: e.imagePath,
    active: e.active,
    isSystem: e.isSystem,
    sortOrder: e.sortOrder,
    createdAt: e.createdAt.toISOString(),
    updatedAt: e.updatedAt.toISOString(),
  }));

  const mappedRules: MascotEventRuleItem[] = ruleRows.map((r) => ({
    id: r.id,
    ruleName: r.ruleName,
    eventKey: r.eventKey,
    expressionId: r.expressionId,
    expressionIdentifier: r.expressionIdentifier ?? undefined,
    expressionNameAr: r.expressionNameAr ?? undefined,
    expressionImagePath: r.expressionImagePath ?? undefined,
    priority: (['critical', 'high', 'medium', 'low'].includes(r.priority)
      ? r.priority
      : 'low') as MascotPriority,
    duration: r.duration,
    cooldown: r.cooldown,
    conditionConfig: (r.conditionConfig || {}) as MascotRuleConditionConfig,
    customMessage: r.customMessage ?? null,
    active: r.active,
    isCustom: r.isCustom,
    createdAt: r.createdAt.toISOString(),
    updatedAt: r.updatedAt.toISOString(),
  }));

  return {
    settings: mappedSettings,
    expressions: mappedExpressions,
    rules: mappedRules,
  };
}

export async function publishMascotChanges(adminEmail: string): Promise<MascotPublishedBundle> {
  const draft = await getDraftMascotState();
  const now = new Date();
  const activeExprIds = new Set(draft.expressions.filter((e) => e.active).map((e) => e.id));

  const publishedBundle: MascotPublishedBundle = {
    settings: {
      ...draft.settings,
      hasUnpublishedChanges: false,
      publishedAt: now.toISOString(),
      updatedBy: adminEmail,
    },
    expressions: draft.expressions.filter((e) => e.active),
    rules: draft.rules.filter((r) => r.active && activeExprIds.has(r.expressionId)),
    publishedAt: now.toISOString(),
  };

  await db
    .insert(settings)
    .values({
      settingKey: MASCOT_PUBLISHED_SETTING_KEY,
      settingValue: JSON.stringify(publishedBundle),
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: settings.settingKey,
      set: {
        settingValue: JSON.stringify(publishedBundle),
        updatedAt: now,
      },
    });

  if (draft.settings.id) {
    await db
      .update(mascotSettings)
      .set({
        hasUnpublishedChanges: false,
        publishedAt: now,
        updatedBy: adminEmail,
        updatedAt: now,
      })
      .where(eq(mascotSettings.id, draft.settings.id));
  }

  await db.insert(auditLogs).values({
    adminEmail,
    action: 'publish_mascot_config',
    entityType: 'mascot',
    entityId: 'published_bundle',
    details: {
      expressionsCount: publishedBundle.expressions.length,
      rulesCount: publishedBundle.rules.length,
      enabled: publishedBundle.settings.enabled,
    },
  });

  return publishedBundle;
}

export async function markMascotDraftDirty(adminEmail: string): Promise<void> {
  const [row] = await db.select({ id: mascotSettings.id }).from(mascotSettings).limit(1);
  if (row) {
    await db
      .update(mascotSettings)
      .set({
        hasUnpublishedChanges: true,
        updatedBy: adminEmail,
        updatedAt: new Date(),
      })
      .where(eq(mascotSettings.id, row.id));
  }
}

export async function getPublishedMascotBundle(): Promise<MascotPublishedBundle> {
  await ensureMascotDefaults();
  const [row] = await db
    .select()
    .from(settings)
    .where(eq(settings.settingKey, MASCOT_PUBLISHED_SETTING_KEY))
    .limit(1);

  if (row?.settingValue) {
    try {
      const parsed = JSON.parse(row.settingValue) as MascotPublishedBundle;
      if (parsed && parsed.settings && Array.isArray(parsed.expressions) && Array.isArray(parsed.rules)) {
        return parsed;
      }
    } catch {
      // fall through to republish defaults
    }
  }

  return publishMascotChanges('system@daleel.local');
}

export async function ensureMascotDefaults(): Promise<void> {
  if (!mascotSeedPromise) {
    mascotSeedPromise = (async () => {
      const [{ value: settingsCount }] = await db.select({ value: count() }).from(mascotSettings);
      if (settingsCount === 0) {
        await db.insert(mascotSettings).values({
          enabled: true,
          floatingButtonEnabled: true,
          defaultExpression: 'neutral',
          idleExpression: 'relaxed',
          welcomeExpression: 'welcome',
          thinkingExpression: 'thinking',
          animationEnabled: true,
          animationSpeed: 'normal',
          mascotSize: 'md',
          mobileVisibility: true,
          desktopVisibility: true,
          greetingText: 'مرحباً بك! أنا دليل، مساعدك الذكي التفاعلي داخل المنصة.',
          buttonPosition: 'bottom_left',
          hasUnpublishedChanges: false,
          publishedAt: new Date(),
          updatedBy: 'system',
        });
      }

      const existingExprs = await db.select().from(mascotExpressions);
      const exprByIdent = new Map<string, number>();
      for (const e of existingExprs) {
        exprByIdent.set(e.identifier, e.id);
      }

      for (const item of INITIAL_MASCOT_EXPRESSIONS) {
        if (!exprByIdent.has(item.identifier)) {
          const [inserted] = await db
            .insert(mascotExpressions)
            .values({
              nameAr: item.nameAr,
              identifier: item.identifier,
              imagePath: item.imagePath,
              active: true,
              isSystem: true,
              sortOrder: item.sortOrder,
            })
            .onConflictDoNothing({ target: mascotExpressions.identifier })
            .returning({ id: mascotExpressions.id });
          if (inserted) {
            exprByIdent.set(item.identifier, inserted.id);
          }
        }
      }

      const [{ value: rulesCount }] = await db.select({ value: count() }).from(mascotEventRules);
      if (rulesCount === 0) {
        const rowsToInsert = INITIAL_MASCOT_EVENT_RULES.map((r) => {
          const exprId =
            exprByIdent.get(r.expressionIdentifier) ||
            exprByIdent.get('neutral') ||
            Array.from(exprByIdent.values())[0];
          return {
            ruleName: r.ruleName,
            eventKey: r.eventKey,
            expressionId: exprId,
            priority: r.priority,
            duration: r.duration,
            cooldown: r.cooldown,
            conditionConfig: r.conditionConfig as Record<string, unknown>,
            customMessage: r.customMessage,
            active: true,
            isCustom: false,
          };
        });
        if (rowsToInsert.length > 0) {
          await db.insert(mascotEventRules).values(rowsToInsert);
        }
      }

      const [existingPublished] = await db
        .select({ settingKey: settings.settingKey })
        .from(settings)
        .where(eq(settings.settingKey, MASCOT_PUBLISHED_SETTING_KEY))
        .limit(1);

      if (!existingPublished) {
        const [sRow] = await db.select().from(mascotSettings).orderBy(asc(mascotSettings.id)).limit(1);
        const exprRows = await db
          .select()
          .from(mascotExpressions)
          .where(eq(mascotExpressions.active, true))
          .orderBy(asc(mascotExpressions.sortOrder), asc(mascotExpressions.id));
        const ruleRows = await db
          .select({
            id: mascotEventRules.id,
            ruleName: mascotEventRules.ruleName,
            eventKey: mascotEventRules.eventKey,
            expressionId: mascotEventRules.expressionId,
            expressionIdentifier: mascotExpressions.identifier,
            expressionNameAr: mascotExpressions.nameAr,
            expressionImagePath: mascotExpressions.imagePath,
            priority: mascotEventRules.priority,
            duration: mascotEventRules.duration,
            cooldown: mascotEventRules.cooldown,
            conditionConfig: mascotEventRules.conditionConfig,
            customMessage: mascotEventRules.customMessage,
            active: mascotEventRules.active,
            isCustom: mascotEventRules.isCustom,
          })
          .from(mascotEventRules)
          .leftJoin(mascotExpressions, eq(mascotEventRules.expressionId, mascotExpressions.id))
          .where(eq(mascotEventRules.active, true))
          .orderBy(asc(mascotEventRules.id));

        const bundle: MascotPublishedBundle = {
          settings: mapSettingsRow(sRow),
          expressions: exprRows.map((e) => ({
            id: e.id,
            nameAr: e.nameAr,
            identifier: e.identifier,
            imagePath: e.imagePath,
            active: e.active,
            isSystem: e.isSystem,
            sortOrder: e.sortOrder,
          })),
          rules: ruleRows.map((r) => ({
            id: r.id,
            ruleName: r.ruleName,
            eventKey: r.eventKey,
            expressionId: r.expressionId,
            expressionIdentifier: r.expressionIdentifier ?? undefined,
            expressionNameAr: r.expressionNameAr ?? undefined,
            expressionImagePath: r.expressionImagePath ?? undefined,
            priority: (['critical', 'high', 'medium', 'low'].includes(r.priority)
              ? r.priority
              : 'low') as MascotPriority,
            duration: r.duration,
            cooldown: r.cooldown,
            conditionConfig: (r.conditionConfig || {}) as MascotRuleConditionConfig,
            customMessage: r.customMessage ?? null,
            active: r.active,
            isCustom: r.isCustom,
          })),
          publishedAt: new Date().toISOString(),
        };

        await db
          .insert(settings)
          .values({
            settingKey: MASCOT_PUBLISHED_SETTING_KEY,
            settingValue: JSON.stringify(bundle),
          })
          .onConflictDoNothing({ target: settings.settingKey });
      }
    })().catch((err) => {
      mascotSeedPromise = null;
      throw err;
    });
  }
  return mascotSeedPromise;
}

export async function recordMascotEventLog(input: {
  eventKey: string;
  expressionId?: number | null;
  priority?: MascotPriority;
  source: 'backend_verified' | 'frontend' | 'admin_test';
}): Promise<void> {
  try {
    let resolvedExprId = input.expressionId ?? null;
    let resolvedPriority = input.priority ?? 'low';

    if (!resolvedExprId) {
      const [rule] = await db
        .select({
          expressionId: mascotEventRules.expressionId,
          priority: mascotEventRules.priority,
        })
        .from(mascotEventRules)
        .where(eq(mascotEventRules.eventKey, input.eventKey))
        .limit(1);
      if (rule) {
        resolvedExprId = rule.expressionId;
        if (!input.priority && ['critical', 'high', 'medium', 'low'].includes(rule.priority)) {
          resolvedPriority = rule.priority as MascotPriority;
        }
      }
    }

    await db.insert(mascotEventLogs).values({
      eventKey: input.eventKey.slice(0, 80),
      expressionId: resolvedExprId,
      priority: resolvedPriority,
      source: input.source,
    });
  } catch (err) {
    console.error('Mascot event log error:', err);
  }
}

export async function getRecentMascotLogs(limit = 40) {
  const rows = await db
    .select({
      id: mascotEventLogs.id,
      eventKey: mascotEventLogs.eventKey,
      expressionId: mascotEventLogs.expressionId,
      expressionNameAr: mascotExpressions.nameAr,
      expressionIdentifier: mascotExpressions.identifier,
      priority: mascotEventLogs.priority,
      source: mascotEventLogs.source,
      createdAt: mascotEventLogs.createdAt,
    })
    .from(mascotEventLogs)
    .leftJoin(mascotExpressions, eq(mascotEventLogs.expressionId, mascotExpressions.id))
    .orderBy(desc(mascotEventLogs.id))
    .limit(limit);

  return rows.map((r) => ({
    ...r,
    createdAt: r.createdAt.toISOString(),
  }));
}

export function sanitizeSvgMarkup(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 512 * 1024) {
    throw new Error('حجم ملف SVG غير صالح أو يتجاوز الحد المسموح (512 كيلوبايت)');
  }
  if (!/<svg[\s>]/i.test(trimmed) || !/<\/svg>/i.test(trimmed)) {
    throw new Error('ملف SVG غير صالح');
  }

  let cleaned = trimmed
    // Strip XML processing instructions / DOCTYPE / entity declarations
    .replace(/<!DOCTYPE[\s\S]*?>/gi, '')
    .replace(/<!ENTITY[\s\S]*?>/gi, '')
    // Strip dangerous executable / embedded tags
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '')
    .replace(/<script[^>]*\/?>/gi, '')
    .replace(/<foreignObject[\s\S]*?>[\s\S]*?<\/foreignObject>/gi, '')
    .replace(/<iframe[\s\S]*?>[\s\S]*?<\/iframe>/gi, '')
    .replace(/<object[\s\S]*?>[\s\S]*?<\/object>/gi, '')
    .replace(/<embed[^>]*\/?>/gi, '')
    .replace(/<link[^>]*\/?>/gi, '')
    .replace(/<meta[^>]*\/?>/gi, '')
    // Strip SMIL animation elements that can mutate href/attributes
    .replace(/<animate[\s\S]*?>[\s\S]*?<\/animate>/gi, '')
    .replace(/<animate[^>]*\/?>/gi, '')
    .replace(/<set[^>]*\/?>/gi, '')
    // Strip style blocks with external @import/url or expression
    .replace(/<style[\s\S]*?>([\s\S]*?)<\/style>/gi, (_m, cssBody: string) => {
      if (/@import|expression\s*\(|javascript:|url\s*\(/i.test(cssBody)) {
        return '';
      }
      return `<style>${cssBody}</style>`;
    })
    // Strip inline on* event handlers
    .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    // Strip dangerous href / xlink:href / src attributes pointing externally or using scripts
    .replace(
      /\s(?:xlink:)?(?:href|src)\s*=\s*(?:"([^"]*)"|'([^']*)')/gi,
      (full, dq: string, sq: string) => {
        const val = (dq ?? sq ?? '').trim();
        if (val.startsWith('#')) return full;
        return '';
      }
    )
    // Strip javascript: / data:text/html inside attributes
    .replace(/(?:javascript|vbscript):/gi, '')
    .replace(/data\s*:\s*text\/html/gi, '');

  if (!/<svg[\s>]/i.test(cleaned)) {
    throw new Error('تعذر تعقيم ملف SVG بأمان');
  }

  return cleaned;
}

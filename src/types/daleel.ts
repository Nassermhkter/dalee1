export type AdType = 'job' | 'product' | 'store' | 'real_estate' | 'service' | 'general';
export type AdStatus =
  | 'draft'
  | 'active'
  | 'paused'
  | 'expired'
  | 'archived'
  | 'pending_review'
  | 'rejected'
  | 'revision_requested'
  | 'suspended';
export type RequestStatus = 'new' | 'reviewing' | 'contacted' | 'approved' | 'rejected' | 'completed';
export type CustomerStatus = 'active' | 'suspended' | 'banned';
export type PaymentMethodType = 'bank_transfer' | 'wallet' | 'cash' | 'manual';
export type PaymentStatus = 'pending' | 'under_review' | 'approved' | 'rejected' | 'cancelled' | 'refunded';
export type PurchaseStatus = 'pending' | 'active' | 'expired' | 'cancelled' | 'refunded';
export type EditRequestStatus = 'pending' | 'approved' | 'rejected' | 'clarification_needed' | 'completed';
export type BannerPlacement =
  | 'site_top'
  | 'home_hero'
  | 'home_between'
  | 'home_bottom'
  | 'category_page'
  | 'offers_page'
  | 'popup';
export type BannerMediaType = 'image' | 'video';
export type BannerSizePreset =
  | 'default'
  | 'compact'
  | 'medium'
  | 'large'
  | 'square'
  | 'portrait'
  | 'custom';
export type DeviceTarget = 'all' | 'desktop' | 'mobile';

export interface Category {
  id: number;
  name: string;
  slug: string;
  description: string | null;
  icon: string;
  image: string | null;
  isActive: boolean;
  sortOrder: number;
  activeCount?: number;
  adsCount?: number;
}

export interface Advertisement {
  id: number;
  title: string;
  slug: string;
  description: string;
  advertisementType: AdType;
  categoryId: number;
  categoryName?: string;
  categorySlug?: string;
  mainImage: string | null;
  price: string | null;
  oldPrice: string | null;
  currency: string;
  city: string | null;
  location: string | null;
  advertiserName: string | null;
  contactPhone: string | null;
  whatsapp: string | null;
  externalUrl: string | null;
  customFields: Record<string, any>;
  isFeatured: boolean;
  status: AdStatus;
  startAt: string;
  expiresAt: string | null;
  viewCount: number;
  sortOrder?: number;
  customerId?: number | null;
  packagePurchaseId?: number | null;
  creditAllocationId?: number | null;
  customerEditCount?: number;
  adminFinalEditRequested?: boolean;
  adminFinalEditUsed?: boolean;
  editingLocked?: boolean;
  reviewNotes?: string | null;
  reviewedAt?: string | null;
  suspendedReason?: string | null;
  createdAt: string;
  updatedAt?: string;
}

export interface AdvertisementImage {
  id: number;
  advertisementId: number;
  imageUrl: string;
  sortOrder: number;
}

export interface Banner {
  id: number;
  title: string;
  description: string | null;
  mediaType?: BannerMediaType;
  imageUrl: string;
  targetUrl: string | null;
  placement: BannerPlacement;
  deviceTarget: DeviceTarget;
  bannerSize?: BannerSizePreset;
  customWidth?: string | null;
  customHeight?: number | null;
  customHeightMobile?: number | null;
  allowSound?: boolean;
  startAt: string | null;
  expiresAt: string | null;
  isActive: boolean;
  sortOrder: number;
}

export type NotificationRecipient = 'customer' | 'admin' | 'all';
export type NotificationKind = 'ad_new' | 'offer_new' | 'request_new' | 'message_new' | 'announcement';
export type NotificationTone = 'chime' | 'bell' | 'soft';

export interface NotificationItem {
  id: number;
  recipientType: NotificationRecipient;
  notificationType: NotificationKind;
  title: string;
  body: string;
  linkUrl: string | null;
  playSound: boolean;
  isActive: boolean;
  createdAt: string;
}

export interface Offer {
  id: number;
  title: string;
  description: string | null;
  imageUrl: string | null;
  oldPrice: string | null;
  newPrice: string;
  currency: string;
  startAt: string | null;
  expiresAt: string | null;
  isActive: boolean;
  providerName?: string | null;
  advertisementId: number | null;
  adSlug?: string | null;
  adTitle?: string | null;
  advertiserName?: string | null;
  city?: string | null;
  contactPhone?: string | null;
  whatsapp?: string | null;
}

export interface CmsPage {
  id: number;
  title: string;
  slug: string;
  content: string;
  featuredImage: string | null;
  metaDescription: string | null;
  extraData: Record<string, any>;
  isPublished: boolean;
  updatedAt: string;
}

export interface SocialLink {
  id?: number;
  platform: string;
  url: string;
  isActive: boolean;
  sortOrder: number;
}

export interface HomeSectionConfig {
  key: string;
  label: string;
  title: string;
  description?: string;
  limit?: number;
  visible: boolean;
  order: number;
}

export interface WhatsNewConfig {
  visible: boolean;
  limit: number;
  types: AdType[];
  sortBy: 'newest' | 'most_viewed' | 'featured_first';
}

export type CategoryDisplayMode = 'icon' | 'image' | 'both';
export type CategoryIconShape = 'rounded' | 'circle' | 'square';
export type CategoryIconSize = 'sm' | 'md' | 'lg';

export interface UiDisplayConfig {
  categoryDisplayMode: CategoryDisplayMode;
  categoryIconShape: CategoryIconShape;
  categoryIconSize: CategoryIconSize;
  categoryMobileCols: 2 | 3 | 4;
  categoryDesktopCols: 4 | 6 | 8;
  adsMobileCols: 1 | 2;
  adsDesktopCols: 3 | 4;
  defaultAdsView: 'grid' | 'list';
}

export interface AdRequestItem {
  id: number;
  customerName: string;
  phone: string;
  whatsapp?: string | null;
  email?: string | null;
  city?: string | null;
  advertisementType: string;
  categoryName?: string | null;
  packageName?: string | null;
  durationDays?: number | null;
  isFeatured?: boolean;
  imageUrl?: string | null;
  requestDescription: string;
  preferredContact: string;
  status: RequestStatus;
  adminNotes: string | null;
  convertedAdId: number | null;
  createdAt: string;
  updatedAt: string;
}

export interface ContactMessageItem {
  id: number;
  name: string;
  email: string | null;
  phone: string | null;
  subject: string;
  message: string;
  isRead: boolean;
  createdAt: string;
}

export interface AdminUser {
  id: number;
  firebaseUid?: string | null;
  fullName: string;
  email: string;
  role: string;
  isActive: boolean;
  createdAt?: string;
}

export type AiTrainingCategory =
  | 'general'
  | 'jobs'
  | 'real_estate'
  | 'stores'
  | 'products'
  | 'services'
  | 'faq'
  | 'policy';

export interface AiTrainingEntry {
  id: number;
  title: string;
  category: AiTrainingCategory;
  questionPattern: string | null;
  answerGuidance: string;
  priority: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AiAssistantPublicConfig {
  enabled: boolean;
  name: string;
  welcomeMessage: string;
  suggestedQuestions: string[];
}

export interface AiAssistantAdminConfig extends AiAssistantPublicConfig {
  systemPrompt: string;
  strictPlatformOnly: boolean;
}

export interface AiRecommendedAd {
  id: number;
  title: string;
  slug: string;
  advertisementType: AdType;
  categoryName?: string | null;
  city: string | null;
  price: string | null;
  currency: string;
  mainImage: string | null;
  advertiserName: string | null;
}

export interface AiChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  recommendedAds?: AiRecommendedAd[];
  followUpSuggestions?: string[];
  error?: boolean;
  createdAt: string;
}

export type HeroMediaType = 'default' | 'image' | 'video' | 'animated' | 'custom';
export type HeroBackgroundSize = 'cover' | 'contain';
export type HeroBackgroundAnimation = 'none' | 'subtle_zoom' | 'slow_pan' | 'pulse_glow';
export type HeroCustomMode = 'solid' | 'gradient';
export type HeroTextTheme = 'auto' | 'light' | 'dark';

export interface HeroCustomBackground {
  mode: HeroCustomMode;
  solidColor: string;
  gradientStart: string;
  gradientMiddle: string;
  gradientEnd: string;
  useMiddleColor: boolean;
  gradientAngle: number;
}

export interface HeroBackgroundProfile {
  mediaType: HeroMediaType;
  mediaUrl: string;
  posterUrl: string;
  opacity: number;
  overlayColor: string;
  overlayOpacity: number;
  blur: number;
  brightness: number;
  contrast: number;
  positionX: number;
  positionY: number;
  size: HeroBackgroundSize;
  animation: HeroBackgroundAnimation;
  playbackSpeed: number;
  textTheme: HeroTextTheme;
  custom: HeroCustomBackground;
}

export interface HeroBackgroundConfig {
  enabled: boolean;
  useSeparateMobile: boolean;
  desktop: HeroBackgroundProfile;
  mobile: HeroBackgroundProfile;
  updatedAt?: string | null;
}

export interface CustomerUser {
  id: number;
  fullName: string;
  phone: string;
  whatsapp: string | null;
  city: string | null;
  email: string;
  status: CustomerStatus;
  suspensionReason: string | null;
  emailVerified: boolean;
  lastLoginAt: string | null;
  createdAt: string;
  updatedAt?: string;
}

export interface PackagePlan {
  id: number;
  name: string;
  description: string;
  price: string;
  promoPrice: string | null;
  currency: string;
  adCredits: number;
  validityDays: number;
  features: string[];
  additionalBenefits: string | null;
  badge: string | null;
  isActive: boolean;
  isArchived?: boolean;
  sortOrder: number;
  purchasesCount?: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface PaymentMethodsConfig {
  bankTransferEnabled: boolean;
  bankName: string;
  accountName: string;
  accountNumber: string;
  iban: string;
  walletEnabled: boolean;
  walletProvider: string;
  walletNumber: string;
  cashEnabled: boolean;
  cashInstructions: string;
  instructions: string;
}

export interface PackagePurchaseItem {
  id: number;
  customerId: number;
  packageId: number;
  packageName: string;
  packageSnapshot: Record<string, any>;
  totalCredits: number;
  validityDays: number;
  status: PurchaseStatus;
  startsAt: string | null;
  expiresAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface PaymentTransactionItem {
  id: number;
  reference: string;
  customerId: number;
  packageId: number;
  packageName?: string | null;
  packagePurchaseId: number;
  amount: string;
  currency: string;
  paymentMethod: PaymentMethodType;
  paymentProofUrl: string | null;
  payerNotes: string | null;
  status: PaymentStatus;
  adminNotes: string | null;
  reviewedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AdvertisementCreditItem {
  id: number;
  customerId: number;
  packagePurchaseId: number;
  totalCredits: number;
  usedCredits: number;
  reservedCredits: number;
  expiresAt: string;
  status: 'active' | 'exhausted' | 'expired' | 'revoked';
  createdAt: string;
}

export interface CreditTransactionItem {
  id: number;
  customerId: number;
  creditAllocationId: number;
  advertisementId: number | null;
  type: 'allocate' | 'reserve' | 'consume' | 'release' | 'expire' | 'refund' | 'admin_adjust';
  amount: number;
  balanceAfter: number;
  note: string | null;
  actorType: 'customer' | 'admin' | 'system';
  createdAt: string;
}

export interface CustomerAdItem extends Advertisement {
  galleryImages?: string[];
}

export interface AdEditRequestItem {
  id: number;
  advertisementId: number;
  customerId: number;
  requestedChanges: string;
  explanation: string;
  supportingImages: string[];
  status: EditRequestStatus;
  adminNotes: string | null;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AdEditHistoryItem {
  id: number;
  advertisementId: number;
  actorType: 'customer' | 'admin';
  actorId: number | null;
  editType: 'create' | 'customer_edit' | 'customer_resubmit' | 'admin_final_edit' | 'admin_moderate';
  editNumber: number;
  previousSnapshot: Record<string, any> | null;
  newSnapshot: Record<string, any> | null;
  note: string | null;
  createdAt: string;
}

export interface AdReviewItem {
  id: number;
  advertisementId: number;
  adminId: number | null;
  action: 'submit' | 'approve' | 'reject' | 'request_revision' | 'suspend' | 'reactivate' | 'final_edit';
  fromStatus: string | null;
  toStatus: string;
  notes: string | null;
  createdAt: string;
}

export interface CustomerViolationItem {
  id: number;
  customerId: number;
  advertisementId: number | null;
  reason: string;
  notes: string | null;
  severity: 'low' | 'medium' | 'high';
  createdAt: string;
}

export interface CustomerNotificationItem {
  id: number;
  customerId: number;
  type: string;
  title: string;
  body: string;
  linkUrl: string | null;
  isRead: boolean;
  playSound: boolean;
  createdAt: string;
}

export interface CustomerDashboardSummary {
  totalCredits: number;
  usedCredits: number;
  reservedCredits: number;
  availableCredits: number;
  activePackageName: string | null;
  activePackageExpiresAt: string | null;
  totalAds: number;
  publishedAds: number;
  pendingAds: number;
  revisionAds: number;
  rejectedAds: number;
  suspendedAds: number;
  unreadNotifications: number;
  pendingPayments: number;
}

export interface CustomerDashboardData {
  serverNow: string;
  customer: CustomerUser;
  summary: CustomerDashboardSummary;
  creditAllocations: AdvertisementCreditItem[];
  purchases: PackagePurchaseItem[];
  payments: PaymentTransactionItem[];
  ads: CustomerAdItem[];
  creditHistory: CreditTransactionItem[];
  editRequests: AdEditRequestItem[];
  notifications: CustomerNotificationItem[];
  violations: CustomerViolationItem[];
  paymentMethods: PaymentMethodsConfig;
  mascotEvent?: MascotVerifiedTriggerPayload | null;
}

export interface AdminCustomerRecord {
  id: number;
  fullName: string;
  phone: string;
  whatsapp: string | null;
  city: string | null;
  email: string;
  status: CustomerStatus;
  suspensionReason: string | null;
  emailVerified: boolean;
  lastLoginAt: string | null;
  createdAt: string;
  credits: {
    totalCredits: number;
    usedCredits: number;
    reservedCredits: number;
    availableCredits: number;
  };
  adsStats: {
    published: number;
    pending: number;
    rejected: number;
    total: number;
  };
  purchasedPackagesCount: number;
}

export interface AdminCustomerDossier {
  customer: CustomerUser;
  purchases: PackagePurchaseItem[];
  credits: AdvertisementCreditItem[];
  payments: (PaymentTransactionItem & { packageName?: string | null })[];
  ads: CustomerAdItem[];
  creditHistory: CreditTransactionItem[];
  editRequests: AdEditRequestItem[];
  editHistory?: AdEditHistoryItem[];
  violations: CustomerViolationItem[];
  activityLogs: {
    id: number;
    action: string;
    entityType: string;
    entityId: string | null;
    details: Record<string, any>;
    ipAddress: string | null;
    createdAt: string;
  }[];
}

export interface AdminPaymentItem extends PaymentTransactionItem {
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  packageName: string;
  packageCredits: number;
  packageValidityDays: number;
}

export interface AdminCustomerAdReviewItem extends CustomerAdItem {
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  customerStatus: CustomerStatus;
}

export interface AdminEditRequestItem extends AdEditRequestItem {
  adTitle: string;
  adSlug: string;
  adStatus: AdStatus;
  customerEditCount: number;
  adminFinalEditUsed: boolean;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
}

export type MascotPriority = 'critical' | 'high' | 'medium' | 'low';
export type MascotAnimationSpeed = 'slow' | 'normal' | 'fast';
export type MascotSizePreset = 'sm' | 'md' | 'lg';
export type MascotButtonPosition = 'bottom_left' | 'bottom_right';

export interface MascotSettingsConfig {
  id?: number;
  enabled: boolean;
  floatingButtonEnabled: boolean;
  defaultExpression: string;
  idleExpression: string;
  welcomeExpression: string;
  thinkingExpression: string;
  animationEnabled: boolean;
  animationSpeed: MascotAnimationSpeed;
  mascotSize: MascotSizePreset;
  mobileVisibility: boolean;
  desktopVisibility: boolean;
  greetingText: string;
  buttonPosition: MascotButtonPosition;
  hasUnpublishedChanges?: boolean;
  publishedAt?: string | null;
  updatedBy?: string | null;
  updatedAt?: string;
}

export interface MascotExpressionItem {
  id: number;
  nameAr: string;
  identifier: string;
  imagePath: string;
  active: boolean;
  isSystem: boolean;
  sortOrder: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface MascotRuleConditionConfig {
  routePrefix?: string;
  onlyFirstVisit?: boolean;
  requireAuth?: boolean;
  untilFinished?: boolean;
  inactivitySeconds?: number;
}

export interface MascotEventRuleItem {
  id: number;
  ruleName: string;
  eventKey: string;
  expressionId: number;
  expressionIdentifier?: string;
  expressionNameAr?: string;
  expressionImagePath?: string;
  priority: MascotPriority;
  duration: number;
  cooldown: number;
  conditionConfig: MascotRuleConditionConfig;
  customMessage: string | null;
  active: boolean;
  isCustom: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface MascotEventLogItem {
  id: number;
  eventKey: string;
  expressionId: number | null;
  expressionNameAr?: string | null;
  expressionIdentifier?: string | null;
  priority: MascotPriority;
  source: 'backend_verified' | 'frontend' | 'admin_test';
  createdAt: string;
}

export interface MascotPublishedBundle {
  settings: MascotSettingsConfig;
  expressions: MascotExpressionItem[];
  rules: MascotEventRuleItem[];
  publishedAt: string | null;
}

export interface MascotVerifiedTriggerPayload {
  eventKey: string;
  source: 'backend_verified';
  customMessage?: string | null;
  nonce: string;
}

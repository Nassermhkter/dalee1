export type AdType = 'job' | 'product' | 'store' | 'real_estate' | 'service' | 'general';
export type AdStatus = 'draft' | 'active' | 'paused' | 'expired' | 'archived';
export type RequestStatus = 'new' | 'reviewing' | 'contacted' | 'approved' | 'rejected' | 'completed';
export type BannerPlacement = 'site_top' | 'home_hero' | 'home_between' | 'home_bottom' | 'category_page';
export type BannerMediaType = 'image' | 'video';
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
  startAt: string | null;
  expiresAt: string | null;
  isActive: boolean;
  sortOrder: number;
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
  advertisementId: number | null;
  adSlug?: string | null;
  adTitle?: string | null;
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
  advertisementType: string;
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

export type ProductFormat = 
  | 'physical'
  | 'ebook'
  | 'course'
  | 'coaching'
  | 'template'
  | 'guide'
  | 'service'
  | 'digital'
  | 'download';

export interface ProductVariantOption {
  id: string;
  name: string; // 'Color' | 'Size' | 'Material' or custom string
  values: string[];
}

export interface ProductVariantItem {
  id: string;
  title: string;
  options: Record<string, string>;
  price: number;
  sku: string;
  inventory: number;
  available: boolean;
}

export interface StoreProduct {
  id: string;
  name: string;
  format: string; // e.g., 'Physical Goods', 'Ebook', 'Online Course', 'Digital Product', 'Coaching Program', 'Template Vault', 'Resource Guide', 'Productized Service', 'Instant Download'
  type: ProductFormat;
  price: number;
  currency: string;
  compareAtPrice?: number;
  description: string;
  shortDescription?: string;
  images: string[];
  badge?: string; // e.g. 'COURSE', 'EBOOK', 'PHYSICAL', 'BESTSELLER'
  includes: string[];
  sku?: string;
  inventory?: number;
  status: 'active' | 'draft' | 'archived';
  createdAt: string;
  curriculum?: { title: string; lessons: string[] }[];
  downloadUrl?: string;
  portalUrl?: string;
  keyFeatures?: string[];
  seoKeywords?: string[];
  metaDescription?: string;
  variants?: ProductVariantItem[];
  variantOptions?: ProductVariantOption[];
}

export interface StoreOrder {
  id: string;
  orderNumber: string;
  customerName: string;
  customerEmail: string;
  customerPhone?: string;
  items: {
    productId: string;
    name: string;
    quantity: number;
    price: number;
    image?: string;
    format?: string;
  }[];
  total: number;
  currency: string;
  paymentMethod: 'cash' | 'card' | 'transfer' | 'online';
  paymentStatus: 'paid' | 'pending' | 'failed';
  fulfillmentStatus: 'fulfilled' | 'unfulfilled' | 'delivered';
  type: 'online' | 'pos';
  createdAt: string;
  cashTendered?: number;
  changeReturn?: number;
}

export interface StoreCustomer {
  id: string;
  name: string;
  email: string;
  phone?: string;
  totalOrders: number;
  totalSpent: number;
  currency: string;
  lastOrderAt: string;
}

export interface StoreBankInfo {
  bankName: string;
  accountNumber: string;
  accountName: string;
}

export interface StorePaymentMethods {
  online: boolean; // Stripe / Paystack / Flutterwave
  bankTransfer: boolean; // Direct Bank Transfer / Wire Payout
  codPos: boolean; // Cash on Delivery & Point of Sale (POS) Counter
}

export interface StoreConfig {
  id: string;
  name: string;
  subdomain: string;
  customDomain?: string;
  country: string;
  currency: string;
  weeklyOrdersTier?: string;
  acceptedCurrencies: string[];
  staffCount?: number;
  storesCount?: number;
  timezone: string;
  commerceMode: 'merchandise' | 'hybrid' | 'digital';
  supportEmail: string;
  supportPhone?: string;
  tagline?: string;
  warehouseAddress: string;
  shippingRate: number;
  bankInfo: StoreBankInfo;
  paymentMethods: StorePaymentMethods;
  isLive: boolean;
  publishedAt?: string;
}

export interface StoreSection {
  id: string;
  type: 'hero' | 'catalog' | 'announcement' | 'trust' | 'reviews' | 'faq' | 'categoryFilter';
  title: string;
  headline?: string;
  subheadline?: string;
  ctaText?: string;
  visible: boolean;
  bgType?: 'solid' | 'gradient' | 'image' | 'video';
  bgColor?: string;
  bgGradientFrom?: string;
  bgGradientTo?: string;
  bgGradientDir?: string;
  paddingY?: 'compact' | 'normal' | 'spacious';
}

export interface StoreDesign {
  themeMode: 'dark' | 'light';
  layoutPreset: 'modern_grid' | 'banto' | 'luxury' | 'minimalist';
  primaryAccent: string;
  secondaryAccent: string;
  sections: StoreSection[];
  announcementBar: {
    enabled: boolean;
    text: string;
  };
}

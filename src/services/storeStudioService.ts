import { StoreProduct, StoreOrder, StoreCustomer, StoreConfig, StoreDesign } from '../types/storeStudio';
import { safeStorage } from '../utils/safeStorage';

const STORE_CONFIG_KEY = 'novacontent_store_config';
const STORE_PRODUCTS_KEY = 'novacontent_store_products';
const STORE_ORDERS_KEY = 'novacontent_store_orders';
const STORE_CUSTOMERS_KEY = 'novacontent_store_customers';
const STORE_DESIGN_KEY = 'novacontent_store_design';

export const DEFAULT_STORE_CONFIG: StoreConfig = {
  id: 'store_apex_growth',
  name: 'Apex Growth',
  subdomain: 'reelsdelightofficialstore',
  customDomain: '',
  country: 'United States',
  currency: 'USD',
  weeklyOrdersTier: '51 - 100',
  acceptedCurrencies: ['USD', 'NGN', 'KES', 'GBP', 'CAD', 'EUR'],
  staffCount: 4,
  storesCount: 1,
  timezone: 'America/New_York (EST)',
  commerceMode: 'hybrid',
  supportEmail: 'contact@apexgrowth.com',
  supportPhone: '+1 (512) 555-0199',
  tagline: 'High-Converting Solutions & Products for Apex Growth',
  warehouseAddress: 'Apex Growth Warehouse, Austin, TX',
  shippingRate: 15,
  bankInfo: {
    bankName: 'Chase Bank',
    accountNumber: '9821-4012-3491',
    accountName: 'Apex Growth LLC'
  },
  paymentMethods: {
    online: true,
    bankTransfer: true,
    codPos: true
  },
  isLive: true,
  publishedAt: new Date().toISOString()
};

export const DEFAULT_PRODUCTS: StoreProduct[] = [
  {
    id: 'prod_1',
    name: 'Luxury Property Lead Generation Package',
    format: 'Online Course',
    type: 'course',
    price: 59,
    currency: 'USD',
    compareAtPrice: 149,
    description: 'We connect discerning buyers with upscale properties, ensuring a seamless, tailored experience that other platforms simply fail to deliver.',
    shortDescription: 'Turnkey high-converting buyer acquisition machine for upscale real estate professionals.',
    images: [
      'https://images.unsplash.com/photo-1512917774080-9991f1c4c750?auto=format&fit=crop&w=800&q=80',
      'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=800&q=80'
    ],
    badge: 'COURSE',
    includes: [
      'Exclusive access to off-market luxury listings',
      'Personalized service tailored to individual buyer needs',
      'Direct WhatsApp and SMS client qualification scripts',
      'Full lead intake funnel and CRM automation setup'
    ],
    sku: 'REAL-LUX-001',
    inventory: 48,
    status: 'active',
    createdAt: new Date().toISOString(),
    curriculum: [
      {
        title: 'Module 1: Positioning for Affluent Buyers',
        lessons: ['Deconstructing the HNW Mindset', 'Targeting Zip Codes with 80%+ High Net Worth', 'The Ultra-Luxury Lead Magnet Formula']
      },
      {
        title: 'Module 2: Funnel Architecture & Instant Qualification',
        lessons: ['Private Viewing Landing Page Blueprint', 'Pre-Qualifying Financial Proof Without Friction', 'High-Touch Booking Cadence']
      },
      {
        title: 'Module 3: Automated Follow-Up & Close',
        lessons: ['The 7-Day Concierge SMS Sequence', 'Overcoming Price Resistance for 7-Figure Listings', 'Referral Loop On Autopilot']
      }
    ],
    portalUrl: 'https://portal.novacontent.shop/course/luxury-property'
  },
  {
    id: 'prod_2',
    name: 'Youghurt, parfait, Granola',
    format: 'Physical Goods',
    type: 'physical',
    price: 197,
    currency: 'USD',
    compareAtPrice: 249,
    description: 'Turnkey high-converting solution for busy working class. Premium organic ingredients packaged for maximum freshness and rapid daily delivery.',
    shortDescription: 'Fresh healthy artisan breakfast & energy jars delivered straight to office and home.',
    images: [
      'https://images.unsplash.com/photo-1488477181946-6428a0291777?auto=format&fit=crop&w=800&q=80',
      'https://images.unsplash.com/photo-1555396273-367ea4eb4db5?auto=format&fit=crop&w=800&q=80'
    ],
    badge: 'PHYSICAL GOODS',
    includes: [
      'Comprehensive Core Deliverable Access',
      'Step-by-Step Implementation Framework',
      'Batch-fresh packaging with 48h cold pack protection',
      'Subscription weekly delivery refills option'
    ],
    sku: 'FOOD-PARF-002',
    inventory: 92,
    status: 'active',
    createdAt: new Date().toISOString(),
    portalUrl: 'https://portal.novacontent.shop/order/granola-parfait',
    variantOptions: [
      {
        id: 'opt_size',
        name: 'Size',
        values: ['250ml Jar', '500ml Family Jar']
      },
      {
        id: 'opt_material',
        name: 'Material',
        values: ['Organic Honey Crunch', 'Dark Chocolate Berry']
      }
    ],
    variants: [
      { id: 'var_1', title: '250ml Jar / Organic Honey Crunch', options: { Size: '250ml Jar', Material: 'Organic Honey Crunch' }, price: 197, sku: 'FOOD-250-HON', inventory: 40, available: true },
      { id: 'var_2', title: '250ml Jar / Dark Chocolate Berry', options: { Size: '250ml Jar', Material: 'Dark Chocolate Berry' }, price: 197, sku: 'FOOD-250-BER', inventory: 25, available: true },
      { id: 'var_3', title: '500ml Family Jar / Organic Honey Crunch', options: { Size: '500ml Family Jar', Material: 'Organic Honey Crunch' }, price: 279, sku: 'FOOD-500-HON', inventory: 15, available: true },
      { id: 'var_4', title: '500ml Family Jar / Dark Chocolate Berry', options: { Size: '500ml Family Jar', Material: 'Dark Chocolate Berry' }, price: 279, sku: 'FOOD-500-BER', inventory: 12, available: true }
    ]
  }
];

export const DEFAULT_ORDERS: StoreOrder[] = [
  {
    id: 'ord_101',
    orderNumber: '#ORD-8921',
    customerName: 'Marcus Sterling',
    customerEmail: 'marcus.sterling@gmail.com',
    customerPhone: '+1 (512) 555-0144',
    items: [
      {
        productId: 'prod_1',
        name: 'Luxury Property Lead Generation Package',
        quantity: 1,
        price: 59,
        format: 'Online Course'
      }
    ],
    total: 59,
    currency: 'USD',
    paymentMethod: 'card',
    paymentStatus: 'paid',
    fulfillmentStatus: 'fulfilled',
    type: 'online',
    createdAt: new Date(Date.now() - 3600000 * 4).toISOString()
  },
  {
    id: 'ord_102',
    orderNumber: '#ORD-8922',
    customerName: 'Elena Rostova',
    customerEmail: 'elena@rostovacapital.com',
    customerPhone: '+1 (512) 555-0182',
    items: [
      {
        productId: 'prod_2',
        name: 'Youghurt, parfait, Granola',
        quantity: 2,
        price: 197,
        format: 'Physical Goods'
      }
    ],
    total: 394,
    currency: 'USD',
    paymentMethod: 'cash',
    paymentStatus: 'paid',
    fulfillmentStatus: 'delivered',
    type: 'pos',
    cashTendered: 400,
    changeReturn: 6,
    createdAt: new Date(Date.now() - 3600000 * 18).toISOString()
  },
  {
    id: 'ord_103',
    orderNumber: '#ORD-8923',
    customerName: 'David K. Adeleke',
    customerEmail: 'david.adeleke@lagostech.io',
    customerPhone: '+234 803 555 1290',
    items: [
      {
        productId: 'prod_1',
        name: 'Luxury Property Lead Generation Package',
        quantity: 1,
        price: 59,
        format: 'Online Course'
      }
    ],
    total: 59,
    currency: 'USD',
    paymentMethod: 'online',
    paymentStatus: 'paid',
    fulfillmentStatus: 'fulfilled',
    type: 'online',
    createdAt: new Date(Date.now() - 3600000 * 36).toISOString()
  }
];

export const DEFAULT_CUSTOMERS: StoreCustomer[] = [
  {
    id: 'cust_1',
    name: 'Marcus Sterling',
    email: 'marcus.sterling@gmail.com',
    phone: '+1 (512) 555-0144',
    totalOrders: 2,
    totalSpent: 118,
    currency: 'USD',
    lastOrderAt: new Date(Date.now() - 3600000 * 4).toISOString()
  },
  {
    id: 'cust_2',
    name: 'Elena Rostova',
    email: 'elena@rostovacapital.com',
    phone: '+1 (512) 555-0182',
    totalOrders: 1,
    totalSpent: 394,
    currency: 'USD',
    lastOrderAt: new Date(Date.now() - 3600000 * 18).toISOString()
  }
];

export const DEFAULT_STORE_DESIGN: StoreDesign = {
  themeMode: 'dark',
  layoutPreset: 'modern_grid',
  primaryAccent: '#4f46e5',
  secondaryAccent: '#06b6d4',
  announcementBar: {
    enabled: true,
    text: '⚡ Fast Tracked Shipping • 30-Day Money-Back Guarantee • In-Store Pickup Available'
  },
  sections: [
    {
      id: 'sec_hero',
      type: 'hero',
      title: 'Hero Banner',
      headline: 'High-Converting Solutions & Products for Apex Growth',
      subheadline: 'High-quality physical goods shipped with live tracking and 30-day money-back satisfaction warranty.',
      ctaText: 'Explore Collection',
      visible: true,
      bgType: 'solid',
      bgColor: '#080a12',
      bgGradientFrom: '#06164c',
      bgGradientTo: '#105170',
      bgGradientDir: 'to right',
      paddingY: 'normal'
    },
    {
      id: 'sec_catalog',
      type: 'catalog',
      title: 'Featured Offerings',
      headline: 'Featured Catalog',
      subheadline: 'Free express shipping on orders over $50 • 30-day money-back guarantee',
      ctaText: 'Add to Cart',
      visible: true,
      paddingY: 'normal'
    },
    {
      id: 'sec_trust',
      type: 'trust',
      title: 'Guarantees & Trust Bar',
      headline: 'Our Buyer Guarantee',
      subheadline: 'Bank-grade 256-bit SSL encryption and full 30-day refund protection.',
      visible: true,
      paddingY: 'compact'
    }
  ]
};

export const storeStudioService = {
  getStoreConfig(): StoreConfig {
    try {
      const saved = safeStorage.getItem(STORE_CONFIG_KEY);
      if (saved) return JSON.parse(saved);
    } catch {}
    return DEFAULT_STORE_CONFIG;
  },

  saveStoreConfig(config: StoreConfig): StoreConfig {
    safeStorage.setItem(STORE_CONFIG_KEY, JSON.stringify(config));
    // Also push to backend if available
    try {
      fetch('/api/store/publish', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ store: config, products: this.getProducts() })
      }).catch(() => {});
    } catch {}
    return config;
  },

  getProducts(): StoreProduct[] {
    try {
      const saved = safeStorage.getItem(STORE_PRODUCTS_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {}
    return DEFAULT_PRODUCTS;
  },

  saveProducts(products: StoreProduct[]): void {
    safeStorage.setItem(STORE_PRODUCTS_KEY, JSON.stringify(products));
  },

  addProduct(product: StoreProduct): StoreProduct[] {
    const list = this.getProducts();
    const updated = [product, ...list];
    this.saveProducts(updated);
    return updated;
  },

  updateProduct(product: StoreProduct): StoreProduct[] {
    const list = this.getProducts();
    const updated = list.map(p => p.id === product.id ? product : p);
    this.saveProducts(updated);
    return updated;
  },

  deleteProduct(productId: string): StoreProduct[] {
    const list = this.getProducts();
    const updated = list.filter(p => p.id !== productId);
    this.saveProducts(updated);
    return updated;
  },

  getOrders(): StoreOrder[] {
    try {
      const saved = safeStorage.getItem(STORE_ORDERS_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {}
    return DEFAULT_ORDERS;
  },

  saveOrders(orders: StoreOrder[]): void {
    safeStorage.setItem(STORE_ORDERS_KEY, JSON.stringify(orders));
  },

  addOrder(order: StoreOrder): StoreOrder[] {
    const list = this.getOrders();
    const updated = [order, ...list];
    this.saveOrders(updated);
    return updated;
  },

  getCustomers(): StoreCustomer[] {
    try {
      const saved = safeStorage.getItem(STORE_CUSTOMERS_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {}
    return DEFAULT_CUSTOMERS;
  },

  getStoreDesign(): StoreDesign {
    try {
      const saved = safeStorage.getItem(STORE_DESIGN_KEY);
      if (saved) return JSON.parse(saved);
    } catch {}
    return DEFAULT_STORE_DESIGN;
  },

  saveStoreDesign(design: StoreDesign): StoreDesign {
    safeStorage.setItem(STORE_DESIGN_KEY, JSON.stringify(design));
    return design;
  },

  processPosSale(params: {
    customerName: string;
    customerPhone?: string;
    items: { product: StoreProduct; quantity: number; selectedVariant?: any }[];
    paymentMethod: 'cash' | 'card' | 'transfer';
    cashTendered: number;
    currency: string;
  }): { success: boolean; order: StoreOrder } {
    const total = params.items.reduce((sum, item) => {
      const p = item.selectedVariant ? item.selectedVariant.price : item.product.price;
      return sum + (p * item.quantity);
    }, 0);
    const changeReturn = params.paymentMethod === 'cash' ? Math.max(0, params.cashTendered - total) : 0;
    
    const newOrder: StoreOrder = {
      id: `ord_${Date.now()}`,
      orderNumber: `#POS-${Math.floor(1000 + Math.random() * 9000)}`,
      customerName: params.customerName || 'Walk-in Customer',
      customerEmail: 'in-person@store.local',
      customerPhone: params.customerPhone || '+1 (555) 000-0000',
      items: params.items.map(i => ({
        productId: i.product.id,
        name: i.selectedVariant ? `${i.product.name} (${i.selectedVariant.title})` : i.product.name,
        quantity: i.quantity,
        price: i.selectedVariant ? i.selectedVariant.price : i.product.price,
        image: i.product.images?.[0],
        format: i.product.format
      })),
      total,
      currency: params.currency || 'USD',
      paymentMethod: params.paymentMethod,
      paymentStatus: 'paid',
      fulfillmentStatus: 'delivered',
      type: 'pos',
      createdAt: new Date().toISOString(),
      cashTendered: params.cashTendered,
      changeReturn
    };

    this.addOrder(newOrder);

    // Decrement inventory
    const products = this.getProducts().map(p => {
      const foundItem = params.items.find(i => i.product.id === p.id);
      if (foundItem) {
        let updatedP = { ...p };
        if (foundItem.selectedVariant && updatedP.variants) {
          updatedP.variants = updatedP.variants.map(v => 
            v.id === foundItem.selectedVariant?.id 
              ? { ...v, inventory: Math.max(0, v.inventory - foundItem.quantity) } 
              : v
          );
        }
        if (updatedP.inventory !== undefined) {
          updatedP.inventory = Math.max(0, updatedP.inventory - foundItem.quantity);
        }
        return updatedP;
      }
      return p;
    });
    this.saveProducts(products);

    return { success: true, order: newOrder };
  }
};

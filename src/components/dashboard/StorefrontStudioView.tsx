import React, { useState } from 'react';
import { 
  Store, 
  Wand2, 
  Receipt, 
  CheckSquare, 
  Globe, 
  ExternalLink, 
  Copy, 
  Check, 
  Download, 
  Layers, 
  ShoppingBag, 
  Package, 
  Users, 
  Truck, 
  CreditCard, 
  Settings, 
  Sliders, 
  Monitor, 
  Tablet, 
  Smartphone, 
  Plus, 
  ArrowRight,
  TrendingUp,
  Clock,
  ChevronDown,
  Sparkles,
  Search,
  ShoppingCart,
  HelpCircle,
  ShieldCheck,
  Building
} from 'lucide-react';
import { StoreConfig, StoreProduct, StoreOrder, StoreCustomer, StoreDesign } from '../../types/storeStudio';
import { storeStudioService } from '../../services/storeStudioService';
import { StoreSetupWizardModal } from './StoreSetupWizardModal';
import { StorefrontPosModal } from './StorefrontPosModal';
import { StoreDesignerModal } from './StoreDesignerModal';
import { ProductCreateModal } from './ProductCreateModal';
import { toast } from 'react-toastify';

interface StorefrontStudioViewProps {
  isDark?: boolean;
  onOpenProductStudio: () => void;
}

export const StorefrontStudioView: React.FC<StorefrontStudioViewProps> = ({
  isDark = false,
  onOpenProductStudio
}) => {
  const [storeConfig, setStoreConfig] = useState<StoreConfig>(() => storeStudioService.getStoreConfig());
  const [products, setProducts] = useState<StoreProduct[]>(() => storeStudioService.getProducts());
  const [orders, setOrders] = useState<StoreOrder[]>(() => storeStudioService.getOrders());
  const [customers, setCustomers] = useState<StoreCustomer[]>(() => storeStudioService.getCustomers());
  const [design, setDesign] = useState<StoreDesign>(() => storeStudioService.getStoreDesign());

  // Modals
  const [isWizardOpen, setIsWizardOpen] = useState(false);
  const [isPosOpen, setIsPosOpen] = useState(false);
  const [isDesignerOpen, setIsDesignerOpen] = useState(false);
  const [isAddProductOpen, setIsAddProductOpen] = useState(false);
  const [isChecklistOpen, setIsChecklistOpen] = useState(false);
  const [isLiveStorePreviewOpen, setIsLiveStorePreviewOpen] = useState(false);

  // Canvas state
  const [activeTab, setActiveTab] = useState<
    'canvas' | 'orders' | 'products' | 'customers' | 'shipping' | 'payments' | 'settings'
  >('canvas');
  const [canvasViewport, setCanvasViewport] = useState<'desktop' | 'tablet' | 'mobile'>('desktop');
  const [copiedLink, setCopiedLink] = useState(false);
  const [cartCount, setCartCount] = useState(0);

  const fullStoreUrl = `https://${storeConfig.subdomain}.novacontent.shop`;

  const copyStoreUrl = () => {
    navigator.clipboard.writeText(fullStoreUrl);
    setCopiedLink(true);
    toast.success("Store link copied to clipboard!");
    setTimeout(() => setCopiedLink(false), 2000);
  };

  const handleSaveConfig = (newConfig: StoreConfig) => {
    const updated = storeStudioService.saveStoreConfig(newConfig);
    setStoreConfig(updated);
  };

  const handleSaveDesign = (newDesign: StoreDesign) => {
    const updated = storeStudioService.saveStoreDesign(newDesign);
    setDesign(updated);
  };

  const handleProductCreated = (newProd: StoreProduct) => {
    const updated = storeStudioService.addProduct(newProd);
    setProducts(updated);
  };

  const handlePosSaleCompleted = (newOrder: StoreOrder) => {
    setOrders(prev => [newOrder, ...prev]);
    setProducts(storeStudioService.getProducts());
  };

  return (
    <div className="space-y-6 animate-fadeIn pb-16">
      {/* Top Header Bar */}
      <div className={`p-4 sm:p-5 rounded-3xl border transition-all ${
        isDark ? 'bg-zinc-900 border-zinc-800' : 'bg-white border-[#E8E4DC] shadow-2xs'
      }`}>
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className={`flex items-center gap-2 px-3.5 py-2 rounded-full border text-xs font-bold ${
              isDark ? 'border-zinc-800 bg-zinc-950 text-zinc-200' : 'border-[#E8E4DC] bg-[#F8F7F4] text-[#17191D]'
            }`}>
              <Building className="w-3.5 h-3.5 text-[#FF9B35]" />
              <span>Location: Headquarters / Main Warehouse (HQ)</span>
              <ChevronDown className="w-3 h-3 text-[#777A80]" />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => setIsWizardOpen(true)}
              className={`flex items-center gap-1.5 px-3.5 py-2 rounded-full border text-xs font-bold transition-all cursor-pointer ${
                isDark
                  ? 'border-zinc-700 bg-zinc-950 hover:bg-zinc-800 text-[#FF9B35]'
                  : 'border-[#FAD8B8] bg-[#FFF5EC] hover:bg-[#FFECD9] text-[#C8640A]'
              }`}
            >
              <Wand2 className="w-3.5 h-3.5" />
              <span>Store Setup Wizard</span>
            </button>

            <button
              onClick={() => setIsPosOpen(true)}
              className={`flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold transition-all cursor-pointer ${
                isDark ? 'bg-white hover:bg-zinc-200 text-[#17191D]' : 'bg-[#17191D] hover:bg-[#2a2d35] text-white'
              }`}
            >
              <Receipt className="w-3.5 h-3.5 text-[#FF9B35]" />
              <span>Point of Sale</span>
            </button>

            <button
              onClick={() => setIsChecklistOpen(true)}
              className={`flex items-center gap-1.5 px-3.5 py-2 rounded-full border text-xs font-bold transition-all cursor-pointer ${
                isDark ? 'border-zinc-800 text-zinc-300 hover:bg-zinc-800' : 'border-[#E8E4DC] text-[#52545A] hover:bg-[#F8F7F4]'
              }`}
            >
              <CheckSquare className="w-3.5 h-3.5 text-[#FF9B35]" />
              <span>Launch Checklist</span>
            </button>

            <button
              onClick={() => toast.info(`Store live & protected with SSL: ${fullStoreUrl}`)}
              className={`flex items-center gap-1.5 px-3.5 py-2 rounded-full border text-xs font-bold transition-all cursor-pointer ${
                isDark ? 'border-zinc-800 text-zinc-300 hover:text-white hover:bg-zinc-800' : 'border-[#E8E4DC] text-[#52545A] hover:text-[#17191D] hover:bg-[#F8F7F4]'
              }`}
            >
              <Globe className="w-3.5 h-3.5 text-emerald-500" />
              <span className="hidden sm:inline">Store Live & Domain</span>
            </button>

            <button
              onClick={() => setIsLiveStorePreviewOpen(true)}
              className="flex items-center gap-1.5 px-4 py-2 rounded-full bg-nc-gradient hover:opacity-95 text-white text-xs font-bold transition-all shadow-sm cursor-pointer"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>View Store</span>
            </button>
          </div>
        </div>
      </div>

      {/* Onboarding Alert Banner */}
      <div className={`p-4 sm:p-5 rounded-3xl border flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 ${
        isDark ? 'bg-zinc-900 border-zinc-800' : 'bg-[#FFF5EC]/60 border-[#FAD8B8]'
      }`}>
        <div className="flex items-center gap-3.5">
          <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
            isDark ? 'bg-zinc-950 text-[#FF9B35] border border-zinc-800' : 'bg-white text-[#FF9B35] border border-[#FAD8B8]'
          }`}>
            <CheckCircleIcon className="w-5 h-5" />
          </div>
          <div>
            <h3 className={`text-sm font-bold ${isDark ? 'text-white' : 'text-[#17191D]'}`}>
              Complete your onboarding
            </h3>
            <p className={`text-xs mt-0.5 ${isDark ? 'text-zinc-400' : 'text-[#52545A]'}`}>
              Complete the next steps to launch and scale your online e-commerce website
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={() => toast.info("Nova E-Commerce Help Desk available 24/7.")}
            className={`flex items-center gap-1.5 text-xs font-bold cursor-pointer ${
              isDark ? 'text-zinc-400 hover:text-white' : 'text-[#52545A] hover:text-[#17191D]'
            }`}
          >
            <HelpCircle className="w-3.5 h-3.5" />
            <span>Get Help</span>
          </button>
          <button
            onClick={() => setIsWizardOpen(true)}
            className="flex items-center gap-1.5 px-4 py-2 rounded-full bg-nc-gradient hover:opacity-95 text-white text-xs font-bold shadow-sm cursor-pointer"
          >
            <span>Next Step: Complete Setup</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Store Header Bar with Domain & Actions */}
      <div className={`p-6 rounded-3xl border ${
        isDark ? 'bg-zinc-900 border-zinc-800' : 'bg-white border-[#E8E4DC] shadow-2xs'
      }`}>
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h2 className={`text-2xl font-bold tracking-tight ${isDark ? 'text-white' : 'text-[#17191D]'}`}>
              Hello {storeConfig.name}
            </h2>
            <div className="flex flex-wrap items-center gap-2 mt-1.5">
              <span className={`text-xs ${isDark ? 'text-zinc-400' : 'text-[#777A80]'}`}>Store Link:</span>
              <button
                onClick={copyStoreUrl}
                className="inline-flex items-center gap-1.5 text-xs font-mono font-semibold text-[#FF9B35] hover:underline cursor-pointer"
              >
                <span>{storeConfig.subdomain}.novacontent.shop</span>
                {copiedLink ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
              </button>
              <button
                onClick={() => setIsWizardOpen(true)}
                className={`text-[11px] font-bold underline ml-2 cursor-pointer ${
                  isDark ? 'text-zinc-300 hover:text-white' : 'text-[#52545A] hover:text-[#17191D]'
                }`}
              >
                + Connect Custom Domain
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              onClick={() => {
                toast.info(`Domain SSL routing configured for ${storeConfig.subdomain}.novacontent.shop`);
              }}
              className={`px-4 py-2 rounded-full border text-xs font-bold transition-colors cursor-pointer ${
                isDark ? 'border-zinc-700 text-zinc-200 hover:bg-zinc-800' : 'border-[#E8E4DC] text-[#17191D] hover:bg-[#F8F7F4]'
              }`}
            >
              Manage Domain & Host
            </button>
            <button
              onClick={() => setIsWizardOpen(true)}
              className={`px-4 py-2 rounded-full text-xs font-bold transition-colors cursor-pointer ${
                isDark ? 'bg-white hover:bg-zinc-200 text-[#17191D]' : 'bg-[#17191D] hover:bg-[#2a2d35] text-white'
              }`}
            >
              Edit Store Profile
            </button>
          </div>
        </div>

        {/* Business Overview Stats (4 Cards in a row) */}
        <div className={`mt-8 pt-6 border-t ${isDark ? 'border-zinc-800' : 'border-[#E8E4DC]'}`}>
          <div className="flex items-center justify-between mb-4">
            <div>
              <h4 className={`text-xs font-bold uppercase tracking-wider ${isDark ? 'text-zinc-400' : 'text-[#777A80]'}`}>
                Business Overview
              </h4>
              <p className={`text-xs mt-0.5 ${isDark ? 'text-zinc-500' : 'text-[#777A80]'}`}>Here is how your physical & online store is performing today</p>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => toast.success("Store performance report downloaded!")}
                className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border text-xs font-bold cursor-pointer ${
                  isDark ? 'border-zinc-800 bg-zinc-950 text-zinc-300 hover:bg-zinc-800' : 'border-[#E8E4DC] bg-white text-[#52545A] hover:bg-[#F8F7F4]'
                }`}
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download Report</span>
              </button>
              <div className={`px-3 py-1.5 rounded-full border text-xs font-bold flex items-center gap-1 ${
                isDark ? 'border-zinc-800 bg-zinc-950 text-zinc-300' : 'border-[#E8E4DC] bg-[#F8F7F4] text-[#52545A]'
              }`}>
                <span>This Month</span>
                <ChevronDown className="w-3 h-3 text-[#777A80]" />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Card 1: Orders */}
            <div className={`p-5 rounded-2xl border transition-all ${
              isDark ? 'bg-zinc-950/70 border-zinc-800' : 'bg-[#F8F7F4] border-[#E8E4DC]'
            }`}>
              <div className="flex items-center justify-between">
                <span className={`text-2xl font-bold tabular-nums ${isDark ? 'text-white' : 'text-[#17191D]'}`}>{orders.length}</span>
                <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${
                  isDark ? 'bg-zinc-900 text-[#FF9B35]' : 'bg-[#FFF5EC] text-[#FF9B35]'
                }`}>
                  <Receipt className="w-4 h-4" />
                </div>
              </div>
              <span className={`text-xs font-semibold block mt-2 ${isDark ? 'text-zinc-400' : 'text-[#52545A]'}`}>
                Orders
              </span>
            </div>

            {/* Card 2: Products Sold */}
            <div className={`p-5 rounded-2xl border transition-all ${
              isDark ? 'bg-zinc-950/70 border-zinc-800' : 'bg-[#F8F7F4] border-[#E8E4DC]'
            }`}>
              <div className="flex items-center justify-between">
                <span className={`text-2xl font-bold tabular-nums ${isDark ? 'text-white' : 'text-[#17191D]'}`}>
                  {orders.reduce((sum, o) => sum + o.items.reduce((iSum, it) => iSum + it.quantity, 0), 0) || 4}
                </span>
                <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${
                  isDark ? 'bg-zinc-900 text-[#FF9B35]' : 'bg-[#FFF5EC] text-[#FF9B35]'
                }`}>
                  <Package className="w-4 h-4" />
                </div>
              </div>
              <span className={`text-xs font-semibold block mt-2 ${isDark ? 'text-zinc-400' : 'text-[#52545A]'}`}>
                Products sold
              </span>
            </div>

            {/* Card 3: New Customers */}
            <div className={`p-5 rounded-2xl border transition-all ${
              isDark ? 'bg-zinc-950/70 border-zinc-800' : 'bg-[#F8F7F4] border-[#E8E4DC]'
            }`}>
              <div className="flex items-center justify-between">
                <span className={`text-2xl font-bold tabular-nums ${isDark ? 'text-white' : 'text-[#17191D]'}`}>{customers.length}</span>
                <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${
                  isDark ? 'bg-zinc-900 text-[#FF9B35]' : 'bg-[#FFF5EC] text-[#FF9B35]'
                }`}>
                  <Users className="w-4 h-4" />
                </div>
              </div>
              <span className={`text-xs font-semibold block mt-2 ${isDark ? 'text-zinc-400' : 'text-[#52545A]'}`}>
                New Customers
              </span>
            </div>

            {/* Card 4: Website Visits */}
            <div className={`p-5 rounded-2xl border transition-all ${
              isDark ? 'bg-zinc-950/70 border-zinc-800' : 'bg-[#F8F7F4] border-[#E8E4DC]'
            }`}>
              <div className="flex items-center justify-between">
                <span className="text-2xl font-bold text-[#F36D78] tabular-nums">1,240</span>
                <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${
                  isDark ? 'bg-zinc-900 text-[#F36D78]' : 'bg-[#FFF5EC] text-[#F36D78]'
                }`}>
                  <TrendingUp className="w-4 h-4" />
                </div>
              </div>
              <span className={`text-xs font-semibold block mt-2 ${isDark ? 'text-zinc-400' : 'text-[#52545A]'}`}>
                Website Visits
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Sub-Tabs Navigation */}
      <div className={`flex items-center gap-1.5 overflow-x-auto border-b pb-3 ${isDark ? 'border-zinc-800' : 'border-[#E8E4DC]'}`}>
        {[
          { id: 'canvas', label: 'Storefront Canvas', icon: Layers },
          { id: 'orders', label: `Orders (${orders.length})`, icon: Receipt },
          { id: 'products', label: `Products & Stock (${products.length})`, icon: Package },
          { id: 'customers', label: `Customers (${customers.length})`, icon: Users },
          { id: 'shipping', label: 'Shipping & Delivery', icon: Truck },
          { id: 'payments', label: 'Payments & Wallet', icon: CreditCard },
          { id: 'settings', label: 'Store Settings', icon: Settings }
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`flex items-center gap-2 px-4 py-2 rounded-full text-xs font-bold whitespace-nowrap transition-all cursor-pointer tabular-nums ${
                isActive
                  ? isDark ? 'bg-white text-[#17191D]' : 'bg-[#17191D] text-white'
                  : isDark
                  ? 'text-zinc-400 hover:text-white hover:bg-zinc-800'
                  : 'text-[#52545A] hover:text-[#17191D] hover:bg-[#F2EFE9]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: STOREFRONT CANVAS */}
      {activeTab === 'canvas' && (
        <div className="space-y-4 animate-fadeIn">
          {/* Canvas Toolbar */}
          <div className={`p-4 rounded-3xl border flex flex-col md:flex-row md:items-center justify-between gap-3 ${
            isDark ? 'bg-zinc-900 border-zinc-800' : 'bg-white border-[#E8E4DC] shadow-2xs'
          }`}>
            <div className="flex items-center gap-3">
              <span className={`text-[11px] font-bold uppercase tracking-wider ${isDark ? 'text-zinc-400' : 'text-[#777A80]'}`}>DEVICE PREVIEW:</span>
              <div className={`flex items-center rounded-full p-1 border ${isDark ? 'bg-zinc-950 border-zinc-800' : 'bg-[#F8F7F4] border-[#E8E4DC]'}`}>
                <button
                  onClick={() => setCanvasViewport('desktop')}
                  className={`p-1.5 rounded-full transition-colors cursor-pointer ${
                    canvasViewport === 'desktop'
                      ? isDark ? 'bg-white text-[#17191D]' : 'bg-[#17191D] text-white'
                      : isDark ? 'text-zinc-400 hover:text-white' : 'text-[#777A80] hover:text-[#17191D]'
                  }`}
                  title="Desktop View"
                >
                  <Monitor className="w-4 h-4" />
                </button>
                <button
                  onClick={() => setCanvasViewport('tablet')}
                  className={`p-1.5 rounded-full transition-colors cursor-pointer ${
                    canvasViewport === 'tablet'
                      ? isDark ? 'bg-white text-[#17191D]' : 'bg-[#17191D] text-white'
                      : isDark ? 'text-zinc-400 hover:text-white' : 'text-[#777A80] hover:text-[#17191D]'
                  }`}
                  title="Tablet View"
                >
                  <Tablet className="w-4 h-4" />
                </button>
                <button
                  onClick={() => setCanvasViewport('mobile')}
                  className={`p-1.5 rounded-full transition-colors cursor-pointer ${
                    canvasViewport === 'mobile'
                      ? isDark ? 'bg-white text-[#17191D]' : 'bg-[#17191D] text-white'
                      : isDark ? 'text-zinc-400 hover:text-white' : 'text-[#777A80] hover:text-[#17191D]'
                  }`}
                  title="Mobile View"
                >
                  <Smartphone className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => setIsAddProductOpen(true)}
                className={`flex items-center gap-1.5 px-4 py-2 rounded-full border text-xs font-bold cursor-pointer transition-colors ${
                  isDark ? 'border-zinc-700 bg-zinc-950 text-white hover:bg-zinc-800' : 'border-[#E8E4DC] bg-white text-[#17191D] hover:bg-[#F8F7F4]'
                }`}
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Product</span>
              </button>

              <button
                onClick={() => {
                  toast.success("Storefront bundle published to CDN edge!");
                }}
                className={`flex items-center gap-1.5 px-4 py-2 rounded-full border text-xs font-bold transition-all cursor-pointer ${
                  isDark ? 'border-zinc-700 bg-zinc-950 text-zinc-200 hover:bg-zinc-800' : 'border-[#E8E4DC] bg-[#F8F7F4] text-[#17191D] hover:bg-[#F2EFE9]'
                }`}
              >
                <span>Publish & Export</span>
              </button>

              <button
                onClick={() => setIsDesignerOpen(true)}
                className="flex items-center gap-1.5 px-4 py-2 rounded-full bg-nc-gradient hover:opacity-95 text-white text-xs font-bold shadow-sm cursor-pointer"
              >
                <Sliders className="w-3.5 h-3.5" />
                <span>Customize Store & Elements</span>
              </button>

              <button
                onClick={() => {
                  toast.info(`Cart contains ${cartCount} items.`);
                }}
                className={`flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold cursor-pointer tabular-nums ${
                  isDark ? 'bg-white hover:bg-zinc-200 text-[#17191D]' : 'bg-[#17191D] hover:bg-[#2a2d35] text-white'
                }`}
              >
                <ShoppingCart className="w-3.5 h-3.5" />
                <span>Cart ({cartCount})</span>
              </button>
            </div>
          </div>

          {/* Canvas Interactive Frame */}
          <div className={`flex justify-center p-4 sm:p-6 rounded-3xl border min-h-[600px] overflow-x-auto ${
            isDark ? 'bg-zinc-950/60 border-zinc-800' : 'bg-[#F8F7F4] border-[#E8E4DC]'
          }`}>
            <div
              className={`transition-all duration-300 rounded-2xl shadow-2xl overflow-hidden border border-zinc-800 flex flex-col ${
                canvasViewport === 'desktop' ? 'w-full max-w-5xl' : canvasViewport === 'tablet' ? 'w-[768px]' : 'w-[390px]'
              } ${design.themeMode === 'light' ? 'bg-[#FCFBF9] text-zinc-900' : 'bg-[#080a12] text-white'}`}
            >
              {/* Announcement Bar */}
              {design.announcementBar?.enabled && (
                <div
                  style={{ backgroundColor: design.primaryAccent }}
                  className="py-2.5 px-4 text-center text-xs font-bold text-white tracking-wide"
                >
                  {design.announcementBar.text}
                </div>
              )}

              {/* Navigation Header */}
              <nav className={`px-6 py-4 flex items-center justify-between border-b ${
                design.themeMode === 'light' ? 'border-zinc-200 bg-white' : 'border-zinc-800 bg-zinc-950'
              }`}>
                <div className="flex items-center gap-2.5">
                  <div
                    style={{ backgroundColor: design.primaryAccent }}
                    className="w-8 h-8 rounded-xl flex items-center justify-center text-white font-black text-sm"
                  >
                    {storeConfig.name.slice(0, 1)}
                  </div>
                  <span className="text-sm font-black tracking-tight">{storeConfig.name}</span>
                </div>

                <div className="flex items-center gap-4 text-xs font-semibold">
                  <span className="hover:text-emerald-400 cursor-pointer">Catalog</span>
                  <span className="hover:text-emerald-400 cursor-pointer">Shipping & Warranty</span>
                  <button
                    onClick={() => setCartCount(prev => prev + 1)}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-zinc-800 text-white text-xs font-bold cursor-pointer"
                  >
                    <ShoppingCart className="w-3.5 h-3.5" />
                    <span>Cart ({cartCount})</span>
                  </button>
                </div>
              </nav>

              {/* Hero Banner Section */}
              {design.sections.find(s => s.type === 'hero' && s.visible) && (
                <div className="px-8 py-16 text-center bg-gradient-to-r from-[#06164c] to-[#105170] text-white space-y-4">
                  <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full text-xs font-extrabold uppercase tracking-widest text-emerald-400 bg-emerald-500/10 border border-emerald-500/30">
                    ★ OFFICIAL STORE & DIGITAL PRODUCTS
                  </span>
                  <h1 className="text-3xl sm:text-4xl font-black tracking-tight max-w-2xl mx-auto leading-tight">
                    High-Converting Solutions & Products for {storeConfig.name}
                  </h1>
                  <p className="text-xs sm:text-sm text-zinc-300 max-w-lg mx-auto leading-relaxed">
                    High-quality physical goods shipped with live tracking and 30-day money-back satisfaction warranty.
                  </p>
                  <div className="pt-2">
                    <button
                      style={{ backgroundColor: design.primaryAccent }}
                      className="px-6 py-2.5 rounded-xl text-xs font-black text-white shadow-lg hover:brightness-110 transition-all cursor-pointer"
                    >
                      Explore Collection
                    </button>
                  </div>
                </div>
              )}

              {/* Featured Catalog Section */}
              <div className="p-8 space-y-6">
                <div className="flex items-center justify-between border-b border-zinc-800/40 pb-4">
                  <div>
                    <h3 className="text-base font-black">Featured Catalog</h3>
                    <p className="text-xs text-zinc-400 mt-0.5">
                      ⚡ Free express shipping on orders over $50 • 30-day money-back guarantee
                    </p>
                  </div>
                  <div className="relative w-48">
                    <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      placeholder="Search..."
                      className="w-full pl-8 pr-2 py-1.5 rounded-lg border border-zinc-700 bg-zinc-900 text-xs focus:outline-hidden"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {products.map((p) => (
                    <div
                      key={p.id}
                      className={`rounded-2xl border overflow-hidden transition-all ${
                        design.themeMode === 'light' ? 'bg-white border-zinc-200' : 'bg-zinc-900/60 border-zinc-800'
                      }`}
                    >
                      <div className="h-44 bg-zinc-800 overflow-hidden relative">
                        <img src={p.images?.[0]} alt={p.name} className="w-full h-full object-cover" />
                        <span className="absolute top-2 left-2 px-2 py-0.5 rounded bg-zinc-950/80 text-white font-mono text-[9px] font-bold tracking-wider">
                          {p.badge || p.format.toUpperCase()}
                        </span>
                        <div className="absolute bottom-2 left-2 px-3 py-1 rounded-lg bg-zinc-950/90 text-white font-mono text-sm font-black backdrop-blur-xs border border-zinc-800">
                          ${p.price} <span className="text-[10px] text-zinc-400 font-sans">{p.currency}</span>
                        </div>
                      </div>

                      <div className="p-4 space-y-2.5">
                        <h4 className="text-sm font-bold truncate">{p.name}</h4>
                        <p className="text-xs text-zinc-400 line-clamp-2">{p.description}</p>
                        <div className="pt-2 flex items-center gap-2">
                          <button
                            onClick={() => toast.info(`Viewing specs for ${p.name}`)}
                            className="flex-1 py-2 rounded-xl border border-zinc-700 text-xs font-bold text-zinc-300 hover:bg-zinc-800 cursor-pointer"
                          >
                            Specs & Options
                          </button>
                          <button
                            onClick={() => {
                              setCartCount(prev => prev + 1);
                              toast.success(`Added ${p.name} to cart!`);
                            }}
                            style={{ backgroundColor: design.primaryAccent }}
                            className="flex-1 py-2 rounded-xl text-xs font-black text-white shadow-md hover:brightness-110 cursor-pointer"
                          >
                            Add to Cart
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: ORDERS */}
      {activeTab === 'orders' && (
        <div className={`p-6 rounded-3xl border space-y-4 animate-fadeIn ${
          isDark ? 'bg-zinc-900 border-zinc-800' : 'bg-white border-[#E8E4DC] shadow-2xs'
        }`}>
          <div className="flex items-center justify-between">
            <div>
              <h3 className={`text-base font-bold ${isDark ? 'text-white' : 'text-[#17191D]'}`}>Orders History</h3>
              <p className={`text-xs mt-0.5 ${isDark ? 'text-zinc-400' : 'text-[#777A80]'}`}>Live e-commerce transactions and in-person POS sales</p>
            </div>
            <button
              onClick={() => setIsPosOpen(true)}
              className={`px-4 py-2 rounded-full text-xs font-bold cursor-pointer flex items-center gap-1.5 ${
                isDark ? 'bg-white hover:bg-zinc-200 text-[#17191D]' : 'bg-[#17191D] hover:bg-[#2a2d35] text-white'
              }`}
            >
              <Receipt className="w-3.5 h-3.5" />
              <span>Record New POS Order</span>
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className={`border-b text-[10px] font-bold uppercase tracking-wider ${
                isDark ? 'border-zinc-800 text-zinc-400' : 'border-[#E8E4DC] text-[#777A80]'
              }`}>
                <tr>
                  <th className="py-2.5 px-3">Order #</th>
                  <th className="py-2.5 px-3">Customer</th>
                  <th className="py-2.5 px-3">Type</th>
                  <th className="py-2.5 px-3">Items</th>
                  <th className="py-2.5 px-3">Total</th>
                  <th className="py-2.5 px-3">Payment</th>
                  <th className="py-2.5 px-3">Fulfillment</th>
                </tr>
              </thead>
              <tbody className={`divide-y ${isDark ? 'divide-zinc-800/80' : 'divide-[#E8E4DC]/70'}`}>
                {orders.map((o) => (
                  <tr key={o.id} className={isDark ? 'hover:bg-zinc-950/40' : 'hover:bg-[#F8F7F4]'}>
                    <td className="py-3 px-3 font-mono font-bold text-[#FF9B35]">{o.orderNumber}</td>
                    <td className="py-3 px-3">
                      <span className={`font-bold block ${isDark ? 'text-white' : 'text-[#17191D]'}`}>{o.customerName}</span>
                      <span className={`text-[10px] ${isDark ? 'text-zinc-400' : 'text-[#777A80]'}`}>{o.customerEmail}</span>
                    </td>
                    <td className="py-3 px-3">
                      <span className={`text-[11px] font-bold uppercase ${
                        o.type === 'pos' ? 'text-[#FF9B35]' : isDark ? 'text-zinc-300' : 'text-[#52545A]'
                      }`}>
                        {o.type}
                      </span>
                    </td>
                    <td className={`py-3 px-3 ${isDark ? 'text-zinc-400' : 'text-[#52545A]'}`}>{o.items.map(i => `${i.quantity}x ${i.name}`).join(', ')}</td>
                    <td className={`py-3 px-3 font-bold tabular-nums ${isDark ? 'text-white' : 'text-[#17191D]'}`}>${o.total.toFixed(2)}</td>
                    <td className="py-3 px-3">
                      <span className="text-[11px] font-bold uppercase text-emerald-600">
                        {o.paymentMethod} · {o.paymentStatus}
                      </span>
                    </td>
                    <td className="py-3 px-3">
                      <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                        isDark ? 'bg-zinc-800 text-zinc-300' : 'bg-[#F2EFE9] text-[#52545A]'
                      }`}>
                        {o.fulfillmentStatus}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: PRODUCTS & STOCK */}
      {activeTab === 'products' && (
        <div className={`p-6 rounded-3xl border space-y-4 animate-fadeIn ${
          isDark ? 'bg-zinc-900 border-zinc-800' : 'bg-white border-[#E8E4DC] shadow-2xs'
        }`}>
          <div className="flex items-center justify-between">
            <div>
              <h3 className={`text-base font-bold ${isDark ? 'text-white' : 'text-[#17191D]'}`}>Inventory & Stock</h3>
              <p className={`text-xs mt-0.5 ${isDark ? 'text-zinc-400' : 'text-[#777A80]'}`}>Manage product stock levels and physical SKU attributes</p>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={onOpenProductStudio}
                className={`px-4 py-2 rounded-full border text-xs font-bold cursor-pointer ${
                  isDark ? 'border-zinc-700 text-zinc-200 hover:bg-zinc-800' : 'border-[#E8E4DC] text-[#17191D] hover:bg-[#F8F7F4]'
                }`}
              >
                Go to Product Studio
              </button>
              <button
                onClick={() => setIsAddProductOpen(true)}
                className={`px-4 py-2 rounded-full text-xs font-bold cursor-pointer flex items-center gap-1.5 ${
                  isDark ? 'bg-white hover:bg-zinc-200 text-[#17191D]' : 'bg-[#17191D] hover:bg-[#2a2d35] text-white'
                }`}
              >
                <Plus className="w-3.5 h-3.5" />
                <span>New Product</span>
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className={`border-b text-[10px] font-bold uppercase tracking-wider ${
                isDark ? 'border-zinc-800 text-zinc-400' : 'border-[#E8E4DC] text-[#777A80]'
              }`}>
                <tr>
                  <th className="py-2.5 px-3">Product</th>
                  <th className="py-2.5 px-3">SKU</th>
                  <th className="py-2.5 px-3">Category</th>
                  <th className="py-2.5 px-3">Price</th>
                  <th className="py-2.5 px-3">Stock Count</th>
                  <th className="py-2.5 px-3">Status</th>
                </tr>
              </thead>
              <tbody className={`divide-y ${isDark ? 'divide-zinc-800/80' : 'divide-[#E8E4DC]/70'}`}>
                {products.map((p) => (
                  <tr key={p.id} className={isDark ? 'hover:bg-zinc-950/40' : 'hover:bg-[#F8F7F4]'}>
                    <td className="py-3 px-3 font-bold flex items-center gap-2.5">
                      <img src={p.images?.[0]} alt="" className="w-8 h-8 rounded-xl object-cover" />
                      <div>
                        <span className={isDark ? 'text-white' : 'text-[#17191D]'}>{p.name}</span>
                        {p.variants && p.variants.length > 0 && (
                          <span className={`text-[11px] font-semibold ml-2 inline-block tabular-nums ${
                            isDark ? 'text-[#FF9B35]' : 'text-[#C8640A]'
                          }`}>
                            · {p.variants.length} Variants ({p.variantOptions?.map(o => o.name).join(', ')})
                          </span>
                        )}
                      </div>
                    </td>
                    <td className={`py-3 px-3 font-mono ${isDark ? 'text-zinc-400' : 'text-[#777A80]'}`}>{p.sku || 'N/A'}</td>
                    <td className={`py-3 px-3 ${isDark ? 'text-zinc-300' : 'text-[#52545A]'}`}>{p.format}</td>
                    <td className={`py-3 px-3 font-bold tabular-nums ${isDark ? 'text-white' : 'text-[#17191D]'}`}>${p.price}</td>
                    <td className="py-3 px-3 font-bold text-emerald-600 tabular-nums">{p.inventory ?? 999} in stock</td>
                    <td className="py-3 px-3">
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase bg-emerald-50 text-emerald-700 border border-emerald-200">
                        {p.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 4: CUSTOMERS */}
      {activeTab === 'customers' && (
        <div className={`p-6 rounded-3xl border space-y-4 animate-fadeIn ${
          isDark ? 'bg-zinc-900 border-zinc-800' : 'bg-white border-[#E8E4DC] shadow-2xs'
        }`}>
          <h3 className={`text-base font-bold ${isDark ? 'text-white' : 'text-[#17191D]'}`}>Customer Profiles</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className={`border-b text-[10px] font-bold uppercase tracking-wider ${
                isDark ? 'border-zinc-800 text-zinc-400' : 'border-[#E8E4DC] text-[#777A80]'
              }`}>
                <tr>
                  <th className="py-2.5 px-3">Customer</th>
                  <th className="py-2.5 px-3">Phone</th>
                  <th className="py-2.5 px-3">Orders</th>
                  <th className="py-2.5 px-3">Lifetime Spend</th>
                  <th className="py-2.5 px-3">Last Active</th>
                </tr>
              </thead>
              <tbody className={`divide-y ${isDark ? 'divide-zinc-800/80' : 'divide-[#E8E4DC]/70'}`}>
                {customers.map((c) => (
                  <tr key={c.id} className={isDark ? 'hover:bg-zinc-950/40' : 'hover:bg-[#F8F7F4]'}>
                    <td className="py-3 px-3">
                      <span className={`font-bold block ${isDark ? 'text-white' : 'text-[#17191D]'}`}>{c.name}</span>
                      <span className={`text-[10px] ${isDark ? 'text-zinc-400' : 'text-[#777A80]'}`}>{c.email}</span>
                    </td>
                    <td className={`py-3 px-3 font-mono ${isDark ? 'text-zinc-400' : 'text-[#777A80]'}`}>{c.phone || 'N/A'}</td>
                    <td className={`py-3 px-3 font-bold tabular-nums ${isDark ? 'text-white' : 'text-[#17191D]'}`}>{c.totalOrders}</td>
                    <td className="py-3 px-3 font-bold text-[#FF9B35] tabular-nums">${c.totalSpent.toFixed(2)}</td>
                    <td className={`py-3 px-3 ${isDark ? 'text-zinc-400' : 'text-[#777A80]'}`}>{new Date(c.lastOrderAt).toLocaleDateString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 5, 6, 7: Shipping, Payments, Settings */}
      {(activeTab === 'shipping' || activeTab === 'payments' || activeTab === 'settings') && (
        <div className={`p-6 rounded-3xl border space-y-5 animate-fadeIn ${
          isDark ? 'bg-zinc-900 border-zinc-800' : 'bg-white border-[#E8E4DC] shadow-2xs'
        }`}>
          <div className="flex items-center justify-between">
            <h3 className={`text-base font-bold ${isDark ? 'text-white' : 'text-[#17191D]'}`}>
              {activeTab === 'shipping' ? 'Shipping & Fulfillment' : activeTab === 'payments' ? 'Payment Gateways & Payouts' : 'Store Settings & Domain'}
            </h3>
            <button
              onClick={() => setIsWizardOpen(true)}
              className="px-4 py-2 rounded-full bg-nc-gradient text-white text-xs font-bold cursor-pointer"
            >
              Configure in Wizard
            </button>
          </div>

          <div className={`p-4 rounded-2xl border space-y-2.5 text-xs ${
            isDark ? 'bg-zinc-950 border-zinc-800' : 'bg-[#F8F7F4] border-[#E8E4DC]'
          }`}>
            <div className={`flex justify-between py-1.5 border-b ${isDark ? 'border-zinc-800' : 'border-[#E8E4DC]'}`}>
              <span className={isDark ? 'text-zinc-400' : 'text-[#777A80]'}>Warehouse Origin:</span>
              <span className={`font-bold ${isDark ? 'text-white' : 'text-[#17191D]'}`}>{storeConfig.warehouseAddress}</span>
            </div>
            <div className={`flex justify-between py-1.5 border-b ${isDark ? 'border-zinc-800' : 'border-[#E8E4DC]'}`}>
              <span className={isDark ? 'text-zinc-400' : 'text-[#777A80]'}>Flat Shipping Rate:</span>
              <span className={`font-bold tabular-nums ${isDark ? 'text-white' : 'text-[#17191D]'}`}>${storeConfig.shippingRate}</span>
            </div>
            <div className={`flex justify-between py-1.5 border-b ${isDark ? 'border-zinc-800' : 'border-[#E8E4DC]'}`}>
              <span className={isDark ? 'text-zinc-400' : 'text-[#777A80]'}>Direct Bank Name:</span>
              <span className={`font-bold ${isDark ? 'text-white' : 'text-[#17191D]'}`}>{storeConfig.bankInfo.bankName}</span>
            </div>
            <div className={`flex justify-between py-1.5 border-b ${isDark ? 'border-zinc-800' : 'border-[#E8E4DC]'}`}>
              <span className={isDark ? 'text-zinc-400' : 'text-[#777A80]'}>Account / IBAN:</span>
              <span className={`font-bold font-mono ${isDark ? 'text-white' : 'text-[#17191D]'}`}>{storeConfig.bankInfo.accountNumber}</span>
            </div>
            <div className="flex justify-between py-1.5">
              <span className={isDark ? 'text-zinc-400' : 'text-[#777A80]'}>Custom Subdomain:</span>
              <span className="font-bold font-mono text-[#FF9B35]">{storeConfig.subdomain}.novacontent.shop</span>
            </div>
          </div>
        </div>
      )}

      {/* Modals */}
      <StoreSetupWizardModal
        isOpen={isWizardOpen}
        onClose={() => setIsWizardOpen(false)}
        initialConfig={storeConfig}
        onSave={handleSaveConfig}
        isDark={isDark}
      />

      <StorefrontPosModal
        isOpen={isPosOpen}
        onClose={() => setIsPosOpen(false)}
        products={products}
        currencyCode={storeConfig.currency}
        onSaleComplete={handlePosSaleCompleted}
        isDark={isDark}
      />

      <StoreDesignerModal
        isOpen={isDesignerOpen}
        onClose={() => setIsDesignerOpen(false)}
        design={design}
        onSave={handleSaveDesign}
        storeConfig={storeConfig}
        products={products}
      />

      <ProductCreateModal
        isOpen={isAddProductOpen}
        onClose={() => setIsAddProductOpen(false)}
        onProductCreated={handleProductCreated}
        currencyCode={storeConfig.currency}
        isDark={isDark}
      />

      {/* Launch Checklist Modal */}
      {isChecklistOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-fadeIn">
          <div className={`relative w-full max-w-lg rounded-3xl shadow-2xl border overflow-hidden p-6 space-y-4 ${
            isDark ? 'bg-zinc-900 border-zinc-800 text-zinc-100' : 'bg-white border-[#E8E4DC] text-[#17191D]'
          }`}>
            <div className={`flex items-center justify-between border-b pb-3 ${isDark ? 'border-zinc-800' : 'border-[#E8E4DC]'}`}>
              <div className="flex items-center gap-2">
                <CheckSquare className="w-5 h-5 text-[#FF9B35]" />
                <h3 className={`text-base font-bold ${isDark ? 'text-white' : 'text-[#17191D]'}`}>Store Launch Checklist</h3>
              </div>
              <button onClick={() => setIsChecklistOpen(false)} className={`p-1 rounded-full cursor-pointer ${isDark ? 'text-zinc-400 hover:text-white' : 'text-[#777A80] hover:text-[#17191D]'}`}>
                <XIcon className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-3 text-xs">
              {[
                { title: 'Configure Store Subdomain & Brand', done: true },
                { title: 'Add at least 2 high-converting products', done: products.length >= 2 },
                { title: 'Set up Bank Transfer / Payout coordinates', done: true },
                { title: 'Test Point of Sale (POS) Counter sale', done: orders.some(o => o.type === 'pos') },
                { title: 'Publish Storefront to Edge CDN', done: true }
              ].map((item, idx) => (
                <div key={idx} className={`flex items-center gap-2.5 p-3 rounded-2xl border ${
                  isDark ? 'border-zinc-800 bg-zinc-950' : 'border-[#E8E4DC] bg-[#F8F7F4]'
                }`}>
                  <div className={`w-5 h-5 rounded-full flex items-center justify-center text-white ${
                    item.done ? 'bg-[#FF9B35]' : isDark ? 'bg-zinc-700' : 'bg-[#D5CFC4]'
                  }`}>
                    <Check className="w-3 h-3 stroke-[3]" />
                  </div>
                  <span className={`font-semibold ${item.done ? (isDark ? 'text-white' : 'text-[#17191D]') : (isDark ? 'text-zinc-500' : 'text-[#777A80]')}`}>
                    {item.title}
                  </span>
                </div>
              ))}
            </div>
            <button
              onClick={() => setIsChecklistOpen(false)}
              className={`w-full py-2.5 rounded-full text-xs font-bold cursor-pointer ${
                isDark ? 'bg-white text-[#17191D] hover:bg-zinc-200' : 'bg-[#17191D] text-white hover:bg-[#2a2d35]'
              }`}
            >
              Got it
            </button>
          </div>
        </div>
      )}

      {/* Live Store Preview Modal (when clicking View Store) */}
      {isLiveStorePreviewOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs animate-fadeIn">
          <div className="relative w-full max-w-5xl bg-[#080a12] text-white rounded-3xl shadow-2xl border border-zinc-800 overflow-hidden flex flex-col max-h-[92vh]">
            <div className="px-6 py-3 border-b border-zinc-800 flex items-center justify-between bg-zinc-950">
              <div className="flex items-center gap-2 text-xs font-mono text-zinc-400">
                <Globe className="w-4 h-4 text-[#FF9B35]" />
                <span>{fullStoreUrl}</span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={copyStoreUrl}
                  className="px-3.5 py-1.5 rounded-full border border-zinc-700 hover:bg-zinc-800 text-xs text-zinc-200 flex items-center gap-1.5 cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copy URL</span>
                </button>
                <button
                  onClick={() => setIsLiveStorePreviewOpen(false)}
                  className="p-1.5 rounded-full text-zinc-400 hover:text-white hover:bg-zinc-800 cursor-pointer"
                >
                  <XIcon className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto">
              <div className="py-2 bg-emerald-600 text-center text-xs font-bold text-white">
                ⚡ Fast Tracked Shipping • 30-Day Money-Back Guarantee • In-Store Pickup Available
              </div>
              <nav className="px-6 py-4 flex items-center justify-between border-b border-zinc-800 bg-zinc-950">
                <span className="font-black text-sm">{storeConfig.name}</span>
                <span className="text-xs text-zinc-400">Official Storefront</span>
              </nav>
              <div className="p-8 text-center bg-gradient-to-r from-[#06164c] to-[#105170] py-14 space-y-3">
                <span className="text-[10px] font-extrabold uppercase px-2.5 py-0.5 rounded bg-emerald-400/20 text-emerald-300 border border-emerald-400/30">
                  OFFICIAL STORE & DIGITAL PRODUCTS
                </span>
                <h2 className="text-3xl font-black">{design.sections[0]?.headline || `High-Converting Solutions & Products for ${storeConfig.name}`}</h2>
                <p className="text-xs text-zinc-300 max-w-md mx-auto">{design.sections[0]?.subheadline}</p>
              </div>
              <div className="p-6 grid grid-cols-2 gap-4">
                {products.map(p => (
                  <div key={p.id} className="p-4 rounded-xl border border-zinc-800 bg-zinc-900/60 flex items-center gap-4">
                    <img src={p.images?.[0]} alt="" className="w-20 h-20 rounded-xl object-cover" />
                    <div>
                      <h4 className="font-bold text-xs">{p.name}</h4>
                      <p className="text-[11px] text-zinc-400 line-clamp-1">{p.shortDescription || p.description}</p>
                      <span className="font-mono text-emerald-400 text-sm font-bold block mt-1">${p.price}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

function CheckCircleIcon(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}>
      <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
      <polyline points="22 4 12 14.01 9 11.01" />
    </svg>
  );
}

function XIcon(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}>
      <line x1="18" y1="6" x2="6" y2="18" />
      <line x1="6" y1="6" x2="18" y2="18" />
    </svg>
  );
}

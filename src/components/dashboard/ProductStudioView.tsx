import React, { useState } from 'react';
import { 
  Sparkles, 
  ExternalLink, 
  BookOpen, 
  Package, 
  GraduationCap, 
  Users, 
  LayoutTemplate, 
  FileText, 
  Briefcase, 
  Search, 
  Check, 
  Eye, 
  ListOrdered, 
  Trash2, 
  Edit3, 
  ArrowRight,
  Plus,
  ShoppingBag,
  Layers,
  X
} from 'lucide-react';
import { StoreProduct, StoreConfig, ProductVariantItem } from '../../types/storeStudio';
import { ProductCreateModal } from './ProductCreateModal';
import { storeStudioService } from '../../services/storeStudioService';
import { toast } from 'react-toastify';

interface ProductStudioViewProps {
  isDark?: boolean;
  storeConfig: StoreConfig;
  onOpenStorefrontStudio: () => void;
}

export const ProductStudioView: React.FC<ProductStudioViewProps> = ({
  isDark = false,
  storeConfig,
  onOpenStorefrontStudio
}) => {
  const [products, setProducts] = useState<StoreProduct[]>(() => storeStudioService.getProducts());
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<StoreProduct | null>(null);
  const [initialFormatSelection, setInitialFormatSelection] = useState<string>('physical');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedFilter, setSelectedFilter] = useState('All');
  const [curriculumModalProduct, setCurriculumModalProduct] = useState<StoreProduct | null>(null);
  const [previewProduct, setPreviewProduct] = useState<StoreProduct | null>(null);
  const [selectedPreviewVariant, setSelectedPreviewVariant] = useState<ProductVariantItem | null>(null);

  const quickCategories = [
    { label: 'New Physical Goods', icon: Package, format: 'physical' },
    { label: 'New Ebook', icon: BookOpen, format: 'ebook' },
    { label: 'New Course', icon: GraduationCap, format: 'course' },
    { label: 'New Coaching', icon: Users, format: 'coaching' },
    { label: 'New Templates', icon: LayoutTemplate, format: 'template' },
    { label: 'New Guide', icon: FileText, format: 'guide' },
    { label: 'New Service', icon: Briefcase, format: 'service' },
    { label: 'New All Digital', icon: Sparkles, format: 'digital' }
  ];

  const filterPills = [
    'All',
    'Physical Product',
    'Ebook',
    'Course',
    'Coaching',
    'Template',
    'Guide',
    'Service',
    'Digital Product'
  ];

  const filteredProducts = products.filter(p => {
    const matchesSearch = p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                          p.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
                          (p.sku && p.sku.toLowerCase().includes(searchQuery.toLowerCase()));
    if (!matchesSearch) return false;

    if (selectedFilter === 'All') return true;
    if (selectedFilter === 'Physical Product') return p.type === 'physical' || p.format.toLowerCase().includes('physical');
    if (selectedFilter === 'Ebook') return p.type === 'ebook' || p.format.toLowerCase().includes('ebook');
    if (selectedFilter === 'Course') return p.type === 'course' || p.format.toLowerCase().includes('course');
    if (selectedFilter === 'Coaching') return p.type === 'coaching' || p.format.toLowerCase().includes('coaching');
    if (selectedFilter === 'Template') return p.type === 'template' || p.format.toLowerCase().includes('template');
    if (selectedFilter === 'Guide') return p.type === 'guide' || p.format.toLowerCase().includes('guide');
    if (selectedFilter === 'Service') return p.type === 'service' || p.format.toLowerCase().includes('service');
    if (selectedFilter === 'Digital Product') return p.type === 'digital' || p.format.toLowerCase().includes('digital') || p.type === 'download';

    return true;
  });

  const handleCreateProduct = (product: StoreProduct) => {
    if (products.some(p => p.id === product.id)) {
      const updated = storeStudioService.updateProduct(product);
      setProducts(updated);
    } else {
      const updated = storeStudioService.addProduct(product);
      setProducts(updated);
    }
    setEditingProduct(null);
  };

  const handleDeleteProduct = (id: string, name: string) => {
    if (confirm(`Are you sure you want to delete "${name}"?`)) {
      const updated = storeStudioService.deleteProduct(id);
      setProducts(updated);
      toast.info(`Deleted ${name}`);
    }
  };

  const openQuickCreate = (format: string) => {
    setEditingProduct(null);
    setInitialFormatSelection(format);
    setIsCreateModalOpen(true);
  };

  return (
    <div className="space-y-6 animate-fadeIn pb-12 font-['Plus_Jakarta_Sans',sans-serif]">
      {/* Top Header Section */}
      <div className={`p-6 rounded-3xl border transition-all ${
        isDark ? 'bg-zinc-900 border-zinc-800' : 'bg-white border-[#E8E4DC] shadow-sm'
      }`}>
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className={`text-2xl font-bold tracking-tight ${isDark ? 'text-white' : 'text-[#17191D]'}`}>
                AI Product Creator & Catalog
              </h1>
              <span className={`text-xs font-medium tabular-nums ${isDark ? 'text-zinc-400' : 'text-[#777A80]'}`}>
                · {products.length} Active
              </span>
            </div>
            <p className={`text-xs mt-1.5 max-w-2xl ${isDark ? 'text-zinc-400' : 'text-[#52545A]'}`}>
              Create physical merchandise, digital products, coaching, ebooks, templates, and courses aligned with {storeConfig.name} Brand DNA.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              onClick={onOpenStorefrontStudio}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-full border text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                isDark 
                  ? 'border-zinc-700 bg-zinc-950 hover:bg-zinc-800 text-zinc-200' 
                  : 'border-[#E8E4DC] bg-white hover:bg-[#F2EFE9] text-[#17191D]'
              }`}
            >
              <BookOpen className="w-4 h-4 text-[#FF9B35]" />
              <span>Open Storefront Studio</span>
            </button>

            <button
              onClick={() => {
                setEditingProduct(null);
                setInitialFormatSelection('physical');
                setIsCreateModalOpen(true);
              }}
              className="flex items-center gap-2 px-5 py-2.5 rounded-full bg-nc-gradient hover:opacity-95 text-white text-xs font-semibold transition-all shadow-sm cursor-pointer whitespace-nowrap"
            >
              <Sparkles className="w-4 h-4" />
              <span>Create Product with AI</span>
            </button>
          </div>
        </div>

        {/* Quick Category Action Row (8 Cards) */}
        <div className={`grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2.5 mt-6 pt-6 border-t ${isDark ? 'border-zinc-800' : 'border-[#E8E4DC]'}`}>
          {quickCategories.map((cat) => {
            const Icon = cat.icon;
            return (
              <button
                key={cat.label}
                onClick={() => openQuickCreate(cat.format)}
                className={`p-3 rounded-2xl border text-center transition-all group cursor-pointer flex flex-col items-center justify-center gap-2 ${
                  isDark
                    ? 'border-zinc-800 bg-zinc-950 hover:bg-zinc-800 hover:border-[#FF9B35]/50'
                    : 'border-[#E8E4DC] bg-[#F8F7F4] hover:bg-white hover:border-[#FF9B35]/60'
                }`}
              >
                <div className={`w-8 h-8 rounded-xl flex items-center justify-center transition-colors ${
                  isDark ? 'bg-zinc-800 text-[#FF9B35] group-hover:bg-[#FF9B35] group-hover:text-white' : 'bg-[#FFF5EC] text-[#FF9B35] group-hover:bg-[#17191D] group-hover:text-white'
                }`}>
                  <Icon className="w-4 h-4" />
                </div>
                <span className={`text-[11px] font-semibold tracking-tight leading-tight transition-colors ${
                  isDark ? 'text-zinc-300 group-hover:text-white' : 'text-[#17191D]'
                }`}>
                  {cat.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Search & Filter Bar */}
      <div className={`p-4 rounded-2xl border space-y-3 ${
        isDark ? 'bg-zinc-900 border-zinc-800' : 'bg-white border-[#E8E4DC] shadow-sm'
      }`}>
        <div className="flex flex-col sm:flex-row items-center gap-3">
          <div className="relative flex-1 w-full">
            <Search className={`w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 ${isDark ? 'text-zinc-500' : 'text-[#777A80]'}`} />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search products by title, SKU, or type..."
              className={`w-full pl-10 pr-4 py-2.5 rounded-full border text-xs focus:outline-hidden transition-all ${
                isDark 
                  ? 'border-zinc-800 bg-zinc-950 text-white focus:border-[#FF9B35] placeholder-zinc-500' 
                  : 'border-[#E8E4DC] bg-[#F8F7F4] text-[#17191D] focus:border-[#FF9B35] focus:bg-white placeholder-[#777A80]'
              }`}
            />
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto w-full sm:w-auto pb-1 sm:pb-0">
            {filterPills.map((pill) => {
              const isSelected = selectedFilter === pill;
              return (
                <button
                  key={pill}
                  onClick={() => setSelectedFilter(pill)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
                    isSelected
                      ? isDark ? 'bg-white text-[#17191D] shadow-xs' : 'bg-[#17191D] text-white shadow-xs'
                      : isDark
                      ? 'text-zinc-400 hover:text-white hover:bg-zinc-800'
                      : 'text-[#52545A] hover:text-[#17191D] hover:bg-[#F2EFE9]'
                  }`}
                >
                  {pill}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Product Catalog Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {filteredProducts.map((prod) => (
          <div
            key={prod.id}
            className={`rounded-3xl border overflow-hidden flex flex-col justify-between transition-all group ${
              isDark 
                ? 'bg-zinc-900 border-zinc-800 hover:border-zinc-700' 
                : 'bg-white border-[#E8E4DC] shadow-sm hover:border-[#D4CFC4]'
            }`}
          >
            <div>
              {/* Image & Price Header */}
              <div className="relative h-48 bg-zinc-900 overflow-hidden">
                <img
                  src={prod.images?.[0]}
                  alt={prod.name}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                />
                <span className="absolute top-3 left-3 px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider bg-[#17191D]/90 text-white backdrop-blur-xs">
                  {prod.badge || prod.format.toUpperCase()}
                </span>

                <div className="absolute bottom-3 left-3 px-3 py-1 rounded-full bg-[#17191D]/90 text-white font-mono text-sm font-bold tabular-nums backdrop-blur-xs border border-white/10">
                  ${prod.price} <span className="text-[10px] text-zinc-300 font-sans font-medium">{prod.currency}</span>
                </div>
              </div>

              {/* Body Content */}
              <div className="p-5 space-y-3">
                <h3 className={`text-base font-bold line-clamp-1 transition-colors ${
                  isDark ? 'text-white group-hover:text-[#FF9B35]' : 'text-[#17191D] group-hover:text-[#FF9B35]'
                }`}>
                  {prod.name}
                </h3>

                <p className={`text-xs line-clamp-2 ${isDark ? 'text-zinc-400' : 'text-[#52545A]'}`}>
                  {prod.description}
                </p>

                {/* INCLUDES Bullet items */}
                <div className={`pt-2.5 border-t space-y-1.5 ${isDark ? 'border-zinc-800' : 'border-[#E8E4DC]'}`}>
                  <span className={`text-[10px] font-mono font-bold uppercase tracking-wider block ${isDark ? 'text-zinc-500' : 'text-[#777A80]'}`}>
                    INCLUDES
                  </span>
                  {prod.includes?.slice(0, 2).map((inc, i) => (
                    <div key={i} className="flex items-start gap-2 text-xs">
                      <Check className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" />
                      <span className={`line-clamp-1 ${isDark ? 'text-zinc-300' : 'text-[#17191D]'}`}>
                        {inc}
                      </span>
                    </div>
                  ))}
                </div>

                {/* Variations metadata */}
                {prod.variants && prod.variants.length > 0 && (
                  <div className="pt-1 flex items-center gap-1.5 text-[11px] font-medium text-[#FF9B35]">
                    <Layers className="w-3.5 h-3.5 shrink-0" />
                    <span className="tabular-nums">
                      {prod.variants.length} Variants · {prod.variantOptions?.map(o => o.name).join(', ')}
                    </span>
                  </div>
                )}
              </div>
            </div>

            {/* Footer Action Buttons */}
            <div className={`p-4 border-t flex items-center justify-between gap-2 ${
              isDark ? 'border-zinc-800 bg-zinc-950/60' : 'border-[#E8E4DC] bg-[#F8F7F4]'
            }`}>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  onClick={() => {
                    setPreviewProduct(prod);
                    setSelectedPreviewVariant(prod.variants?.[0] || null);
                  }}
                  className={`flex items-center gap-1 px-2.5 py-1.5 rounded-full text-[11px] font-semibold border transition-colors cursor-pointer ${
                    isDark 
                      ? 'border-zinc-700 bg-zinc-900 hover:bg-zinc-800 text-zinc-300' 
                      : 'border-[#E8E4DC] bg-white hover:bg-[#F2EFE9] text-[#17191D]'
                  }`}
                  title="Preview Product"
                >
                  <Eye className="w-3 h-3 text-[#FF9B35]" />
                  <span>Preview</span>
                </button>

                {prod.curriculum && (
                  <button
                    onClick={() => setCurriculumModalProduct(prod)}
                    className={`flex items-center gap-1 px-2.5 py-1.5 rounded-full text-[11px] font-semibold border transition-colors cursor-pointer ${
                      isDark 
                        ? 'border-zinc-700 bg-zinc-900 hover:bg-zinc-800 text-zinc-300' 
                        : 'border-[#E8E4DC] bg-white hover:bg-[#F2EFE9] text-[#17191D]'
                    }`}
                    title="View Course Curriculum"
                  >
                    <ListOrdered className="w-3 h-3 text-emerald-500" />
                    <span>Curriculum</span>
                  </button>
                )}

                <button
                  onClick={() => {
                    if (prod.portalUrl) {
                      toast.info(`Opening customer access portal: ${prod.portalUrl}`);
                    } else {
                      toast.info(`Digital access portal configured for ${prod.name}`);
                    }
                  }}
                  className={`flex items-center gap-1 px-2.5 py-1.5 rounded-full text-[11px] font-semibold border transition-colors cursor-pointer ${
                    isDark 
                      ? 'border-zinc-700 bg-zinc-900 hover:bg-zinc-800 text-zinc-300' 
                      : 'border-[#E8E4DC] bg-white hover:bg-[#F2EFE9] text-[#17191D]'
                  }`}
                  title="Customer Portal"
                >
                  <ExternalLink className="w-3 h-3 text-[#FF9B35]" />
                  <span>Portal</span>
                </button>

                <button
                  onClick={() => {
                    setEditingProduct(prod);
                    setIsCreateModalOpen(true);
                  }}
                  className={`flex items-center gap-1 px-2.5 py-1.5 rounded-full text-[11px] font-semibold border transition-all cursor-pointer ${
                    isDark 
                      ? 'border-[#FF9B35]/40 bg-[#FF9B35]/10 hover:bg-[#FF9B35]/20 text-[#FF9B35]' 
                      : 'border-[#FF9B35]/40 bg-[#FFF5EC] hover:bg-[#FFEAD6] text-[#17191D]'
                  }`}
                  title="Generate or Edit SEO Description"
                >
                  <Sparkles className="w-3 h-3 text-[#FF9B35]" />
                  <span>AI Description</span>
                </button>
              </div>

              <div className="flex items-center gap-1">
                <button
                  onClick={() => handleDeleteProduct(prod.id, prod.name)}
                  className="p-1.5 rounded-full text-zinc-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors cursor-pointer"
                  title="Delete Product"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Curriculum Modal */}
      {curriculumModalProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-fadeIn">
          <div className={`relative w-full max-w-xl rounded-3xl shadow-2xl border overflow-hidden flex flex-col max-h-[85vh] ${
            isDark ? 'bg-zinc-900 border-zinc-800 text-zinc-100' : 'bg-white border-[#E8E4DC] text-[#17191D]'
          }`}>
            <div className={`px-6 py-4 border-b flex items-center justify-between ${
              isDark ? 'border-zinc-800 bg-zinc-950' : 'border-[#E8E4DC] bg-[#F8F7F4]'
            }`}>
              <div className="flex items-center gap-2.5">
                <GraduationCap className="w-5 h-5 text-[#FF9B35]" />
                <div>
                  <h3 className={`text-sm font-bold ${isDark ? 'text-white' : 'text-[#17191D]'}`}>{curriculumModalProduct.name}</h3>
                  <span className={`text-[11px] ${isDark ? 'text-zinc-400' : 'text-[#777A80]'}`}>Course Curriculum & Modules</span>
                </div>
              </div>
              <button
                onClick={() => setCurriculumModalProduct(null)}
                className="p-1.5 rounded-full text-zinc-400 hover:text-[#17191D] dark:hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-4">
              {curriculumModalProduct.curriculum?.map((mod, idx) => (
                <div key={idx} className={`p-4 rounded-2xl border space-y-2 ${
                  isDark ? 'border-zinc-800 bg-zinc-950' : 'border-[#E8E4DC] bg-[#F8F7F4]'
                }`}>
                  <span className="text-xs font-bold text-[#FF9B35] block">
                    {mod.title}
                  </span>
                  <div className="space-y-1.5 pl-2">
                    {mod.lessons.map((les, lIdx) => (
                      <div key={lIdx} className={`flex items-center gap-2 text-xs ${isDark ? 'text-zinc-300' : 'text-[#17191D]'}`}>
                        <span className={`w-4 h-4 rounded-full text-[10px] font-bold tabular-nums flex items-center justify-center shrink-0 ${
                          isDark ? 'bg-zinc-800 text-[#FF9B35]' : 'bg-[#FFF5EC] text-[#FF9B35]'
                        }`}>
                          {lIdx + 1}
                        </span>
                        <span>{les}</span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            <div className={`px-6 py-3.5 border-t flex justify-end ${
              isDark ? 'border-zinc-800 bg-zinc-950' : 'border-[#E8E4DC] bg-[#F8F7F4]'
            }`}>
              <button
                onClick={() => setCurriculumModalProduct(null)}
                className={`px-5 py-2 rounded-full text-xs font-semibold cursor-pointer ${
                  isDark ? 'bg-white text-[#17191D] hover:bg-zinc-200' : 'bg-[#17191D] text-white hover:bg-[#2a2d35]'
                }`}
              >
                Close Curriculum
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Product Preview Modal */}
      {previewProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-fadeIn">
          <div className={`relative w-full max-w-2xl rounded-3xl shadow-2xl border overflow-hidden flex flex-col max-h-[90vh] ${
            isDark ? 'bg-zinc-900 border-zinc-800 text-zinc-100' : 'bg-white border-[#E8E4DC] text-[#17191D]'
          }`}>
            <div className={`px-6 py-4 border-b flex items-center justify-between ${
              isDark ? 'border-zinc-800 bg-zinc-950' : 'border-[#E8E4DC] bg-[#F8F7F4]'
            }`}>
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-[#FFF5EC] text-[#FF9B35] uppercase shrink-0">
                  {previewProduct.badge || previewProduct.format}
                </span>
                <h3 className={`text-sm font-bold truncate ${isDark ? 'text-white' : 'text-[#17191D]'}`}>{previewProduct.name}</h3>
              </div>
              <button
                onClick={() => setPreviewProduct(null)}
                className="p-1.5 rounded-full text-zinc-400 hover:text-[#17191D] dark:hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-5">
              <div className="h-64 rounded-2xl overflow-hidden bg-zinc-900 relative">
                <img src={previewProduct.images?.[0]} alt={previewProduct.name} className="w-full h-full object-cover" />
                <div className="absolute bottom-4 left-4 px-4 py-1.5 rounded-full bg-[#17191D]/90 text-white font-mono text-lg font-bold tabular-nums backdrop-blur-md border border-white/10 flex items-center gap-2">
                  <span>${selectedPreviewVariant ? selectedPreviewVariant.price : previewProduct.price}</span>
                  <span className="text-xs text-zinc-400 font-sans">{previewProduct.currency}</span>
                  {selectedPreviewVariant && (
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 font-mono font-bold">
                      {selectedPreviewVariant.inventory} in stock
                    </span>
                  )}
                </div>
              </div>

              {/* Interactive Variant Selector if variants exist */}
              {previewProduct.variantOptions && previewProduct.variantOptions.length > 0 && previewProduct.variants && (
                <div className={`p-4 rounded-2xl border space-y-3 ${
                  isDark ? 'bg-zinc-950 border-zinc-800' : 'bg-[#F8F7F4] border-[#E8E4DC]'
                }`}>
                  <div className="flex items-center justify-between">
                    <span className={`text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 ${isDark ? 'text-white' : 'text-[#17191D]'}`}>
                      <Layers className="w-3.5 h-3.5 text-[#FF9B35]" />
                      <span>Available Product Variations</span>
                    </span>
                    {selectedPreviewVariant && (
                      <span className="text-[11px] font-semibold text-[#FF9B35]">
                        Selected: {selectedPreviewVariant.title}
                      </span>
                    )}
                  </div>

                  <div className="space-y-2.5">
                    {previewProduct.variantOptions.map((opt) => (
                      <div key={opt.id} className="space-y-1">
                        <span className={`text-[11px] font-bold block ${isDark ? 'text-zinc-300' : 'text-[#52545A]'}`}>{opt.name}:</span>
                        <div className="flex flex-wrap gap-1.5">
                          {opt.values.map((val) => {
                            const isSelected = selectedPreviewVariant?.options[opt.name] === val ||
                                              (selectedPreviewVariant?.title.includes(val));
                            return (
                              <button
                                key={val}
                                type="button"
                                onClick={() => {
                                  const match = previewProduct.variants?.find(v => {
                                    if (v.options[opt.name] === val) return true;
                                    return v.title.includes(val);
                                  });
                                  if (match) setSelectedPreviewVariant(match);
                                }}
                                className={`px-3 py-1 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                                  isSelected
                                    ? isDark ? 'bg-white text-[#17191D] shadow-xs' : 'bg-[#17191D] text-white shadow-xs'
                                    : isDark
                                    ? 'bg-zinc-900 text-zinc-300 border border-zinc-700 hover:border-zinc-500'
                                    : 'bg-white text-[#17191D] border border-[#E8E4DC] hover:border-[#17191D]/40'
                                }`}
                              >
                                {val}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <h4 className={`text-lg font-bold ${isDark ? 'text-white' : 'text-[#17191D]'}`}>{previewProduct.name}</h4>
                <p className={`text-xs mt-2 leading-relaxed ${isDark ? 'text-zinc-400' : 'text-[#52545A]'}`}>{previewProduct.description}</p>
              </div>

              <div className={`p-4 rounded-2xl border space-y-2 ${
                isDark ? 'bg-zinc-950 border-zinc-800' : 'bg-[#F8F7F4] border-[#E8E4DC]'
              }`}>
                <span className={`text-xs font-bold block ${isDark ? 'text-white' : 'text-[#17191D]'}`}>Deliverables Included:</span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {previewProduct.includes.map((inc, i) => (
                    <div key={i} className={`flex items-center gap-2 text-xs ${isDark ? 'text-zinc-300' : 'text-[#17191D]'}`}>
                      <Check className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                      <span>{inc}</span>
                    </div>
                  ))}
                </div>
              </div>

              {previewProduct.seoKeywords && previewProduct.seoKeywords.length > 0 && (
                <div className={`p-4 rounded-2xl border space-y-1.5 ${
                  isDark ? 'bg-zinc-950 border-zinc-800' : 'bg-[#FFF5EC]/60 border-[#FF9B35]/20'
                }`}>
                  <span className={`text-[11px] font-bold block ${isDark ? 'text-zinc-200' : 'text-[#17191D]'}`}>SEO Search Keywords:</span>
                  <div className="flex flex-wrap gap-1.5 text-[11px] font-medium text-[#FF9B35]">
                    {previewProduct.seoKeywords.map((kw, i) => (
                      <span key={i}>
                        #{kw}{i < previewProduct.seoKeywords!.length - 1 ? ' ·' : ''}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className={`px-6 py-4 border-t flex items-center justify-between ${
              isDark ? 'border-zinc-800 bg-zinc-950' : 'border-[#E8E4DC] bg-[#F8F7F4]'
            }`}>
              <span className={`text-xs font-mono ${isDark ? 'text-zinc-400' : 'text-[#777A80]'}`}>SKU: {selectedPreviewVariant?.sku || previewProduct.sku || 'N/A'}</span>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => {
                    const prod = previewProduct;
                    setPreviewProduct(null);
                    setEditingProduct(prod);
                    setIsCreateModalOpen(true);
                  }}
                  className="px-4 py-2 rounded-full bg-nc-gradient hover:opacity-95 text-white text-xs font-semibold transition-all flex items-center gap-1.5 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Edit / AI Description</span>
                </button>
                <button
                  onClick={() => setPreviewProduct(null)}
                  className={`px-5 py-2 rounded-full text-xs font-semibold cursor-pointer ${
                    isDark ? 'bg-white text-[#17191D] hover:bg-zinc-200' : 'bg-[#17191D] hover:bg-[#2a2d35] text-white'
                  }`}
                >
                  Done
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* AI Product Creator Modal */}
      <ProductCreateModal
        isOpen={isCreateModalOpen}
        onClose={() => {
          setIsCreateModalOpen(false);
          setEditingProduct(null);
        }}
        initialFormat={initialFormatSelection}
        initialProduct={editingProduct}
        onProductCreated={handleCreateProduct}
        currencyCode={storeConfig.currency}
      />
    </div>
  );
};

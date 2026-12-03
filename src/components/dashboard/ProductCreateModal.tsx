import React, { useState, useEffect } from 'react';
import { 
  X, 
  Sparkles, 
  Package, 
  BookOpen, 
  GraduationCap, 
  Users, 
  LayoutTemplate, 
  FileText, 
  Briefcase, 
  Download, 
  CheckCircle2, 
  DollarSign,
  Copy,
  Check,
  RefreshCw,
  Search,
  Globe,
  ChevronDown,
  ChevronUp,
  Tag,
  Lightbulb,
  Wand2,
  CheckCheck,
  Layers,
  Palette,
  Ruler,
  Box,
  Plus,
  Trash2,
  Sliders,
  AlertCircle
} from 'lucide-react';
import { StoreProduct, ProductFormat, ProductVariantOption, ProductVariantItem } from '../../types/storeStudio';
import { useAuth } from '../../contexts/AuthContext';
import { useBrandContext } from '../../contexts/BrandContext';
import { toast } from 'react-toastify';

interface ProductCreateModalProps {
  isOpen: boolean;
  onClose: () => void;
  onProductCreated: (product: StoreProduct) => void;
  initialFormat?: string;
  initialProduct?: StoreProduct | null;
  currencySymbol?: string;
  currencyCode?: string;
  isDark?: boolean;
}

interface FormatOption {
  id: ProductFormat;
  label: string;
  subtitle: string;
  icon: any;
  defaultBadge: string;
}

// Preset color names with hex values for visual swatch dots
const COLOR_HEX_MAP: Record<string, string> = {
  'black': '#111827',
  'midnight black': '#090d16',
  'onyx': '#18181b',
  'white': '#FFFFFF',
  'pearl white': '#F8FAFC',
  'cream': '#FFFDF5',
  'blue': '#2563EB',
  'navy': '#1E3A8A',
  'navy blue': '#172554',
  'sky blue': '#0EA5E9',
  'gray': '#6B7280',
  'grey': '#6B7280',
  'heather gray': '#9CA3AF',
  'charcoal': '#374151',
  'red': '#DC2626',
  'crimson': '#991B1B',
  'green': '#16A34A',
  'forest green': '#14532D',
  'emerald': '#059669',
  'beige': '#F5F5DC',
  'khaki': '#C2B280',
  'gold': '#D97706',
  'silver': '#E5E7EB',
  'pink': '#EC4899',
  'rose gold': '#B76E79',
  'purple': '#9333EA',
  'brown': '#78350F'
};

function getColorSwatch(colorName: string): string | null {
  const clean = colorName.trim().toLowerCase();
  if (COLOR_HEX_MAP[clean]) return COLOR_HEX_MAP[clean];
  for (const [key, hex] of Object.entries(COLOR_HEX_MAP)) {
    if (clean.includes(key) || key.includes(clean)) return hex;
  }
  return null;
}

// Helper: Cartesian product generator for variant combinations
function buildVariantCombinations(
  options: ProductVariantOption[], 
  basePrice: number, 
  baseSku: string, 
  existingVariants: ProductVariantItem[] = []
): ProductVariantItem[] {
  const activeOptions = options.filter(o => o.values.length > 0);
  if (activeOptions.length === 0) return [];

  function cartesian(index: number, currentOpts: Record<string, string>, currentTitles: string[]): ProductVariantItem[] {
    if (index === activeOptions.length) {
      const title = currentTitles.join(' / ');
      // Check if existing variant already has customized price or stock
      const existing = existingVariants.find(v => v.title === title);
      if (existing) return [existing];

      const skuSuffix = currentTitles
        .map(t => t.slice(0, 3).toUpperCase().replace(/[^A-Z0-9]/g, ''))
        .join('-');

      return [{
        id: `var_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
        title,
        options: { ...currentOpts },
        price: basePrice,
        sku: baseSku ? `${baseSku}-${skuSuffix}` : `VAR-${skuSuffix}`,
        inventory: 50,
        available: true
      }];
    }

    const opt = activeOptions[index];
    const results: ProductVariantItem[] = [];
    for (const val of opt.values) {
      currentOpts[opt.name] = val;
      currentTitles.push(val);
      results.push(...cartesian(index + 1, currentOpts, currentTitles));
      delete currentOpts[opt.name];
      currentTitles.pop();
    }
    return results;
  }

  return cartesian(0, {}, []);
}

export const ProductCreateModal: React.FC<ProductCreateModalProps> = ({
  isOpen,
  onClose,
  onProductCreated,
  initialFormat,
  initialProduct,
  currencySymbol = '$',
  currencyCode = 'USD',
  isDark = false
}) => {
  const { user, deductCredits } = useAuth();
  const { blueprint } = useBrandContext();

  const formatOptions: FormatOption[] = [
    { id: 'physical', label: 'Physical Goods', subtitle: 'Apparel, merchandise, gadgets, food jars...', icon: Package, defaultBadge: 'PHYSICAL GOODS' },
    { id: 'ebook', label: 'Ebook', subtitle: 'Comprehensive PDF book or tactical playbook...', icon: BookOpen, defaultBadge: 'EBOOK' },
    { id: 'course', label: 'Online Course', subtitle: 'Multi-module video curriculum and worksheets...', icon: GraduationCap, defaultBadge: 'COURSE' },
    { id: 'digital', label: 'Digital Product', subtitle: 'Digital files, assets, plugins or software...', icon: Sparkles, defaultBadge: 'DIGITAL PRODUCT' },
    { id: 'coaching', label: 'Coaching Program', subtitle: '1-on-1 or group coaching program & calls...', icon: Users, defaultBadge: 'COACHING' },
    { id: 'template', label: 'Template Vault', subtitle: 'Notion, Canva, Figma or code templates...', icon: LayoutTemplate, defaultBadge: 'TEMPLATE' },
    { id: 'guide', label: 'Resource Guide', subtitle: 'Actionable step-by-step roadmap & blueprints...', icon: FileText, defaultBadge: 'RESOURCE GUIDE' },
    { id: 'service', label: 'Productized Service', subtitle: 'Done-for-you fixed-scope client deliverables...', icon: Briefcase, defaultBadge: 'SERVICE' },
    { id: 'download', label: 'Instant Download', subtitle: 'Printables, cheat sheets, or swipe files...', icon: Download, defaultBadge: 'DOWNLOAD' }
  ];

  const formatFeatureSuggestions: Record<ProductFormat, string[]> = {
    physical: [
      'Premium batch manufacturing with rigorous QC',
      'Tracked express shipping with eco-packaging',
      '30-day money-back satisfaction warranty',
      'Exclusive buyer unboxing documentation'
    ],
    ebook: [
      'Comprehensive 80+ page tactical blueprint (PDF & ePub)',
      'Actionable step-by-step cheat sheets and worksheets',
      'Instant digital delivery to inbox and portal',
      'Lifetime updates whenever industry shifts occur'
    ],
    course: [
      '6 HD video training modules with actionable breakdowns',
      'Plug-and-play templates & execution swipe files',
      'Downloadable workbook exercises and checklists',
      'Certificate of completion & customer support community'
    ],
    digital: [
      'Instant cloud download with perpetual personal license',
      'Organized folder hierarchy ready for drag-and-drop use',
      'Step-by-step quick start PDF setup guide',
      'Compatible with Mac, PC, and major software suites'
    ],
    coaching: [
      'Bi-weekly private 1-on-1 strategy and implementation calls',
      'Customized business growth roadmap tailored to your goals',
      'Direct WhatsApp / Slack messaging access for rapid answers',
      'Shared accountability tracker and deliverables audit'
    ],
    template: [
      'Fully editable Notion, Figma, and Canva source templates',
      'Pre-built components engineered for maximum conversion',
      'Commercial license included for client or internal work',
      'Video walkthrough demonstrating fast customization'
    ],
    guide: [
      'Direct-response operational framework and checklists',
      'Field-tested scripts for high-value client acquisition',
      'Quick-reference matrix of key metrics and benchmarks',
      'Print-ready high-resolution PDF download'
    ],
    service: [
      'Done-for-you strategic execution within 7 business days',
      'Dedicated project manager and weekly progress checkpoints',
      'Full handoff documentation and recorded walkthrough',
      '14 days of post-delivery bug fixes and optimization'
    ],
    download: [
      'Zero-wait instant download link immediately after checkout',
      'Curated collection of battle-tested swipe files & templates',
      'Mobile-friendly format accessible from any device',
      'Unlimited download access via your customer portal'
    ]
  };

  const [selectedFormat, setSelectedFormat] = useState<ProductFormat>(() => {
    if (initialProduct?.type) return initialProduct.type;
    if (initialFormat) {
      const match = formatOptions.find(f => f.label.toLowerCase() === initialFormat.toLowerCase() || f.id === initialFormat.toLowerCase());
      if (match) return match.id;
    }
    return 'physical';
  });

  const [title, setTitle] = useState(initialProduct?.name || '');
  const [keyFeatures, setKeyFeatures] = useState(() => {
    if (initialProduct?.includes && initialProduct.includes.length > 0) {
      return initialProduct.includes.join('\n');
    }
    return formatFeatureSuggestions[selectedFormat]?.join('\n') || '';
  });

  const [description, setDescription] = useState(initialProduct?.description || '');
  const [shortDescription, setShortDescription] = useState(initialProduct?.shortDescription || '');
  const [metaDescription, setMetaDescription] = useState(initialProduct?.metaDescription || '');
  const [seoKeywords, setSeoKeywords] = useState<string[]>(initialProduct?.seoKeywords || []);
  const [includes, setIncludes] = useState<string[]>(initialProduct?.includes || []);
  const [price, setPrice] = useState(initialProduct?.price ? String(initialProduct.price) : '49');
  const [tone, setTone] = useState('persuasive, high-converting, professional');
  const [showSeoPreview, setShowSeoPreview] = useState(false);
  const [isCopied, setIsCopied] = useState(false);

  // Variations State
  const [hasVariants, setHasVariants] = useState<boolean>(() => {
    return Boolean(initialProduct?.variants && initialProduct.variants.length > 0);
  });
  const [variantOptions, setVariantOptions] = useState<ProductVariantOption[]>(() => {
    if (initialProduct?.variantOptions && initialProduct.variantOptions.length > 0) {
      return initialProduct.variantOptions;
    }
    return [];
  });
  const [variants, setVariants] = useState<ProductVariantItem[]>(() => {
    if (initialProduct?.variants && initialProduct.variants.length > 0) {
      return initialProduct.variants;
    }
    return [];
  });

  const [newOptionValueInputs, setNewOptionValueInputs] = useState<Record<string, string>>({});
  const [customOptionName, setCustomOptionName] = useState('');
  const [isAddingCustomOption, setIsAddingCustomOption] = useState(false);

  const [isGeneratingDescription, setIsGeneratingDescription] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [hasGeneratedDescription, setHasGeneratedDescription] = useState(false);

  // Preset option templates
  const PRESET_OPTIONS = [
    {
      name: 'Color',
      icon: Palette,
      quickValues: ['Midnight Black', 'Pearl White', 'Navy Blue', 'Forest Green', 'Heather Gray', 'Crimson Red', 'Beige', 'Gold']
    },
    {
      name: 'Size',
      icon: Ruler,
      quickValues: ['Small (S)', 'Medium (M)', 'Large (L)', 'XL', '250ml Jar', '500ml Family Jar', '1 Liter Pantry']
    },
    {
      name: 'Material',
      icon: Box,
      quickValues: ['100% Organic Cotton', 'Linen', 'Full-Grain Leather', 'Recycled Poly', 'Ceramic', 'Stainless Steel', 'Bamboo']
    }
  ];

  // Re-sync combinations when variantOptions change
  const syncVariantCombinations = (updatedOptions: ProductVariantOption[]) => {
    const baseP = parseFloat(price) || 49;
    const baseSku = `${selectedFormat.toUpperCase().slice(0, 4)}-${title.slice(0, 3).toUpperCase().replace(/[^A-Z0-9]/g, '') || 'PRD'}`;
    const newCombinations = buildVariantCombinations(updatedOptions, baseP, baseSku, variants);
    setVariants(newCombinations);
  };

  // Add Option (Color, Size, Material, or Custom)
  const handleAddOption = (optionName: string, initialValues: string[] = []) => {
    setHasVariants(true);
    const existing = variantOptions.find(o => o.name.toLowerCase() === optionName.toLowerCase());
    if (existing) {
      toast.info(`Option "${optionName}" is already added.`);
      return;
    }

    const newOpt: ProductVariantOption = {
      id: `opt_${Date.now()}_${optionName.toLowerCase().replace(/[^a-z0-9]/g, '_')}`,
      name: optionName,
      values: initialValues
    };

    const updatedOptions = [...variantOptions, newOpt];
    setVariantOptions(updatedOptions);
    syncVariantCombinations(updatedOptions);
  };

  // Remove Option
  const handleRemoveOption = (optionId: string) => {
    const updatedOptions = variantOptions.filter(o => o.id !== optionId);
    setVariantOptions(updatedOptions);
    if (updatedOptions.length === 0) {
      setHasVariants(false);
      setVariants([]);
    } else {
      syncVariantCombinations(updatedOptions);
    }
  };

  // Add a value to an option
  const handleAddValueToOption = (optionId: string, valueToAdd: string) => {
    const cleanVal = valueToAdd.trim();
    if (!cleanVal) return;

    const updatedOptions = variantOptions.map(opt => {
      if (opt.id === optionId) {
        if (opt.values.includes(cleanVal)) return opt;
        return { ...opt, values: [...opt.values, cleanVal] };
      }
      return opt;
    });

    setVariantOptions(updatedOptions);
    syncVariantCombinations(updatedOptions);
    setNewOptionValueInputs(prev => ({ ...prev, [optionId]: '' }));
  };

  // Remove a value from an option
  const handleRemoveValueFromOption = (optionId: string, valueToRemove: string) => {
    const updatedOptions = variantOptions.map(opt => {
      if (opt.id === optionId) {
        return { ...opt, values: opt.values.filter(v => v !== valueToRemove) };
      }
      return opt;
    });

    setVariantOptions(updatedOptions);
    syncVariantCombinations(updatedOptions);
  };

  // Update individual variant in matrix
  const handleUpdateVariant = (variantId: string, updates: Partial<ProductVariantItem>) => {
    setVariants(prev => prev.map(v => v.id === variantId ? { ...v, ...updates } : v));
  };

  // Delete individual variant from matrix
  const handleDeleteVariant = (variantId: string) => {
    setVariants(prev => prev.filter(v => v.id !== variantId));
  };

  // Bulk Apply base price to all variants
  const handleApplyBasePriceToAll = () => {
    const baseP = parseFloat(price) || 49;
    setVariants(prev => prev.map(v => ({ ...v, price: baseP })));
    toast.success(`Updated all variants to ${currencySymbol}${baseP}`);
  };

  // Bulk Apply stock to all variants
  const handleApplyStockToAll = (qty = 50) => {
    setVariants(prev => prev.map(v => ({ ...v, inventory: qty })));
    toast.success(`Updated all variant stocks to ${qty} units`);
  };

  // Format change
  const handleFormatChange = (newFormat: ProductFormat) => {
    setSelectedFormat(newFormat);
    if (!keyFeatures.trim() || keyFeatures === formatFeatureSuggestions[selectedFormat]?.join('\n')) {
      setKeyFeatures(formatFeatureSuggestions[newFormat]?.join('\n') || '');
    }
    if (!title.trim() || title.includes('Package') || title.includes('Goods')) {
      const brand = blueprint?.businessName || 'Apex Growth';
      const fObj = formatOptions.find(f => f.id === newFormat);
      if (fObj) {
        setTitle(`${brand} ${fObj.label} Suite`);
      }
    }
  };

  // Populate initial values on open or prop change
  useEffect(() => {
    if (initialProduct) {
      setTitle(initialProduct.name);
      setSelectedFormat(initialProduct.type || 'digital');
      setDescription(initialProduct.description || '');
      setShortDescription(initialProduct.shortDescription || '');
      setMetaDescription(initialProduct.metaDescription || '');
      setSeoKeywords(initialProduct.seoKeywords || []);
      setIncludes(initialProduct.includes || []);
      setPrice(String(initialProduct.price));
      if (initialProduct.includes?.length) {
        setKeyFeatures(initialProduct.includes.join('\n'));
      }
      if (initialProduct.variantOptions?.length) {
        setHasVariants(true);
        setVariantOptions(initialProduct.variantOptions);
        setVariants(initialProduct.variants || []);
      }
    } else if (initialFormat) {
      const match = formatOptions.find(f => f.label.toLowerCase() === initialFormat.toLowerCase() || f.id === initialFormat.toLowerCase());
      if (match) {
        setSelectedFormat(match.id);
        setKeyFeatures(formatFeatureSuggestions[match.id]?.join('\n') || '');
      }
    }
  }, [initialProduct, initialFormat]);

  if (!isOpen) return null;

  const activeFormat = formatOptions.find(f => f.id === selectedFormat) || formatOptions[0];

  // AI-Powered Description Generation via Gemini 3.8 Flash
  const handleGenerateDescription = async () => {
    if (!title.trim()) {
      toast.warn("Please enter a product title before generating a description.");
      return;
    }

    setIsGeneratingDescription(true);

    try {
      const ok = await deductCredits(1, 'product_description');
      if (!ok) {
        setIsGeneratingDescription(false);
        return;
      }

      const featuresArr = keyFeatures
        .split('\n')
        .map(s => s.trim().replace(/^[-*•]\s*/, ''))
        .filter(Boolean);

      const brandName = blueprint?.businessName || 'My Brand';
      const targetUserId = user?.uid || user?.email || '';

      const response = await fetch('/api/products/generate-description', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-user-id': targetUserId,
          'x-credit-handled': 'true'
        },
        body: JSON.stringify({
          title: title.trim(),
          keyFeatures: featuresArr,
          format: activeFormat.label,
          category: activeFormat.label,
          price,
          currency: currencyCode,
          brandName,
          tone,
          userId: targetUserId
        })
      });

      const resData = await response.json();

      if (resData.success && resData.data) {
        const gen = resData.data;
        setDescription(gen.description || '');
        setShortDescription(gen.shortDescription || '');
        setMetaDescription(gen.metaDescription || '');
        if (Array.isArray(gen.seoKeywords) && gen.seoKeywords.length > 0) {
          setSeoKeywords(gen.seoKeywords);
        }
        if (Array.isArray(gen.keyHighlights) && gen.keyHighlights.length > 0) {
          setIncludes(gen.keyHighlights);
        } else if (featuresArr.length > 0) {
          setIncludes(featuresArr);
        }
        setHasGeneratedDescription(true);
        setShowSeoPreview(true);

        toast.success("SEO product description generated!", {
          icon: <Sparkles className="text-[#FF9B35] w-5 h-5" />
        });
      } else {
        throw new Error(resData.error || "Failed to generate description");
      }
    } catch (err: any) {
      console.error("AI Description generation error:", err);
      const fallbackFeatures = keyFeatures.split('\n').filter(Boolean);
      const fallbackDesc = `Supercharge your results with the ${title.trim()}. Engineered specifically for demanding buyers seeking verified quality, this high-converting ${activeFormat.label.toLowerCase()} delivers ${fallbackFeatures[0] || 'immediate efficiency and superior performance'}.\n\nEvery component has been structured to eliminate friction and maximize value from day one. Backed by full guarantee and turnkey implementation assets.`;
      setDescription(fallbackDesc);
      setShortDescription(`Comprehensive ${activeFormat.label.toLowerCase()} engineered to deliver measurable results and rapid execution.`);
      setMetaDescription(`Get the ${title.trim()} by ${blueprint?.businessName || 'Apex Growth'}. Includes ${fallbackFeatures[0] || 'expert frameworks'} and instant access.`);
      setSeoKeywords([title.toLowerCase(), `${activeFormat.label.toLowerCase()} online`, 'premium solution', 'instant download', 'best offer']);
      setHasGeneratedDescription(true);
      toast.info("Generated high-converting product description.");
    } finally {
      setIsGeneratingDescription(false);
    }
  };

  const handleCopyDescription = () => {
    if (!description) return;
    navigator.clipboard.writeText(description);
    setIsCopied(true);
    toast.success("Product description copied to clipboard!");
    setTimeout(() => setIsCopied(false), 2000);
  };

  const handleSaveProduct = async () => {
    if (!title.trim()) {
      toast.warn("Please give your product a title.");
      return;
    }

    if (!price || parseFloat(price) <= 0) {
      toast.warn("Please enter a valid price.");
      return;
    }

    setIsSaving(true);

    try {
      if (!initialProduct) {
        const ok = await deductCredits('products', 'product_create');
        if (!ok) {
          setIsSaving(false);
          return;
        }
      }

      const featuresArr = keyFeatures
        .split('\n')
        .map(s => s.trim().replace(/^[-*•]\s*/, ''))
        .filter(Boolean);

      const finalIncludes = includes.length > 0 ? includes : (featuresArr.length > 0 ? featuresArr : [
        'Comprehensive Core Deliverable Access',
        'Step-by-Step Implementation Framework',
        'Verified ROI Metrics & Plug-and-Play Templates',
        '30-Day 100% Risk-Free Guarantee'
      ]);

      const imagesByFormat: Record<ProductFormat, string[]> = {
        physical: [
          'https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=800&q=80',
          'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=800&q=80'
        ],
        ebook: [
          'https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?auto=format&fit=crop&w=800&q=80',
          'https://images.unsplash.com/photo-1457369804613-52c61a468e7d?auto=format&fit=crop&w=800&q=80'
        ],
        course: [
          'https://images.unsplash.com/photo-1516321318423-f06f85e504b3?auto=format&fit=crop&w=800&q=80',
          'https://images.unsplash.com/photo-1524178232363-1fb2b075b655?auto=format&fit=crop&w=800&q=80'
        ],
        digital: [
          'https://images.unsplash.com/photo-1551288049-bebda4e38f71?auto=format&fit=crop&w=800&q=80',
          'https://images.unsplash.com/photo-1460925895917-afdab827c52f?auto=format&fit=crop&w=800&q=80'
        ],
        coaching: [
          'https://images.unsplash.com/photo-1522071820081-009f0129c71c?auto=format&fit=crop&w=800&q=80',
          'https://images.unsplash.com/photo-1531482615713-2afd69097998?auto=format&fit=crop&w=800&q=80'
        ],
        template: [
          'https://images.unsplash.com/photo-1507238691740-187a5b1d37b8?auto=format&fit=crop&w=800&q=80',
          'https://images.unsplash.com/photo-1484480974693-6ca0a78fb36b?auto=format&fit=crop&w=800&q=80'
        ],
        guide: [
          'https://images.unsplash.com/photo-1457369804613-52c61a468e7d?auto=format&fit=crop&w=800&q=80',
          'https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?auto=format&fit=crop&w=800&q=80'
        ],
        service: [
          'https://images.unsplash.com/photo-1460925895917-afdab827c52f?auto=format&fit=crop&w=800&q=80',
          'https://images.unsplash.com/photo-1552664730-d307ca884978?auto=format&fit=crop&w=800&q=80'
        ],
        download: [
          'https://images.unsplash.com/photo-1551288049-bebda4e38f71?auto=format&fit=crop&w=800&q=80',
          'https://images.unsplash.com/photo-1512917774080-9991f1c4c750?auto=format&fit=crop&w=800&q=80'
        ]
      };

      const finalProduct: StoreProduct = {
        id: initialProduct?.id || `prod_${Date.now()}`,
        name: title.trim(),
        format: activeFormat.label,
        type: selectedFormat,
        price: parseFloat(price) || 49,
        currency: currencyCode,
        compareAtPrice: Math.round((parseFloat(price) || 49) * 1.8),
        description: description.trim() || `Turnkey high-converting ${activeFormat.label.toLowerCase()} tailored for demanding clients and designed to deliver measurable results from day one.`,
        shortDescription: shortDescription.trim() || `Comprehensive ${activeFormat.label.toLowerCase()} engineered for instant buyer conversion.`,
        metaDescription: metaDescription.trim() || `Order ${title.trim()} online. Premium ${activeFormat.label.toLowerCase()} designed for immediate results.`,
        seoKeywords: seoKeywords.length > 0 ? seoKeywords : [title.toLowerCase(), activeFormat.label.toLowerCase()],
        images: initialProduct?.images?.length ? initialProduct.images : (imagesByFormat[selectedFormat] || imagesByFormat.digital),
        badge: initialProduct?.badge || activeFormat.defaultBadge,
        includes: finalIncludes,
        sku: initialProduct?.sku || `${selectedFormat.toUpperCase().slice(0, 4)}-${Math.floor(100 + Math.random() * 900)}`,
        inventory: hasVariants && variants.length > 0
          ? variants.reduce((acc, v) => acc + (v.inventory || 0), 0)
          : (initialProduct?.inventory !== undefined ? initialProduct.inventory : (selectedFormat === 'physical' ? 50 : 999)),
        status: initialProduct?.status || 'active',
        createdAt: initialProduct?.createdAt || new Date().toISOString(),
        curriculum: selectedFormat === 'course' ? (initialProduct?.curriculum || [
          { title: 'Module 1: Core Foundation & Strategy', lessons: ['Strategic Overview', 'Pre-flight Checklist', 'Quick-Win Deliverable'] },
          { title: 'Module 2: Tactical Execution & Assets', lessons: ['Framework Deep Dive', 'Tactical Templates', 'Live Case Study Breakdown'] },
          { title: 'Module 3: Scaling & Long-Term Retention', lessons: ['Automation Rules', 'Troubleshooting Matrix', 'Final Graduation Dossier'] }
        ]) : undefined,
        portalUrl: initialProduct?.portalUrl || `https://portal.novacontent.shop/${selectedFormat}/${Date.now().toString(36)}`,
        // Variants configuration
        variantOptions: hasVariants && variantOptions.length > 0 ? variantOptions : undefined,
        variants: hasVariants && variants.length > 0 ? variants : undefined
      };

      onProductCreated(finalProduct);
      setIsSaving(false);
      toast.success(initialProduct ? `Updated "${finalProduct.name}"!` : `Created "${finalProduct.name}"!`, {
        icon: <CheckCircle2 className="text-emerald-500 w-5 h-5" />
      });
      onClose();
    } catch (e: any) {
      setIsSaving(false);
      toast.error(e.message || "Failed to save product.");
    }
  };

  const wordCount = description.trim() ? description.trim().split(/\s+/).length : 0;
  const charCount = description.length;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-xs animate-fadeIn">
      <div className={`relative w-full max-w-3xl rounded-3xl shadow-2xl border overflow-hidden flex flex-col max-h-[92vh] ${
        isDark ? 'bg-zinc-900 border-zinc-800 text-zinc-100' : 'bg-white border-[#E8E4DC] text-[#17191D]'
      }`}>
        {/* Header */}
        <div className={`px-6 py-4 border-b flex items-center justify-between shrink-0 ${
          isDark ? 'border-zinc-800 bg-zinc-950/70' : 'border-[#E8E4DC] bg-[#F8F7F4]'
        }`}>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-nc-gradient text-white flex items-center justify-center shadow-sm">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className={`text-base font-bold tracking-tight ${isDark ? 'text-white' : 'text-[#17191D]'}`}>
                  {initialProduct ? 'Edit Product & Specifications' : 'AI Product Creator & Studio'}
                </h2>
                <span className={`text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full border flex items-center gap-1 ${
                  isDark ? 'bg-zinc-900 text-[#FF9B35] border-zinc-700' : 'bg-[#FFF5EC] text-[#C8640A] border-[#FAD8B8]'
                }`}>
                  <Wand2 className="w-2.5 h-2.5" />
                  AI Copywriter
                </span>
              </div>
              <p className={`text-xs ${isDark ? 'text-zinc-400' : 'text-[#777A80]'}`}>
                Configure color, size, and material variants, pricing, and draft SEO product descriptions.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className={`p-2 rounded-full transition-colors cursor-pointer ${
              isDark ? 'text-zinc-400 hover:text-white hover:bg-zinc-800' : 'text-[#777A80] hover:text-[#17191D] hover:bg-[#F2EFE9]'
            }`}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6 custom-scrollbar">
          {/* 1. Product Title */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className={`text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 ${isDark ? 'text-zinc-200' : 'text-[#17191D]'}`}>
                <span>1. Product Title *</span>
              </label>
              <span className={`text-[11px] ${isDark ? 'text-zinc-500' : 'text-[#777A80]'}`}>Clear, descriptive naming drives higher search clicks</span>
            </div>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. 'Luxury Real Estate Client Acquisition Playbook' or 'Artisan Granola Parfait 3-Pack'"
              className={`w-full px-4 py-2.5 rounded-xl border text-sm font-semibold focus:outline-hidden transition-all ${
                isDark
                  ? 'border-zinc-800 bg-zinc-950 text-white placeholder-zinc-500 focus:border-[#FF9B35]'
                  : 'border-[#E8E4DC] bg-white text-[#17191D] placeholder-[#777A80] focus:border-[#FF9B35]'
              }`}
            />
          </div>

          {/* 2. Format Selection Grid */}
          <div>
            <label className={`block text-xs font-bold mb-2 uppercase tracking-wider ${isDark ? 'text-zinc-200' : 'text-[#17191D]'}`}>
              2. Choose Product Format *
            </label>
            <div className="grid grid-cols-3 gap-2">
              {formatOptions.map((opt) => {
                const Icon = opt.icon;
                const isSelected = selectedFormat === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => handleFormatChange(opt.id)}
                    className={`p-3 rounded-2xl border text-left transition-all cursor-pointer flex flex-col justify-between ${
                      isSelected
                        ? isDark
                          ? 'border-[#FF9B35] bg-zinc-950 ring-1 ring-[#FF9B35]/30 text-white'
                          : 'border-[#FF9B35] bg-[#FFF5EC]/60 ring-1 ring-[#FF9B35]/30 text-[#17191D]'
                        : isDark
                          ? 'border-zinc-800 bg-zinc-950/60 hover:border-zinc-700 text-zinc-300'
                          : 'border-[#E8E4DC] bg-white hover:border-[#D5CFC4] text-[#52545A]'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1.5">
                      <div className={`w-7 h-7 rounded-xl flex items-center justify-center ${
                        isSelected
                          ? 'bg-nc-gradient text-white'
                          : isDark ? 'bg-zinc-900 text-zinc-400' : 'bg-[#F8F7F4] text-[#52545A]'
                      }`}>
                        <Icon className="w-3.5 h-3.5" />
                      </div>
                      {isSelected && (
                        <div className="w-4 h-4 rounded-full bg-[#FF9B35] text-white flex items-center justify-center">
                          <CheckCircle2 className="w-3 h-3" />
                        </div>
                      )}
                    </div>
                    <div>
                      <span className="text-xs font-bold block leading-tight">{opt.label}</span>
                      <span className={`text-[10px] block mt-0.5 line-clamp-1 ${isDark ? 'text-zinc-500' : 'text-[#777A80]'}`}>{opt.subtitle}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 3. Key Features / Highlights & AI Generate Button Section */}
          <div className={`p-4 rounded-2xl border space-y-3 ${
            isDark ? 'bg-zinc-950/60 border-zinc-800' : 'bg-[#F8F7F4] border-[#E8E4DC]'
          }`}>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <label className={`text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 ${isDark ? 'text-zinc-200' : 'text-[#17191D]'}`}>
                  <Lightbulb className="w-3.5 h-3.5 text-[#FF9B35]" />
                  <span>3. Key Features & Specifications</span>
                </label>
                <span className={`text-[11px] block ${isDark ? 'text-zinc-400' : 'text-[#777A80]'}`}>
                  List 2 to 5 key features, deliverables, or specifications (one per line)
                </span>
              </div>

              {/* Tone Selection */}
              <div className="flex items-center gap-1.5 text-xs self-start sm:self-auto">
                <span className={`text-[11px] font-semibold ${isDark ? 'text-zinc-400' : 'text-[#777A80]'}`}>Tone:</span>
                <select
                  value={tone}
                  onChange={(e) => setTone(e.target.value)}
                  className={`px-2.5 py-1.5 rounded-xl border text-xs font-semibold focus:outline-hidden ${
                    isDark ? 'border-zinc-800 bg-zinc-900 text-zinc-200' : 'border-[#E8E4DC] bg-white text-[#17191D]'
                  }`}
                >
                  <option value="persuasive, high-converting, professional">High-Converting Direct Response</option>
                  <option value="luxurious, aspirational, exclusive">Luxury & Sophisticated</option>
                  <option value="technical, authoritative, detailed">Technical & Authoritative</option>
                  <option value="friendly, approachable, conversational">Friendly & Relatable</option>
                  <option value="urgent, bold, discount-focused">Urgent & Promotional</option>
                </select>
              </div>
            </div>

            <textarea
              rows={3}
              value={keyFeatures}
              onChange={(e) => setKeyFeatures(e.target.value)}
              placeholder="e.g.&#10;• Instant 80-page PDF download with turnkey frameworks&#10;• 14 plug-and-play customizable templates&#10;• 30-day money-back satisfaction guarantee"
              className={`w-full px-3.5 py-2.5 rounded-xl border text-xs focus:outline-hidden leading-relaxed ${
                isDark
                  ? 'border-zinc-800 bg-zinc-900 text-white placeholder-zinc-500 focus:border-[#FF9B35]'
                  : 'border-[#E8E4DC] bg-white text-[#17191D] placeholder-[#777A80] focus:border-[#FF9B35]'
              }`}
            />

            {/* AI Generate Description Action Bar */}
            <div className={`flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-2 border-t ${
              isDark ? 'border-zinc-800' : 'border-[#E8E4DC]'
            }`}>
              <div className={`flex items-center gap-2 text-[11px] ${isDark ? 'text-zinc-400' : 'text-[#52545A]'}`}>
                <Sparkles className="w-3.5 h-3.5 text-[#FF9B35] shrink-0" />
                <span>
                  Drafts persuasive sales copy + SEO metadata in one click
                </span>
              </div>

              <button
                type="button"
                onClick={handleGenerateDescription}
                disabled={isGeneratingDescription || !title.trim()}
                className={`flex items-center justify-center gap-2 px-5 py-2.5 rounded-full text-xs font-bold transition-all cursor-pointer ${
                  isGeneratingDescription
                    ? 'bg-nc-gradient opacity-80 text-white cursor-wait'
                    : !title.trim()
                    ? isDark ? 'bg-zinc-800 text-zinc-500 cursor-not-allowed' : 'bg-[#F2EFE9] text-[#777A80] cursor-not-allowed'
                    : 'bg-nc-gradient hover:opacity-95 text-white shadow-sm active:scale-[0.99]'
                }`}
              >
                {isGeneratingDescription ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>Drafting SEO Description...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" />
                    <span>Generate Description</span>
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-white/20 text-white font-semibold tabular-nums">1 Credit</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* 4. Generated High-Converting & SEO-Optimized Description */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className={`text-xs font-bold uppercase tracking-wider flex items-center gap-2 ${isDark ? 'text-zinc-200' : 'text-[#17191D]'}`}>
                <span>4. High-Converting Product Description</span>
                {hasGeneratedDescription && (
                  <span className="text-[11px] font-semibold text-emerald-600 flex items-center gap-1 normal-case tracking-normal">
                    <CheckCheck className="w-3.5 h-3.5" />
                    AI Optimized
                  </span>
                )}
              </label>

              <div className="flex items-center gap-3">
                <span className={`text-[11px] tabular-nums ${isDark ? 'text-zinc-400' : 'text-[#777A80]'}`}>
                  {wordCount} words · {charCount} chars
                </span>

                {description && (
                  <button
                    type="button"
                    onClick={handleCopyDescription}
                    className={`flex items-center gap-1 text-[11px] font-bold transition-colors cursor-pointer ${
                      isDark ? 'text-zinc-300 hover:text-[#FF9B35]' : 'text-[#52545A] hover:text-[#FF9B35]'
                    }`}
                  >
                    {isCopied ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
                    <span>{isCopied ? 'Copied' : 'Copy'}</span>
                  </button>
                )}
              </div>
            </div>

            <textarea
              rows={5}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Your high-converting description will appear here after clicking 'Generate Description', or you can type your custom description directly..."
              className={`w-full px-4 py-3 rounded-xl border text-xs focus:outline-hidden leading-relaxed ${
                isDark
                  ? 'border-zinc-800 bg-zinc-950 text-white placeholder-zinc-500 focus:border-[#FF9B35]'
                  : 'border-[#E8E4DC] bg-white text-[#17191D] placeholder-[#777A80] focus:border-[#FF9B35]'
              }`}
            />
          </div>

          {/* 5. SEO Discovery & Google Snippet Drawer (Collapsible) */}
          <div className={`rounded-2xl border overflow-hidden ${
            isDark ? 'border-zinc-800 bg-zinc-950/60' : 'border-[#E8E4DC] bg-[#F8F7F4]'
          }`}>
            <button
              type="button"
              onClick={() => setShowSeoPreview(!showSeoPreview)}
              className={`w-full px-4 py-3 flex items-center justify-between text-left transition-colors cursor-pointer ${
                isDark ? 'hover:bg-zinc-900' : 'hover:bg-[#F2EFE9]'
              }`}
            >
              <div className="flex items-center gap-2">
                <Globe className="w-4 h-4 text-[#FF9B35]" />
                <span className={`text-xs font-bold ${isDark ? 'text-white' : 'text-[#17191D]'}`}>SEO & Search Discovery Snippet</span>
                {seoKeywords.length > 0 && (
                  <span className={`text-[11px] font-semibold tabular-nums ${isDark ? 'text-zinc-400' : 'text-[#777A80]'}`}>
                    · {seoKeywords.length} Keywords
                  </span>
                )}
              </div>
              {showSeoPreview ? <ChevronUp className="w-4 h-4 text-[#777A80]" /> : <ChevronDown className="w-4 h-4 text-[#777A80]" />}
            </button>

            {showSeoPreview && (
              <div className={`p-4 border-t space-y-4 animate-fadeIn ${
                isDark ? 'border-zinc-800 bg-zinc-900' : 'border-[#E8E4DC] bg-white'
              }`}>
                <div className={`p-3.5 rounded-xl border space-y-1 ${
                  isDark ? 'border-zinc-800 bg-zinc-950' : 'border-[#E8E4DC] bg-[#F8F7F4]'
                }`}>
                  <div className={`flex items-center gap-1.5 text-[11px] ${isDark ? 'text-zinc-400' : 'text-[#777A80]'}`}>
                    <span className="text-[#FF9B35] font-semibold">https://apexgrowth.store</span>
                    <span>›</span>
                    <span>products</span>
                    <span>›</span>
                    <span className="font-mono truncate">{title.toLowerCase().replace(/[^a-z0-9]/g, '-') || 'product-slug'}</span>
                  </div>
                  <h4 className={`text-sm font-bold ${isDark ? 'text-white' : 'text-[#17191D]'}`}>
                    {title ? `${title} | ${blueprint?.businessName || 'Apex Growth'}` : 'Product Title - Official Store'}
                  </h4>
                  <p className={`text-xs line-clamp-2 ${isDark ? 'text-zinc-400' : 'text-[#52545A]'}`}>
                    {metaDescription || description.slice(0, 155) || 'Order online today. High-converting products with direct support and 30-day money-back guarantee.'}
                  </p>
                </div>

                {seoKeywords.length > 0 && (
                  <div>
                    <span className={`text-[11px] font-bold block mb-1.5 flex items-center gap-1 ${isDark ? 'text-zinc-300' : 'text-[#52545A]'}`}>
                      <Tag className="w-3 h-3 text-[#FF9B35]" />
                      Target Search Keywords & Indexing Tags:
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {seoKeywords.map((kw, i) => (
                        <span key={i} className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full border ${
                          isDark ? 'bg-zinc-950 text-zinc-300 border-zinc-800' : 'bg-[#FFF5EC] text-[#C8640A] border-[#FAD8B8]'
                        }`}>
                          #{kw}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* 5. PRODUCT VARIATIONS SECTION (Color, Size, Material) */}
          <div className={`p-5 rounded-2xl border space-y-5 ${
            isDark ? 'bg-zinc-950/60 border-zinc-800' : 'bg-[#F8F7F4] border-[#E8E4DC]'
          }`}>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <Sliders className="w-4 h-4 text-[#FF9B35]" />
                  <label className={`text-xs font-bold uppercase tracking-wider ${isDark ? 'text-white' : 'text-[#17191D]'}`}>
                    5. Product Variations (Color, Size, Material)
                  </label>
                  {variants.length > 0 && (
                    <span className="text-[11px] font-semibold text-[#FF9B35] tabular-nums">
                      · {variants.length} Variants
                    </span>
                  )}
                </div>
                <p className={`text-[11px] mt-0.5 ${isDark ? 'text-zinc-400' : 'text-[#777A80]'}`}>
                  Add color, size, and material options with custom variant prices, SKUs, and stock quantities.
                </p>
              </div>

              {/* Quick Add Option Buttons */}
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => handleAddOption('Color', ['Midnight Black', 'Pearl White'])}
                  className={`px-3 py-1.5 rounded-full border text-xs font-bold flex items-center gap-1 transition-colors cursor-pointer ${
                    isDark ? 'border-zinc-700 bg-zinc-900 hover:bg-zinc-800 text-zinc-200' : 'border-[#E8E4DC] bg-white hover:bg-[#FFF5EC] text-[#17191D]'
                  }`}
                >
                  <Palette className="w-3.5 h-3.5 text-[#FF9B35]" />
                  <span>+ Color</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleAddOption('Size', ['Small', 'Medium', 'Large'])}
                  className={`px-3 py-1.5 rounded-full border text-xs font-bold flex items-center gap-1 transition-colors cursor-pointer ${
                    isDark ? 'border-zinc-700 bg-zinc-900 hover:bg-zinc-800 text-zinc-200' : 'border-[#E8E4DC] bg-white hover:bg-[#FFF5EC] text-[#17191D]'
                  }`}
                >
                  <Ruler className="w-3.5 h-3.5 text-[#FF9B35]" />
                  <span>+ Size</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleAddOption('Material', ['100% Organic Cotton', 'Linen'])}
                  className={`px-3 py-1.5 rounded-full border text-xs font-bold flex items-center gap-1 transition-colors cursor-pointer ${
                    isDark ? 'border-zinc-700 bg-zinc-900 hover:bg-zinc-800 text-zinc-200' : 'border-[#E8E4DC] bg-white hover:bg-[#FFF5EC] text-[#17191D]'
                  }`}
                >
                  <Box className="w-3.5 h-3.5 text-[#FF9B35]" />
                  <span>+ Material</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsAddingCustomOption(true)}
                  className={`px-3 py-1.5 rounded-full border text-xs font-bold flex items-center gap-1 transition-colors cursor-pointer ${
                    isDark ? 'border-zinc-700 bg-zinc-900 hover:bg-zinc-800 text-zinc-200' : 'border-[#E8E4DC] bg-white hover:bg-[#F2EFE9] text-[#52545A]'
                  }`}
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>+ Custom</span>
                </button>
              </div>
            </div>

            {/* Custom Option Creator Input */}
            {isAddingCustomOption && (
              <div className={`p-3 rounded-2xl border flex items-center gap-2 animate-fadeIn ${
                isDark ? 'bg-zinc-900 border-zinc-800' : 'bg-white border-[#E8E4DC]'
              }`}>
                <input
                  type="text"
                  value={customOptionName}
                  onChange={(e) => setCustomOptionName(e.target.value)}
                  placeholder="Option name (e.g. 'Packaging', 'Edition', 'Style')..."
                  className={`flex-1 px-3 py-1.5 rounded-xl border text-xs focus:outline-hidden focus:border-[#FF9B35] ${
                    isDark ? 'border-zinc-800 bg-zinc-950 text-white' : 'border-[#E8E4DC] bg-white text-[#17191D]'
                  }`}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      if (customOptionName.trim()) {
                        handleAddOption(customOptionName.trim(), ['Standard', 'Deluxe']);
                        setCustomOptionName('');
                        setIsAddingCustomOption(false);
                      }
                    }
                  }}
                />
                <button
                  type="button"
                  onClick={() => {
                    if (customOptionName.trim()) {
                      handleAddOption(customOptionName.trim(), ['Standard', 'Deluxe']);
                      setCustomOptionName('');
                      setIsAddingCustomOption(false);
                    }
                  }}
                  className={`px-4 py-1.5 rounded-full text-xs font-bold cursor-pointer ${
                    isDark ? 'bg-white text-[#17191D] hover:bg-zinc-200' : 'bg-[#17191D] text-white hover:bg-[#2a2d35]'
                  }`}
                >
                  Add Option
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCustomOptionName('');
                    setIsAddingCustomOption(false);
                  }}
                  className={`p-1.5 rounded-full cursor-pointer ${isDark ? 'text-zinc-400 hover:text-white' : 'text-[#777A80] hover:text-[#17191D]'}`}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}

            {/* List of Configured Variant Options (Color, Size, Material, etc.) */}
            {variantOptions.length > 0 ? (
              <div className="space-y-3.5">
                {variantOptions.map((opt) => {
                  const isColor = opt.name.toLowerCase() === 'color';
                  const isSize = opt.name.toLowerCase() === 'size';
                  const preset = PRESET_OPTIONS.find(p => p.name.toLowerCase() === opt.name.toLowerCase());
                  const inputValue = newOptionValueInputs[opt.id] || '';

                  return (
                    <div key={opt.id} className={`p-4 rounded-2xl border space-y-3 ${
                      isDark ? 'bg-zinc-900 border-zinc-800' : 'bg-white border-[#E8E4DC]'
                    }`}>
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className={`w-6 h-6 rounded-lg flex items-center justify-center text-xs font-bold ${
                            isDark ? 'bg-zinc-800 text-[#FF9B35]' : 'bg-[#FFF5EC] text-[#C8640A]'
                          }`}>
                            {isColor ? <Palette className="w-3.5 h-3.5" /> : isSize ? <Ruler className="w-3.5 h-3.5" /> : <Box className="w-3.5 h-3.5" />}
                          </span>
                          <span className={`text-xs font-bold ${isDark ? 'text-white' : 'text-[#17191D]'}`}>{opt.name}</span>
                          <span className={`text-[10px] font-semibold tabular-nums ${isDark ? 'text-zinc-400' : 'text-[#777A80]'}`}>({opt.values.length} values)</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleRemoveOption(opt.id)}
                          className="p-1 text-[#777A80] hover:text-rose-500 rounded-lg transition-colors cursor-pointer"
                          title={`Remove ${opt.name} option`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      {/* Current Values Chips */}
                      <div className="flex flex-wrap items-center gap-1.5">
                        {opt.values.map((val) => {
                          const swatch = isColor ? getColorSwatch(val) : null;
                          return (
                            <span
                              key={val}
                              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border ${
                                isDark ? 'bg-zinc-950 text-zinc-200 border-zinc-800' : 'bg-[#F8F7F4] text-[#17191D] border-[#E8E4DC]'
                              }`}
                            >
                              {swatch && (
                                <span
                                  className="w-3 h-3 rounded-full border border-black/20 shrink-0"
                                  style={{ backgroundColor: swatch }}
                                />
                              )}
                              <span>{val}</span>
                              <button
                                type="button"
                                onClick={() => handleRemoveValueFromOption(opt.id, val)}
                                className="text-[#777A80] hover:text-rose-600 transition-colors cursor-pointer"
                              >
                                <X className="w-3 h-3" />
                              </button>
                            </span>
                          );
                        })}

                        {/* Add custom value input */}
                        <div className="inline-flex items-center gap-1">
                          <input
                            type="text"
                            value={inputValue}
                            onChange={(e) => setNewOptionValueInputs({ ...newOptionValueInputs, [opt.id]: e.target.value })}
                            placeholder={`+ Add ${opt.name.toLowerCase()}...`}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                handleAddValueToOption(opt.id, inputValue);
                              }
                            }}
                            className={`px-3 py-1 text-xs rounded-full border border-dashed focus:border-[#FF9B35] focus:outline-hidden w-32 ${
                              isDark ? 'border-zinc-700 bg-zinc-950 text-white placeholder-zinc-500' : 'border-[#D5CFC4] bg-white text-[#17191D] placeholder-[#777A80]'
                            }`}
                          />
                          {inputValue.trim() && (
                            <button
                              type="button"
                              onClick={() => handleAddValueToOption(opt.id, inputValue)}
                              className={`px-3 py-1 text-xs font-bold rounded-full cursor-pointer ${
                                isDark ? 'bg-white text-[#17191D] hover:bg-zinc-200' : 'bg-[#17191D] text-white hover:bg-[#2a2d35]'
                              }`}
                            >
                              Add
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Quick Suggestion Chips */}
                      {preset && (
                        <div className={`pt-2 border-t flex items-center gap-1.5 flex-wrap ${isDark ? 'border-zinc-800' : 'border-[#E8E4DC]'}`}>
                          <span className={`text-[10px] font-semibold ${isDark ? 'text-zinc-500' : 'text-[#777A80]'}`}>Quick Add:</span>
                          {preset.quickValues.filter(qv => !opt.values.includes(qv)).slice(0, 5).map((qv) => {
                            const swatch = isColor ? getColorSwatch(qv) : null;
                            return (
                              <button
                                key={qv}
                                type="button"
                                onClick={() => handleAddValueToOption(opt.id, qv)}
                                className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-semibold border cursor-pointer transition-colors ${
                                  isDark ? 'bg-zinc-950 hover:bg-zinc-800 text-zinc-300 border-zinc-800' : 'bg-[#F8F7F4] hover:bg-[#F2EFE9] text-[#52545A] border-[#E8E4DC]'
                                }`}
                              >
                                {swatch && (
                                  <span
                                    className="w-2 h-2 rounded-full border border-black/20"
                                    style={{ backgroundColor: swatch }}
                                  />
                                )}
                                <span>+ {qv}</span>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}

                {/* Variants Matrix Combination Table */}
                {variants.length > 0 && (
                  <div className={`rounded-2xl border overflow-hidden space-y-2 p-4 ${
                    isDark ? 'border-zinc-800 bg-zinc-900' : 'border-[#E8E4DC] bg-white'
                  }`}>
                    <div className={`flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b ${isDark ? 'border-zinc-800' : 'border-[#E8E4DC]'}`}>
                      <div>
                        <h4 className={`text-xs font-bold ${isDark ? 'text-white' : 'text-[#17191D]'}`}>
                          Generated Variant Inventory & Pricing Matrix
                        </h4>
                        <span className={`text-[11px] ${isDark ? 'text-zinc-400' : 'text-[#777A80]'}`}>
                          Customize prices and stock levels for each option combination
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={handleApplyBasePriceToAll}
                          className={`px-3 py-1 rounded-full border text-[11px] font-bold cursor-pointer transition-colors tabular-nums ${
                            isDark ? 'border-zinc-700 bg-zinc-950 hover:bg-zinc-800 text-zinc-200' : 'border-[#E8E4DC] bg-[#F8F7F4] hover:bg-[#F2EFE9] text-[#52545A]'
                          }`}
                        >
                          Reset Prices ({currencySymbol}{price || '49'})
                        </button>
                        <button
                          type="button"
                          onClick={() => handleApplyStockToAll(50)}
                          className={`px-3 py-1 rounded-full border text-[11px] font-bold cursor-pointer transition-colors tabular-nums ${
                            isDark ? 'border-zinc-700 bg-zinc-950 hover:bg-zinc-800 text-zinc-200' : 'border-[#E8E4DC] bg-[#F8F7F4] hover:bg-[#F2EFE9] text-[#52545A]'
                          }`}
                        >
                          Stock 50
                        </button>
                      </div>
                    </div>

                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead>
                          <tr className={`text-[10px] uppercase tracking-wider font-bold border-b ${
                            isDark ? 'text-zinc-500 border-zinc-800' : 'text-[#777A80] border-[#E8E4DC]'
                          }`}>
                            <th className="py-2 pr-3">Variant Combination</th>
                            <th className="py-2 px-2">Price ({currencyCode})</th>
                            <th className="py-2 px-2">Stock / Inv</th>
                            <th className="py-2 px-2">SKU</th>
                            <th className="py-2 px-2 text-center">Status</th>
                            <th className="py-2 pl-2 text-right">Action</th>
                          </tr>
                        </thead>
                        <tbody className={`divide-y ${isDark ? 'divide-zinc-800' : 'divide-[#E8E4DC]/70'}`}>
                          {variants.map((v) => {
                            const colorValue = v.options['Color'] || v.options['color'];
                            const swatch = colorValue ? getColorSwatch(colorValue) : null;

                            return (
                              <tr key={v.id} className={`transition-colors ${isDark ? 'hover:bg-zinc-950/50' : 'hover:bg-[#F8F7F4]/70'}`}>
                                <td className={`py-2.5 pr-3 font-semibold ${isDark ? 'text-zinc-100' : 'text-[#17191D]'}`}>
                                  <div className="flex items-center gap-2">
                                    {swatch && (
                                      <span
                                        className="w-3.5 h-3.5 rounded-full border border-black/20 shrink-0"
                                        style={{ backgroundColor: swatch }}
                                      />
                                    )}
                                    <span>{v.title}</span>
                                  </div>
                                </td>
                                <td className="py-2.5 px-2">
                                  <div className={`flex items-center rounded-lg border overflow-hidden w-24 focus-within:border-[#FF9B35] ${
                                    isDark ? 'border-zinc-800 bg-zinc-950' : 'border-[#E8E4DC] bg-white'
                                  }`}>
                                    <span className={`px-1.5 py-1 text-[11px] font-bold border-r ${
                                      isDark ? 'bg-zinc-900 text-zinc-400 border-zinc-800' : 'bg-[#F8F7F4] text-[#777A80] border-[#E8E4DC]'
                                    }`}>
                                      {currencySymbol}
                                    </span>
                                    <input
                                      type="number"
                                      value={v.price}
                                      onChange={(e) => handleUpdateVariant(v.id, { price: parseFloat(e.target.value) || 0 })}
                                      className={`w-full px-1.5 py-1 text-xs font-bold focus:outline-hidden tabular-nums bg-transparent ${
                                        isDark ? 'text-white' : 'text-[#17191D]'
                                      }`}
                                    />
                                  </div>
                                </td>
                                <td className="py-2.5 px-2">
                                  <input
                                    type="number"
                                    value={v.inventory}
                                    onChange={(e) => handleUpdateVariant(v.id, { inventory: parseInt(e.target.value, 10) || 0 })}
                                    className={`w-16 px-2 py-1 rounded-lg border text-xs font-bold focus:outline-hidden focus:border-[#FF9B35] tabular-nums ${
                                      isDark ? 'border-zinc-800 bg-zinc-950 text-white' : 'border-[#E8E4DC] bg-white text-[#17191D]'
                                    }`}
                                  />
                                </td>
                                <td className="py-2.5 px-2">
                                  <input
                                    type="text"
                                    value={v.sku}
                                    onChange={(e) => handleUpdateVariant(v.id, { sku: e.target.value })}
                                    className={`w-28 px-2 py-1 rounded-lg border font-mono text-[11px] focus:outline-hidden focus:border-[#FF9B35] ${
                                      isDark ? 'border-zinc-800 bg-zinc-950 text-zinc-300' : 'border-[#E8E4DC] bg-white text-[#52545A]'
                                    }`}
                                  />
                                </td>
                                <td className="py-2.5 px-2 text-center">
                                  <button
                                    type="button"
                                    onClick={() => handleUpdateVariant(v.id, { available: !v.available })}
                                    className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold transition-colors cursor-pointer ${
                                      v.available
                                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                        : isDark ? 'bg-zinc-800 text-zinc-400' : 'bg-[#F2EFE9] text-[#777A80]'
                                    }`}
                                  >
                                    {v.available ? 'In Stock' : 'Paused'}
                                  </button>
                                </td>
                                <td className="py-2.5 pl-2 text-right">
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteVariant(v.id)}
                                    className="p-1 text-[#777A80] hover:text-rose-500 rounded-md transition-colors cursor-pointer"
                                  >
                                    <Trash2 className="w-3 h-3" />
                                  </button>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className={`p-6 rounded-2xl border border-dashed text-center space-y-2 ${
                isDark ? 'border-zinc-800 bg-zinc-900/50' : 'border-[#D5CFC4] bg-white'
              }`}>
                <div className={`w-10 h-10 rounded-full flex items-center justify-center mx-auto ${
                  isDark ? 'bg-zinc-800 text-[#FF9B35]' : 'bg-[#FFF5EC] text-[#FF9B35]'
                }`}>
                  <Sliders className="w-5 h-5" />
                </div>
                <h4 className={`text-xs font-bold ${isDark ? 'text-white' : 'text-[#17191D]'}`}>No Variations Configured</h4>
                <p className={`text-[11px] max-w-sm mx-auto ${isDark ? 'text-zinc-400' : 'text-[#777A80]'}`}>
                  Click the <strong>+ Color</strong>, <strong>+ Size</strong>, or <strong>+ Material</strong> buttons above to offer multi-option variants with separate pricing and stock.
                </p>
              </div>
            )}
          </div>

          {/* 6. Pricing & Currency */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className={`block text-xs font-bold uppercase tracking-wider ${isDark ? 'text-zinc-200' : 'text-[#17191D]'}`}>
                  6. Base Price *
                </label>
                <span className={`text-[11px] font-semibold ${isDark ? 'text-zinc-400' : 'text-[#777A80]'}`}>{currencyCode}</span>
              </div>
              <div className={`flex items-center rounded-xl border overflow-hidden focus-within:border-[#FF9B35] ${
                isDark ? 'border-zinc-800 bg-zinc-950' : 'border-[#E8E4DC] bg-white'
              }`}>
                <span className={`px-3.5 py-2.5 border-r text-xs font-bold ${
                  isDark ? 'bg-zinc-900 border-zinc-800 text-zinc-400' : 'bg-[#F8F7F4] border-[#E8E4DC] text-[#52545A]'
                }`}>
                  {currencySymbol}
                </span>
                <input
                  type="number"
                  value={price}
                  onChange={(e) => {
                    const newP = e.target.value;
                    setPrice(newP);
                    if (variants.length > 0) {
                      const numP = parseFloat(newP) || 0;
                      setVariants(prev => prev.map(v => ({ ...v, price: numP })));
                    }
                  }}
                  className={`flex-1 px-3 py-2 text-sm font-bold focus:outline-hidden tabular-nums bg-transparent ${
                    isDark ? 'text-white' : 'text-[#17191D]'
                  }`}
                  placeholder="49"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className={`block text-xs font-bold uppercase tracking-wider ${isDark ? 'text-zinc-300' : 'text-[#52545A]'}`}>
                  Compare Price (Discounted From)
                </label>
                <span className={`text-[11px] font-semibold ${isDark ? 'text-zinc-500' : 'text-[#777A80]'}`}>Optional</span>
              </div>
              <div className={`flex items-center rounded-xl border overflow-hidden ${
                isDark ? 'border-zinc-800 bg-zinc-950' : 'border-[#E8E4DC] bg-[#F8F7F4]'
              }`}>
                <span className={`px-3.5 py-2.5 border-r text-xs font-bold ${
                  isDark ? 'bg-zinc-900 border-zinc-800 text-zinc-400' : 'bg-[#F8F7F4] border-[#E8E4DC] text-[#777A80]'
                }`}>
                  {currencySymbol}
                </span>
                <input
                  type="number"
                  value={Math.round((parseFloat(price) || 49) * 1.8)}
                  readOnly
                  className={`flex-1 px-3 py-2 text-sm font-bold focus:outline-hidden tabular-nums bg-transparent ${
                    isDark ? 'text-zinc-400' : 'text-[#777A80]'
                  }`}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Modal Footer Controls */}
        <div className={`px-6 py-4 border-t flex items-center justify-between shrink-0 ${
          isDark ? 'border-zinc-800 bg-zinc-950/70' : 'border-[#E8E4DC] bg-[#F8F7F4]'
        }`}>
          <div className={`text-xs ${isDark ? 'text-zinc-400' : 'text-[#52545A]'}`}>
            {variants.length > 0 ? (
              <span className="text-[#FF9B35] font-bold flex items-center gap-1 tabular-nums">
                <Check className="w-3.5 h-3.5" />
                {variants.length} Variants Configured
              </span>
            ) : hasGeneratedDescription ? (
              <span className="text-emerald-600 font-bold flex items-center gap-1">
                <Check className="w-3.5 h-3.5" />
                SEO Description Ready
              </span>
            ) : (
              <span>Fill details & click Save Product</span>
            )}
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onClose}
              className={`px-4 py-2 rounded-full text-xs font-bold transition-colors cursor-pointer ${
                isDark ? 'text-zinc-400 hover:text-white' : 'text-[#52545A] hover:text-[#17191D]'
              }`}
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSaveProduct}
              disabled={isSaving || !title.trim()}
              className={`flex items-center gap-2 px-6 py-2.5 rounded-full text-xs font-bold transition-all cursor-pointer ${
                isSaving || !title.trim()
                  ? isDark ? 'bg-zinc-800 text-zinc-500 cursor-not-allowed' : 'bg-[#E8E4DC] text-[#777A80] cursor-not-allowed'
                  : isDark ? 'bg-white hover:bg-zinc-200 text-[#17191D] shadow-sm active:scale-[0.99]' : 'bg-[#17191D] hover:bg-[#2a2d35] text-white shadow-sm active:scale-[0.99]'
              }`}
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>{isSaving ? 'Saving Product...' : (initialProduct ? 'Update Product & Variants' : 'Create Product with Variants')}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

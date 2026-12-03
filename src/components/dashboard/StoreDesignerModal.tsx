import React, { useState } from 'react';
import { 
  X, 
  Layers, 
  Paintbrush, 
  Palette, 
  PlusCircle, 
  Sparkles, 
  Monitor, 
  Tablet, 
  Smartphone, 
  Eye, 
  EyeOff, 
  ArrowUp, 
  ArrowDown, 
  Trash2, 
  Check, 
  Save, 
  Globe, 
  ExternalLink,
  ShoppingBag
} from 'lucide-react';
import { StoreDesign, StoreSection, StoreProduct, StoreConfig } from '../../types/storeStudio';
import { toast } from 'react-toastify';

interface StoreDesignerModalProps {
  isOpen: boolean;
  onClose: () => void;
  design: StoreDesign;
  onSave: (newDesign: StoreDesign) => void;
  storeConfig: StoreConfig;
  products: StoreProduct[];
}

export const StoreDesignerModal: React.FC<StoreDesignerModalProps> = ({
  isOpen,
  onClose,
  design: initialDesign,
  onSave,
  storeConfig,
  products
}) => {
  const [design, setDesign] = useState<StoreDesign>(initialDesign);
  const [activeTab, setActiveTab] = useState<'sections' | 'background' | 'theme' | 'add_block' | 'ask_nova'>('sections');
  const [viewport, setViewport] = useState<'desktop' | 'tablet' | 'mobile'>('desktop');
  const [selectedSectionId, setSelectedSectionId] = useState<string>('sec_hero');
  const [aiPrompt, setAiPrompt] = useState('');
  const [isAiApplying, setIsAiApplying] = useState(false);

  if (!isOpen) return null;

  const selectedSection = design.sections.find(s => s.id === selectedSectionId) || design.sections[0];

  const updateSection = (id: string, updates: Partial<StoreSection>) => {
    setDesign(prev => ({
      ...prev,
      sections: prev.sections.map(s => s.id === id ? { ...s, ...updates } : s)
    }));
  };

  const toggleSectionVisibility = (id: string) => {
    setDesign(prev => ({
      ...prev,
      sections: prev.sections.map(s => s.id === id ? { ...s, visible: !s.visible } : s)
    }));
  };

  const reorderSection = (id: string, direction: 'up' | 'down') => {
    const idx = design.sections.findIndex(s => s.id === id);
    if (idx === -1) return;
    if (direction === 'up' && idx === 0) return;
    if (direction === 'down' && idx === design.sections.length - 1) return;

    const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
    const newSections = [...design.sections];
    const [moved] = newSections.splice(idx, 1);
    newSections.splice(targetIdx, 0, moved);

    setDesign(prev => ({ ...prev, sections: newSections }));
  };

  const removeSection = (id: string) => {
    if (design.sections.length <= 1) {
      toast.warn("Store must have at least one section.");
      return;
    }
    setDesign(prev => ({
      ...prev,
      sections: prev.sections.filter(s => s.id !== id)
    }));
    if (selectedSectionId === id) {
      setSelectedSectionId(design.sections.find(s => s.id !== id)?.id || '');
    }
  };

  const addBlock = (type: StoreSection['type'], title: string, headline: string) => {
    const newSec: StoreSection = {
      id: `sec_${type}_${Date.now()}`,
      type,
      title,
      headline,
      subheadline: 'Engineered for maximum buyer conversion and trust.',
      ctaText: 'Explore Now',
      visible: true,
      bgType: 'solid',
      bgColor: '#0d111d',
      paddingY: 'normal'
    };
    setDesign(prev => ({ ...prev, sections: [...prev.sections, newSec] }));
    setSelectedSectionId(newSec.id);
    setActiveTab('sections');
    toast.success(`Added ${title} block!`);
  };

  const handleApplyAiCustomization = (promptText?: string) => {
    const text = (promptText || aiPrompt).toLowerCase();
    setIsAiApplying(true);

    setTimeout(() => {
      let updatedDesign = { ...design };

      if (text.includes('gold') || text.includes('luxury')) {
        updatedDesign = {
          ...updatedDesign,
          layoutPreset: 'luxury',
          primaryAccent: '#d97706',
          secondaryAccent: '#fbbf24',
          sections: updatedDesign.sections.map(s => s.type === 'hero' ? {
            ...s,
            bgType: 'gradient',
            bgGradientFrom: '#1c1917',
            bgGradientTo: '#292524',
            headline: 'Luxury Bespoke Catalog & Solutions',
            ctaText: 'Acquire Collection'
          } : s)
        };
      } else if (text.includes('emerald') || text.includes('green') || text.includes('banto')) {
        updatedDesign = {
          ...updatedDesign,
          layoutPreset: 'banto',
          primaryAccent: '#10b981',
          secondaryAccent: '#34d399',
          sections: updatedDesign.sections.map(s => s.type === 'hero' ? {
            ...s,
            bgType: 'gradient',
            bgGradientFrom: '#06164c',
            bgGradientTo: '#105170',
            headline: `High-Converting Solutions & Products for ${storeConfig.name}`
          } : s)
        };
      } else if (text.includes('minimalist') || text.includes('dark')) {
        updatedDesign = {
          ...updatedDesign,
          themeMode: 'dark',
          layoutPreset: 'minimalist',
          primaryAccent: '#6366f1',
          sections: updatedDesign.sections.map(s => ({
            ...s,
            bgType: 'solid',
            bgColor: '#09090b',
            paddingY: 'compact'
          }))
        };
      } else if (text.includes('flash sale') || text.includes('30%')) {
        updatedDesign = {
          ...updatedDesign,
          announcementBar: {
            enabled: true,
            text: '🔥 FLASH SALE: Use code DEALMIRROR30 for 30% OFF all items! Ends in 04:12:00'
          }
        };
      } else {
        // General intelligent polish
        updatedDesign = {
          ...updatedDesign,
          primaryAccent: '#4f46e5',
          secondaryAccent: '#06b6d4'
        };
      }

      setDesign(updatedDesign);
      setIsAiApplying(false);
      setAiPrompt('');
      toast.success('AI customizations applied to your store in real-time!');
    }, 600);
  };

  const handleSave = () => {
    onSave(design);
    toast.success('Store designer changes saved successfully!');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-[#09090b] text-white animate-fadeIn">
      {/* Top Bar */}
      <header className="h-14 border-b border-zinc-800 px-6 flex items-center justify-between bg-zinc-950 shrink-0">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2.5">
            <h1 className="text-sm font-bold text-white tracking-tight">{storeConfig.name} — Store Designer Studio</h1>
            <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-zinc-900 text-[#FF9B35] border border-zinc-700 uppercase tracking-wider">
              Visual Editor
            </span>
          </div>
          <span className="text-zinc-700 hidden md:inline">|</span>
          <span className="text-xs text-zinc-400 hidden md:inline truncate max-w-sm">
            Customize backgrounds, add conversion elements, style sections & connect custom domain
          </span>
        </div>

        {/* Viewport Toggles & Actions */}
        <div className="flex items-center gap-3">
          <div className="flex items-center rounded-full bg-zinc-900 border border-zinc-800 p-1">
            <button
              onClick={() => setViewport('desktop')}
              className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold transition-all cursor-pointer ${
                viewport === 'desktop' ? 'bg-white text-[#17191D] shadow-xs' : 'text-zinc-400 hover:text-white'
              }`}
            >
              <Monitor className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Desktop</span>
            </button>
            <button
              onClick={() => setViewport('tablet')}
              className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold transition-all cursor-pointer tabular-nums ${
                viewport === 'tablet' ? 'bg-white text-[#17191D] shadow-xs' : 'text-zinc-400 hover:text-white'
              }`}
            >
              <Tablet className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Tablet (768px)</span>
            </button>
            <button
              onClick={() => setViewport('mobile')}
              className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold transition-all cursor-pointer tabular-nums ${
                viewport === 'mobile' ? 'bg-white text-[#17191D] shadow-xs' : 'text-zinc-400 hover:text-white'
              }`}
            >
              <Smartphone className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Mobile (390px)</span>
            </button>
          </div>

          <button
            onClick={() => toast.info(`Domain active on: ${storeConfig.subdomain}.novacontent.shop`)}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border border-zinc-700 bg-zinc-900 hover:bg-zinc-800 text-zinc-200 text-xs font-bold transition-colors cursor-pointer"
          >
            <Globe className="w-3.5 h-3.5 text-[#FF9B35]" />
            <span className="hidden sm:inline">Publish & Domain</span>
          </button>

          <button
            onClick={handleSave}
            className="flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-nc-gradient hover:opacity-95 text-white text-xs font-bold transition-all shadow-sm cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            <span>Save Store</span>
          </button>

          <button
            onClick={onClose}
            className="p-1.5 rounded-full text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </header>

      {/* Main Studio Area */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        {/* Left Settings Sidebar */}
        <div className="w-96 border-r border-zinc-800 bg-zinc-950 flex flex-col shrink-0 overflow-hidden">
          {/* Sub-Tabs Navigation */}
          <div className="grid grid-cols-5 border-b border-zinc-800 text-[11px] font-bold">
            <button
              onClick={() => setActiveTab('sections')}
              className={`py-3 flex flex-col items-center justify-center gap-1 border-b-2 transition-all cursor-pointer ${
                activeTab === 'sections' ? 'border-[#FF9B35] text-[#FF9B35]' : 'border-transparent text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <Layers className="w-4 h-4" />
              <span>Sections</span>
            </button>
            <button
              onClick={() => setActiveTab('background')}
              className={`py-3 flex flex-col items-center justify-center gap-1 border-b-2 transition-all cursor-pointer ${
                activeTab === 'background' ? 'border-[#FF9B35] text-[#FF9B35]' : 'border-transparent text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <Paintbrush className="w-4 h-4" />
              <span>Background</span>
            </button>
            <button
              onClick={() => setActiveTab('theme')}
              className={`py-3 flex flex-col items-center justify-center gap-1 border-b-2 transition-all cursor-pointer ${
                activeTab === 'theme' ? 'border-[#FF9B35] text-[#FF9B35]' : 'border-transparent text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <Palette className="w-4 h-4" />
              <span>Theme</span>
            </button>
            <button
              onClick={() => setActiveTab('add_block')}
              className={`py-3 flex flex-col items-center justify-center gap-1 border-b-2 transition-all cursor-pointer ${
                activeTab === 'add_block' ? 'border-[#FF9B35] text-[#FF9B35]' : 'border-transparent text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <PlusCircle className="w-4 h-4" />
              <span>Add Block</span>
            </button>
            <button
              onClick={() => setActiveTab('ask_nova')}
              className={`py-3 flex flex-col items-center justify-center gap-1 border-b-2 transition-all cursor-pointer ${
                activeTab === 'ask_nova' ? 'border-[#F36D78] text-[#F36D78]' : 'border-transparent text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <Sparkles className="w-4 h-4 text-[#FF9B35]" />
              <span>Ask Nova</span>
            </button>
          </div>

          {/* Sidebar Tab Panels */}
          <div className="flex-1 overflow-y-auto p-4 space-y-5">
            {/* 1. SECTIONS TAB */}
            {activeTab === 'sections' && (
              <div className="space-y-4 animate-fadeIn">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-zinc-400 uppercase tracking-wider">
                    Store Layout Tree
                  </span>
                  <button
                    onClick={() => setActiveTab('add_block')}
                    className="flex items-center gap-1 text-[11px] font-bold text-[#FF9B35] hover:opacity-80 cursor-pointer"
                  >
                    <PlusCircle className="w-3 h-3" />
                    <span>Add Element</span>
                  </button>
                </div>

                {/* Section List */}
                <div className="space-y-2">
                  {design.sections.map((sec, idx) => {
                    const isSelected = sec.id === selectedSectionId;
                    return (
                      <div
                        key={sec.id}
                        onClick={() => setSelectedSectionId(sec.id)}
                        className={`p-3 rounded-2xl border transition-all cursor-pointer flex items-center justify-between ${
                          isSelected
                            ? 'border-[#FF9B35] bg-zinc-900 text-white ring-1 ring-[#FF9B35]/30'
                            : 'border-zinc-800 bg-zinc-900/50 text-zinc-300 hover:border-zinc-700'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <Layers className={`w-4 h-4 shrink-0 ${isSelected ? 'text-[#FF9B35]' : 'text-zinc-500'}`} />
                          <div className="min-w-0">
                            <span className="text-xs font-bold block truncate">{sec.title}</span>
                            <span className="text-[10px] text-zinc-500 uppercase font-mono">{sec.type}</span>
                          </div>
                        </div>

                        <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                          <button
                            onClick={() => toggleSectionVisibility(sec.id)}
                            className="p-1 rounded text-zinc-400 hover:text-white"
                            title={sec.visible ? "Hide section" : "Show section"}
                          >
                            {sec.visible ? <Eye className="w-3.5 h-3.5 text-[#FF9B35]" /> : <EyeOff className="w-3.5 h-3.5 text-zinc-600" />}
                          </button>
                          <button
                            onClick={() => reorderSection(sec.id, 'up')}
                            disabled={idx === 0}
                            className="p-1 rounded text-zinc-400 hover:text-white disabled:opacity-20"
                            title="Move Up"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => reorderSection(sec.id, 'down')}
                            disabled={idx === design.sections.length - 1}
                            className="p-1 rounded text-zinc-400 hover:text-white disabled:opacity-20"
                            title="Move Down"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => removeSection(sec.id)}
                            className="p-1 rounded text-zinc-400 hover:text-rose-400"
                            title="Remove"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Edit Selected Section Form */}
                {selectedSection && (
                  <div className="pt-4 border-t border-zinc-800 space-y-3.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-[#FF9B35]">
                        Edit: {selectedSection.title}
                      </span>
                      <button
                        onClick={() => setActiveTab('background')}
                        className="text-[10px] text-zinc-400 hover:text-white underline cursor-pointer"
                      >
                        Customize Background →
                      </button>
                    </div>

                    <div>
                      <label className="block text-[11px] text-zinc-400 mb-1">Section Title</label>
                      <input
                        type="text"
                        value={selectedSection.title}
                        onChange={(e) => updateSection(selectedSection.id, { title: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-white focus:outline-hidden focus:border-[#FF9B35]"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] text-zinc-400 mb-1">Main Store Headline</label>
                      <input
                        type="text"
                        value={selectedSection.headline || ''}
                        onChange={(e) => updateSection(selectedSection.id, { headline: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-white focus:outline-hidden focus:border-[#FF9B35]"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] text-zinc-400 mb-1">Subheadline</label>
                      <textarea
                        rows={3}
                        value={selectedSection.subheadline || ''}
                        onChange={(e) => updateSection(selectedSection.id, { subheadline: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-white focus:outline-hidden focus:border-[#FF9B35]"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] text-zinc-400 mb-1">CTA Button Text</label>
                      <input
                        type="text"
                        value={selectedSection.ctaText || ''}
                        onChange={(e) => updateSection(selectedSection.id, { ctaText: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-white focus:outline-hidden focus:border-[#FF9B35]"
                      />
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* 2. BACKGROUND TAB */}
            {activeTab === 'background' && (
              <div className="space-y-4 animate-fadeIn">
                <span className="text-[11px] font-bold text-zinc-400 uppercase tracking-wider block">
                  Background: {selectedSection?.title || 'Section'}
                </span>

                {/* Style Selector */}
                <div>
                  <label className="block text-xs font-bold text-zinc-300 mb-2">Background Style</label>
                  <div className="grid grid-cols-4 gap-1.5 p-1 rounded-full bg-zinc-900 border border-zinc-800 text-xs font-bold">
                    {(['solid', 'gradient', 'image', 'video'] as const).map((style) => (
                      <button
                        key={style}
                        type="button"
                        onClick={() => updateSection(selectedSection.id, { bgType: style })}
                        className={`py-1.5 rounded-full capitalize transition-all cursor-pointer ${
                          selectedSection.bgType === style ? 'bg-white text-[#17191D] shadow-xs' : 'text-zinc-400 hover:text-white'
                        }`}
                      >
                        {style}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Solid Color */}
                {selectedSection.bgType === 'solid' && (
                  <div className="space-y-3">
                    <label className="block text-xs font-bold text-zinc-300">Select Background Color</label>
                    <div className="flex items-center gap-3">
                      <input
                        type="color"
                        value={selectedSection.bgColor || '#080a12'}
                        onChange={(e) => updateSection(selectedSection.id, { bgColor: e.target.value })}
                        className="w-10 h-10 rounded-xl border border-zinc-700 bg-transparent cursor-pointer p-0.5"
                      />
                      <input
                        type="text"
                        value={selectedSection.bgColor || '#080a12'}
                        onChange={(e) => updateSection(selectedSection.id, { bgColor: e.target.value })}
                        className="flex-1 px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-xs font-mono text-white focus:outline-hidden"
                      />
                    </div>

                    {/* Presets */}
                    <div>
                      <span className="text-[10px] text-zinc-400 font-bold uppercase tracking-wider block mb-1.5">Preset Palette</span>
                      <div className="flex items-center gap-2">
                        {[
                          { name: 'Dark Navy', color: '#0f1424' },
                          { name: 'Indigo Deep', color: '#1a1b4b' },
                          { name: 'Emerald', color: '#064e3b' },
                          { name: 'Black', color: '#080a12' },
                          { name: 'Off White', color: '#ecfdf5' },
                          { name: 'Pure White', color: '#ffffff' }
                        ].map((swatch) => (
                          <button
                            key={swatch.color}
                            type="button"
                            onClick={() => updateSection(selectedSection.id, { bgColor: swatch.color })}
                            title={swatch.name}
                            style={{ backgroundColor: swatch.color }}
                            className="w-7 h-7 rounded-full border border-zinc-700 hover:scale-110 transition-transform cursor-pointer shadow-xs"
                          />
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {/* Gradient Options */}
                {selectedSection.bgType === 'gradient' && (
                  <div className="space-y-3">
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-[11px] text-zinc-400 mb-1">From Color</label>
                        <div className="flex items-center gap-2">
                          <input
                            type="color"
                            value={selectedSection.bgGradientFrom || '#06164c'}
                            onChange={(e) => updateSection(selectedSection.id, { bgGradientFrom: e.target.value })}
                            className="w-7 h-7 rounded-lg border border-zinc-700 p-0 cursor-pointer"
                          />
                          <input
                            type="text"
                            value={selectedSection.bgGradientFrom || '#06164c'}
                            onChange={(e) => updateSection(selectedSection.id, { bgGradientFrom: e.target.value })}
                            className="w-full px-2 py-1 rounded bg-zinc-900 border border-zinc-800 text-xs font-mono"
                          />
                        </div>
                      </div>
                      <div>
                        <label className="block text-[11px] text-zinc-400 mb-1">To Color</label>
                        <div className="flex items-center gap-2">
                          <input
                            type="color"
                            value={selectedSection.bgGradientTo || '#105170'}
                            onChange={(e) => updateSection(selectedSection.id, { bgGradientTo: e.target.value })}
                            className="w-7 h-7 rounded-lg border border-zinc-700 p-0 cursor-pointer"
                          />
                          <input
                            type="text"
                            value={selectedSection.bgGradientTo || '#105170'}
                            onChange={(e) => updateSection(selectedSection.id, { bgGradientTo: e.target.value })}
                            className="w-full px-2 py-1 rounded bg-zinc-900 border border-zinc-800 text-xs font-mono"
                          />
                        </div>
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] text-zinc-400 mb-1">Direction</label>
                      <select
                        value={selectedSection.bgGradientDir || 'to right'}
                        onChange={(e) => updateSection(selectedSection.id, { bgGradientDir: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-white"
                      >
                        <option value="to right">Left to Right (→)</option>
                        <option value="to bottom">Top to Bottom (↓)</option>
                        <option value="to bottom right">Diagonal (↘)</option>
                        <option value="135deg">135° Luxury Sweep</option>
                      </select>
                    </div>
                  </div>
                )}

                {/* Section Padding */}
                <div>
                  <label className="block text-xs font-bold text-zinc-300 mb-1.5">Section Vertical Padding</label>
                  <div className="grid grid-cols-3 gap-2">
                    {(['compact', 'normal', 'spacious'] as const).map((pad) => (
                      <button
                        key={pad}
                        type="button"
                        onClick={() => updateSection(selectedSection.id, { paddingY: pad })}
                        className={`py-2 rounded-full text-xs font-bold capitalize transition-all cursor-pointer ${
                          selectedSection.paddingY === pad
                            ? 'bg-white text-[#17191D]'
                            : 'bg-zinc-900 border border-zinc-800 text-zinc-400 hover:text-white'
                        }`}
                      >
                        {pad}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* 3. THEME TAB */}
            {activeTab === 'theme' && (
              <div className="space-y-4 animate-fadeIn">
                <span className="text-[11px] font-bold text-zinc-400 uppercase tracking-wider block">
                  Store Brand & Theme
                </span>

                {/* Dark / Light Toggle */}
                <div className="grid grid-cols-2 gap-2 p-1 rounded-full bg-zinc-900 border border-zinc-800">
                  <button
                    onClick={() => setDesign(prev => ({ ...prev, themeMode: 'dark' }))}
                    className={`py-2 rounded-full text-xs font-bold transition-all cursor-pointer ${
                      design.themeMode === 'dark' ? 'bg-zinc-800 text-white shadow-xs' : 'text-zinc-400'
                    }`}
                  >
                    Dark Mode
                  </button>
                  <button
                    onClick={() => setDesign(prev => ({ ...prev, themeMode: 'light' }))}
                    className={`py-2 rounded-full text-xs font-bold transition-all cursor-pointer ${
                      design.themeMode === 'light' ? 'bg-white text-[#17191D] shadow-xs' : 'text-zinc-400'
                    }`}
                  >
                    Light Mode
                  </button>
                </div>

                {/* Layout Presets */}
                <div>
                  <label className="block text-xs font-bold text-zinc-300 mb-2">Storefront Layout Preset</label>
                  <div className="grid grid-cols-2 gap-2">
                    {[
                      { id: 'modern_grid', label: 'Modern E-Com Grid' },
                      { id: 'banto', label: 'Editorial Banto Showcase' },
                      { id: 'luxury', label: 'Luxury Brand Catalog' },
                      { id: 'minimalist', label: 'Ultra Minimalist' }
                    ].map((preset) => (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => setDesign(prev => ({ ...prev, layoutPreset: preset.id as any }))}
                        className={`p-3 rounded-2xl border text-left transition-all cursor-pointer ${
                          design.layoutPreset === preset.id
                            ? 'border-[#FF9B35] bg-zinc-900 text-white ring-1 ring-[#FF9B35]/30'
                            : 'border-zinc-800 bg-zinc-900/60 text-zinc-400 hover:text-white'
                        }`}
                      >
                        <span className="text-xs font-bold block">{preset.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Primary Accent Color */}
                <div>
                  <label className="block text-xs font-bold text-zinc-300 mb-1">Primary Brand Accent</label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={design.primaryAccent}
                      onChange={(e) => setDesign(prev => ({ ...prev, primaryAccent: e.target.value }))}
                      className="w-8 h-8 rounded-lg border border-zinc-700 p-0 cursor-pointer"
                    />
                    <input
                      type="text"
                      value={design.primaryAccent}
                      onChange={(e) => setDesign(prev => ({ ...prev, primaryAccent: e.target.value }))}
                      className="w-full px-3 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-xs font-mono"
                    />
                  </div>
                </div>

                {/* Secondary Accent Color */}
                <div>
                  <label className="block text-xs font-bold text-zinc-300 mb-1">Secondary Glow Accent</label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={design.secondaryAccent}
                      onChange={(e) => setDesign(prev => ({ ...prev, secondaryAccent: e.target.value }))}
                      className="w-8 h-8 rounded-lg border border-zinc-700 p-0 cursor-pointer"
                    />
                    <input
                      type="text"
                      value={design.secondaryAccent}
                      onChange={(e) => setDesign(prev => ({ ...prev, secondaryAccent: e.target.value }))}
                      className="w-full px-3 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-xs font-mono"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* 4. ADD BLOCK TAB */}
            {activeTab === 'add_block' && (
              <div className="space-y-3 animate-fadeIn">
                <span className="text-[11px] font-mono font-bold text-zinc-400 uppercase tracking-wider block">
                  Add Element to Store
                </span>

                {[
                  { type: 'announcement', title: 'Announcement Bar', desc: 'Sticky discount or free shipping announcement bar', headline: '⚡ Limited Time Offer: Free express shipping!' },
                  { type: 'hero', title: 'Hero Showcase Banner', desc: 'High-impact headline, product CTA & media', headline: `High-Converting Solutions & Products for ${storeConfig.name}` },
                  { type: 'categoryFilter', title: 'Category Filter Bar', desc: 'Pills for quick collection filtering', headline: 'Browse by Collection' },
                  { type: 'catalog', title: 'Product Catalog Grid', desc: 'Dynamic product cards with quick buy buttons', headline: 'Featured Catalog' },
                  { type: 'trust', title: 'Guarantees & Trust Bar', desc: 'Free delivery, money-back & SSL secure badges', headline: 'Guaranteed 100% Satisfaction' },
                  { type: 'reviews', title: 'Reviews & Social Proof', desc: 'Verified customer feedback & star ratings', headline: 'Client Success Stories' },
                  { type: 'faq', title: 'Store FAQ Accordion', desc: 'Clear answers for shipping, payments & returns', headline: 'Frequently Asked Questions' }
                ].map((item) => (
                  <button
                    key={item.title}
                    type="button"
                    onClick={() => addBlock(item.type as any, item.title, item.headline)}
                    className="w-full p-3.5 rounded-2xl border border-zinc-800 bg-zinc-900/60 hover:bg-zinc-900 hover:border-[#FF9B35]/60 text-left transition-all group cursor-pointer flex items-center justify-between"
                  >
                    <div>
                      <span className="text-xs font-bold text-white group-hover:text-[#FF9B35] block transition-colors">
                        {item.title}
                      </span>
                      <span className="text-[11px] text-zinc-400 block mt-0.5">{item.desc}</span>
                    </div>
                    <PlusCircle className="w-4 h-4 text-zinc-500 group-hover:text-[#FF9B35] shrink-0" />
                  </button>
                ))}
              </div>
            )}

            {/* 5. ASK NOVA TAB */}
            {activeTab === 'ask_nova' && (
              <div className="space-y-4 animate-fadeIn">
                <div className="p-4 rounded-2xl bg-zinc-900 border border-zinc-800">
                  <div className="flex items-center gap-2 text-[#FF9B35] text-xs font-bold mb-1">
                    <Sparkles className="w-4 h-4" />
                    <span>Ask Nova Store Designer</span>
                  </div>
                  <p className="text-[11px] text-zinc-300 leading-relaxed">
                    Tell Nova how you want your store customized in plain English (e.g. colors, luxury styling, countdown banners, or layouts).
                  </p>
                </div>

                <div>
                  <textarea
                    rows={4}
                    value={aiPrompt}
                    onChange={(e) => setAiPrompt(e.target.value)}
                    placeholder="e.g. Make this store look ultra-luxury with dark gold tones and add a flash sale banner..."
                    className="w-full px-3.5 py-2.5 rounded-2xl bg-zinc-900 border border-zinc-800 text-xs text-white placeholder-zinc-500 focus:outline-hidden focus:border-[#FF9B35]"
                  />
                </div>

                {/* Quick Suggestion Chips */}
                <div className="space-y-1.5">
                  <span className="text-[10px] text-zinc-500 font-bold uppercase tracking-wider block">Quick Ideas</span>
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      'Make it Luxury Gold',
                      'Ultra Minimalist Dark',
                      'Add Flash Sale 30% Off',
                      'Emerald Green Banto'
                    ].map((chip) => (
                      <button
                        key={chip}
                        type="button"
                        onClick={() => handleApplyAiCustomization(chip)}
                        className="px-3 py-1 rounded-full bg-zinc-900 border border-zinc-800 hover:border-[#FF9B35]/60 hover:text-white text-[11px] text-zinc-300 transition-colors cursor-pointer"
                      >
                        {chip}
                      </button>
                    ))}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => handleApplyAiCustomization()}
                  disabled={!aiPrompt.trim() || isAiApplying}
                  className={`w-full py-2.5 rounded-full text-xs font-bold flex items-center justify-center gap-2 transition-all cursor-pointer ${
                    aiPrompt.trim() && !isAiApplying
                      ? 'bg-nc-gradient hover:opacity-95 text-white shadow-sm'
                      : 'bg-zinc-800 text-zinc-500 cursor-not-allowed'
                  }`}
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>{isAiApplying ? 'Generating Store Styling...' : 'Apply AI Customization'}</span>
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Center Live Canvas Preview */}
        <div className="flex-1 bg-zinc-900/60 p-6 overflow-y-auto flex items-start justify-center">
          <div
            className={`transition-all duration-300 rounded-2xl shadow-2xl overflow-hidden border border-zinc-800 flex flex-col ${
              viewport === 'desktop' ? 'w-full max-w-5xl' : viewport === 'tablet' ? 'w-[768px]' : 'w-[390px]'
            } ${design.themeMode === 'light' ? 'bg-[#FCFBF9] text-zinc-900' : 'bg-[#080a12] text-white'}`}
          >
            {/* Announcement Bar */}
            {design.announcementBar?.enabled && (
              <div
                style={{ backgroundColor: design.primaryAccent }}
                className="py-2 px-4 text-center text-xs font-bold text-white tracking-wide"
              >
                {design.announcementBar.text}
              </div>
            )}

            {/* Storefront Navigation Bar */}
            <nav className={`px-6 py-4 flex items-center justify-between border-b ${
              design.themeMode === 'light' ? 'border-zinc-200 bg-white' : 'border-zinc-800/80 bg-zinc-950/80 backdrop-blur-md'
            }`}>
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg flex items-center justify-center text-white font-black text-sm" style={{ backgroundColor: design.primaryAccent }}>
                  {storeConfig.name.slice(0, 1).toUpperCase()}
                </div>
                <span className="text-sm font-black tracking-tight">{storeConfig.name}</span>
              </div>

              <div className="flex items-center gap-4 text-xs font-semibold">
                <span className="hover:text-emerald-400 cursor-pointer">Catalog</span>
                <span className="hover:text-emerald-400 cursor-pointer">Shipping & Warranty</span>
                <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-zinc-800 text-white text-xs font-bold">
                  <ShoppingBag className="w-3.5 h-3.5" />
                  <span>Cart (0)</span>
                </div>
              </div>
            </nav>

            {/* Store Sections Rendered in Canvas */}
            <div className="divide-y divide-zinc-800/20">
              {design.sections.filter(s => s.visible).map((sec) => {
                const isHero = sec.type === 'hero';
                const isCatalog = sec.type === 'catalog';

                const bgStyle: React.CSSProperties = {
                  paddingTop: sec.paddingY === 'compact' ? '2.5rem' : sec.paddingY === 'spacious' ? '6rem' : '4rem',
                  paddingBottom: sec.paddingY === 'compact' ? '2.5rem' : sec.paddingY === 'spacious' ? '6rem' : '4rem'
                };

                if (sec.bgType === 'solid' && sec.bgColor) {
                  bgStyle.backgroundColor = sec.bgColor;
                } else if (sec.bgType === 'gradient') {
                  const from = sec.bgGradientFrom || '#06164c';
                  const to = sec.bgGradientTo || '#105170';
                  const dir = sec.bgGradientDir || 'to right';
                  bgStyle.background = `linear-gradient(${dir}, ${from}, ${to})`;
                }

                if (isHero) {
                  return (
                    <section
                      key={sec.id}
                      style={bgStyle}
                      className="px-8 text-center relative overflow-hidden group cursor-pointer"
                      onClick={() => { setSelectedSectionId(sec.id); setActiveTab('sections'); }}
                    >
                      <div className="max-w-2xl mx-auto space-y-4">
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-widest text-emerald-400 bg-emerald-500/10 border border-emerald-500/30">
                          ★ OFFICIAL STOREFRONT
                        </span>
                        <h2 className="text-3xl sm:text-4xl font-black tracking-tight leading-tight">
                          {sec.headline || `High-Converting Solutions & Products for ${storeConfig.name}`}
                        </h2>
                        <p className={`text-sm max-w-lg mx-auto ${design.themeMode === 'light' ? 'text-zinc-600' : 'text-zinc-300'}`}>
                          {sec.subheadline || 'High-quality physical goods shipped with live tracking and 30-day money-back satisfaction warranty.'}
                        </p>
                        <div className="pt-2">
                          <button
                            style={{ backgroundColor: design.primaryAccent }}
                            className="px-6 py-2.5 rounded-xl text-xs font-black text-white shadow-lg hover:brightness-110 transition-all cursor-pointer"
                          >
                            {sec.ctaText || 'Explore Collection'}
                          </button>
                        </div>
                      </div>

                      {/* Hover edit badge */}
                      <span className="absolute top-3 right-3 text-[10px] font-bold px-2 py-0.5 rounded bg-zinc-900/80 text-zinc-400 border border-zinc-700 opacity-0 group-hover:opacity-100 transition-opacity">
                        Click to Edit
                      </span>
                    </section>
                  );
                }

                if (isCatalog) {
                  return (
                    <section
                      key={sec.id}
                      style={bgStyle}
                      className="px-8 space-y-6 group cursor-pointer"
                      onClick={() => { setSelectedSectionId(sec.id); setActiveTab('sections'); }}
                    >
                      <div className="flex items-center justify-between border-b border-zinc-800/50 pb-3">
                        <div>
                          <h3 className="text-lg font-black">{sec.headline || 'Featured Catalog'}</h3>
                          <p className="text-xs text-zinc-400">{sec.subheadline || 'Free express shipping on orders over $50 • 30-day guarantee'}</p>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-4">
                        {products.map((prod) => (
                          <div
                            key={prod.id}
                            className={`rounded-xl border overflow-hidden ${
                              design.themeMode === 'light' ? 'border-zinc-200 bg-white' : 'border-zinc-800 bg-zinc-900/60'
                            }`}
                          >
                            <div className="h-36 bg-zinc-800 overflow-hidden relative">
                              <img src={prod.images?.[0]} alt={prod.name} className="w-full h-full object-cover" />
                              <span className="absolute top-2 left-2 px-2 py-0.5 rounded bg-zinc-950/80 text-white font-mono text-[9px] font-bold tracking-wider">
                                {prod.badge || prod.format.toUpperCase()}
                              </span>
                            </div>
                            <div className="p-3.5 space-y-2">
                              <div className="flex items-baseline justify-between">
                                <h4 className="text-xs font-bold truncate pr-2">{prod.name}</h4>
                                <span className="text-xs font-black text-emerald-400 font-mono">${prod.price}</span>
                              </div>
                              <p className="text-[11px] text-zinc-400 line-clamp-2">{prod.shortDescription || prod.description}</p>
                              <div className="pt-2 flex items-center gap-2">
                                <button className="flex-1 py-1.5 rounded-lg border border-zinc-700 text-[11px] font-bold text-zinc-300">
                                  Specs & Options
                                </button>
                                <button
                                  style={{ backgroundColor: design.primaryAccent }}
                                  className="flex-1 py-1.5 rounded-lg text-[11px] font-bold text-white shadow-xs"
                                >
                                  Add to Cart
                                </button>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </section>
                  );
                }

                return (
                  <section
                    key={sec.id}
                    style={bgStyle}
                    className="px-8 text-center space-y-2"
                  >
                    <h4 className="text-base font-bold">{sec.headline || sec.title}</h4>
                    <p className="text-xs text-zinc-400 max-w-md mx-auto">{sec.subheadline}</p>
                  </section>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

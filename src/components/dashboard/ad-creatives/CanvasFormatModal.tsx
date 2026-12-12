import React, { useState } from 'react';
import { ArrowLeftRight, Check, Maximize2, Plus, X } from 'lucide-react';
import { cn } from '../../../lib/utils';
import { CANVAS_FORMAT_PRESETS } from '../../../services/canvasEditorService';
import { CanvasFormatPreset, CanvasFormatPresetId } from '../../../types/canvasEditor';

interface CanvasFormatModalProps {
  isOpen: boolean;
  isDark?: boolean;
  onClose: () => void;
  onCreateCanvas: (params: {
    preset: CanvasFormatPreset;
    customWidth?: number;
    customHeight?: number;
    name: string;
  }) => void;
}

export const CanvasFormatModal: React.FC<CanvasFormatModalProps> = ({
  isOpen,
  isDark = false,
  onClose,
  onCreateCanvas,
}) => {
  const [selectedId, setSelectedId] = useState<CanvasFormatPresetId>('instagram_post');
  const [customWidth, setCustomWidth] = useState<number>(1200);
  const [customHeight, setCustomHeight] = useState<number>(900);
  const [designName, setDesignName] = useState<string>('');
  const [activeCategory, setActiveCategory] = useState<string>('All');

  if (!isOpen) return null;

  const selectedPreset =
    CANVAS_FORMAT_PRESETS.find((p) => p.id === selectedId) || CANVAS_FORMAT_PRESETS[0];

  const categories = ['All', 'Social Media', 'Covers & Banners', 'Video & Editorial', 'Custom'];
  const filteredPresets =
    activeCategory === 'All'
      ? CANVAS_FORMAT_PRESETS
      : CANVAS_FORMAT_PRESETS.filter((p) => p.category === activeCategory);

  const surfaceBg = isDark ? 'bg-zinc-900 text-zinc-100' : 'bg-white text-[#17191D]';
  const subtleBg = isDark ? 'bg-zinc-950' : 'bg-[#F8F7F4]';
  const borderCol = isDark ? 'border-zinc-800' : 'border-[#E8E4DC]';
  const mutedText = isDark ? 'text-zinc-400' : 'text-[#777A80]';
  const primaryBtn = isDark
    ? 'bg-white hover:bg-zinc-200 text-[#17191D]'
    : 'bg-[#17191D] hover:bg-[#262930] text-white';

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onCreateCanvas({
      preset: selectedPreset,
      customWidth: selectedPreset.id === 'custom' ? customWidth : undefined,
      customHeight: selectedPreset.id === 'custom' ? customHeight : undefined,
      name: designName.trim() || `Untitled ${selectedPreset.label}`,
    });
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
      <form
        onSubmit={handleSubmit}
        className={cn(
          'w-full max-w-3xl rounded-3xl border shadow-2xl overflow-hidden my-6 flex flex-col max-h-[90vh]',
          surfaceBg,
          borderCol
        )}
      >
        {/* Header */}
        <div className={cn('px-6 py-4 border-b flex items-center justify-between gap-4 shrink-0', borderCol)}>
          <div>
            <h2 className="text-base font-bold tracking-tight">Start from Scratch — Choose Canvas Format</h2>
            <p className={cn('text-xs mt-0.5', mutedText)}>
              Select a social, banner, presentation preset, or enter exact custom pixel dimensions.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className={cn('p-2 rounded-full transition-colors cursor-pointer', mutedText, isDark ? 'hover:bg-zinc-800' : 'hover:bg-[#F2EFE9]')}
            aria-label="Close format picker"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-5 overflow-y-auto flex-1">
          {/* Design Name & Category Filter */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-end">
            <div>
              <label className={cn('text-[11px] font-bold uppercase tracking-wider block mb-1.5', mutedText)}>
                Design Name
              </label>
              <input
                type="text"
                value={designName}
                onChange={(e) => setDesignName(e.target.value)}
                placeholder={`Untitled ${selectedPreset.label}`}
                className={cn(
                  'w-full rounded-xl border px-3.5 py-2 text-xs font-semibold focus:outline-none focus:border-[#FF9B35]',
                  subtleBg,
                  borderCol
                )}
              />
            </div>

            <div className="flex flex-wrap gap-1.5">
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setActiveCategory(cat)}
                  className={cn(
                    'px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap',
                    activeCategory === cat
                      ? primaryBtn
                      : cn(subtleBg, borderCol, 'border', mutedText)
                  )}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          {/* Preset Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            {filteredPresets.map((preset) => {
              const isSelected = selectedId === preset.id;
              const ratio = preset.width / preset.height;
              const thumbW = ratio >= 1 ? 34 : Math.max(14, Math.round(34 * ratio));
              const thumbH = ratio >= 1 ? Math.max(12, Math.round(34 / ratio)) : 34;

              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => setSelectedId(preset.id)}
                  className={cn(
                    'p-3.5 rounded-2xl border text-left transition-all cursor-pointer flex flex-col justify-between gap-2.5',
                    isSelected
                      ? isDark
                        ? 'border-[#FF9B35] bg-[#FF9B35]/10'
                        : 'border-[#17191D] bg-[#F8F7F4] ring-1 ring-[#17191D]'
                      : cn(subtleBg, borderCol, isDark ? 'hover:border-zinc-700' : 'hover:border-[#17191D]/30')
                  )}
                >
                  <div className="flex items-center justify-between gap-2 w-full">
                    <div className="w-10 h-10 rounded-lg border border-black/10 dark:border-white/10 flex items-center justify-center bg-white/50 dark:bg-zinc-900/60 shrink-0">
                      {preset.id === 'custom' ? (
                        <Maximize2 className="w-4 h-4 text-[#FF9B35]" />
                      ) : (
                        <div
                          className={cn(
                            'rounded-[3px] border',
                            isSelected ? 'bg-[#FF9B35]/30 border-[#FF9B35]' : 'bg-zinc-400/25 border-zinc-400/60'
                          )}
                          style={{ width: `${thumbW}px`, height: `${thumbH}px` }}
                        />
                      )}
                    </div>
                    {isSelected && (
                      <span className="w-5 h-5 rounded-full bg-[#FF9B35] text-white flex items-center justify-center shrink-0">
                        <Check className="w-3 h-3" />
                      </span>
                    )}
                  </div>

                  <div>
                    <div className="text-xs font-bold leading-snug">{preset.label}</div>
                    <div className={cn('text-[11px] font-mono tabular-nums mt-0.5', mutedText)}>
                      {preset.id === 'custom'
                        ? `${customWidth} × ${customHeight} px`
                        : `${preset.width} × ${preset.height} px`}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Custom Dimension Inputs */}
          {selectedPreset.id === 'custom' && (
            <div className={cn('p-4 rounded-2xl border flex flex-wrap items-end gap-3', subtleBg, borderCol)}>
              <div className="flex-1 min-w-[130px]">
                <label className={cn('text-[11px] font-bold block mb-1', mutedText)}>
                  Width (px)
                </label>
                <input
                  type="number"
                  min={200}
                  max={4096}
                  value={customWidth}
                  onChange={(e) => setCustomWidth(Math.max(200, Math.min(4096, Number(e.target.value) || 200)))}
                  className={cn('w-full rounded-xl border px-3 py-2 text-xs font-mono tabular-nums', surfaceBg, borderCol)}
                />
              </div>

              <button
                type="button"
                onClick={() => {
                  const prevW = customWidth;
                  setCustomWidth(customHeight);
                  setCustomHeight(prevW);
                }}
                className={cn('p-2.5 rounded-xl border cursor-pointer transition-colors', surfaceBg, borderCol)}
                title="Swap width & height"
              >
                <ArrowLeftRight className="w-4 h-4" />
              </button>

              <div className="flex-1 min-w-[130px]">
                <label className={cn('text-[11px] font-bold block mb-1', mutedText)}>
                  Height (px)
                </label>
                <input
                  type="number"
                  min={200}
                  max={4096}
                  value={customHeight}
                  onChange={(e) => setCustomHeight(Math.max(200, Math.min(4096, Number(e.target.value) || 200)))}
                  className={cn('w-full rounded-xl border px-3 py-2 text-xs font-mono tabular-nums', surfaceBg, borderCol)}
                />
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className={cn('px-6 py-4 border-t flex items-center justify-between gap-3 shrink-0', borderCol)}>
          <span className={cn('text-xs font-mono tabular-nums', mutedText)}>
            Output: {selectedPreset.id === 'custom' ? `${customWidth} × ${customHeight}` : `${selectedPreset.width} × ${selectedPreset.height}`} px
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className={cn('px-4 py-2 rounded-full border text-xs font-semibold cursor-pointer', subtleBg, borderCol)}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-full bg-nc-gradient hover:opacity-95 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shadow-xs whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Open Blank Canvas</span>
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};

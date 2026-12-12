import React from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowDown,
  ArrowDownToLine,
  ArrowUp,
  ArrowUpToLine,
  Bold,
  Copy,
  FlipHorizontal,
  FlipVertical,
  Group,
  ImagePlus,
  Italic,
  Lock,
  RotateCcw,
  Trash2,
  Underline,
  Ungroup,
  Unlock,
} from 'lucide-react';
import { cn } from '../../../lib/utils';
import {
  CANVAS_COLOR_SWATCHES,
  CANVAS_FONTS,
  CANVAS_FORMAT_PRESETS,
  CANVAS_GRADIENT_PRESETS,
  IMAGE_FILTER_PRESETS,
} from '../../../services/canvasEditorService';
import {
  CanvasBackground,
  CanvasDocument,
  CanvasElement,
  CanvasFormatPresetId,
  CanvasImageFilterPreset,
  CanvasShapeKind,
  CanvasTextureKind,
  ImageCanvasElement,
  ShapeCanvasElement,
  TextCanvasElement,
} from '../../../types/canvasEditor';

interface CanvasPropertiesPanelProps {
  doc: CanvasDocument;
  isDark: boolean;
  selectedElements: CanvasElement[];
  onUpdateBackground: (patch: Partial<CanvasBackground>, recordUndo?: boolean) => void;
  onResizeCanvas: (width: number, height: number, formatId: CanvasFormatPresetId, formatLabel: string) => void;
  onUpdateElement: (id: string, patch: Partial<CanvasElement>, recordUndo?: boolean) => void;
  onRecordColor: (hex: string) => void;
  onLayerAction: (id: string, action: 'front' | 'back' | 'forward' | 'backward') => void;
  onDuplicateSelection: () => void;
  onDeleteSelection: () => void;
  onGroupSelection: () => void;
  onUngroupSelection: () => void;
  onAlignSelection: (edge: 'left' | 'center_x' | 'right' | 'top' | 'center_y' | 'bottom') => void;
  onTriggerImageReplace: () => void;
}

const ColorField: React.FC<{
  label: string;
  value: string;
  onChange: (hex: string) => void;
  recentColors: string[];
  isDark: boolean;
  allowTransparent?: boolean;
}> = ({ label, value, onChange, recentColors, isDark, allowTransparent = false }) => {
  const borderCol = isDark ? 'border-zinc-800' : 'border-[#E8E4DC]';
  const subtleBg = isDark ? 'bg-zinc-950' : 'bg-[#F8F7F4]';
  const mutedText = isDark ? 'text-zinc-400' : 'text-[#777A80]';
  const isTransparent = value === 'transparent';

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <span className={cn('text-[11px] font-semibold', mutedText)}>{label}</span>
        {allowTransparent && (
          <button
            type="button"
            onClick={() => onChange(isTransparent ? '#17191D' : 'transparent')}
            className={cn(
              'text-[10px] font-semibold px-2 py-0.5 rounded border cursor-pointer',
              isTransparent ? 'border-[#FF9B35] text-[#FF9B35]' : cn(borderCol, mutedText)
            )}
          >
            {isTransparent ? 'Transparent' : 'Clear Fill'}
          </button>
        )}
      </div>

      <div className="flex items-center gap-2">
        <label className={cn('w-8 h-8 rounded-lg border overflow-hidden shrink-0 cursor-pointer relative', borderCol)}>
          <input
            type="color"
            value={isTransparent || !value.startsWith('#') ? '#17191D' : value.slice(0, 7)}
            onChange={(e) => onChange(e.target.value.toUpperCase())}
            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
          />
          <div
            className="w-full h-full"
            style={{
              background: isTransparent
                ? 'repeating-conic-gradient(#cbd5e1 0% 25%, #fff 0% 50%) 50% / 10px 10px'
                : value,
            }}
          />
        </label>
        <input
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="#17191D"
          className={cn(
            'flex-1 rounded-lg border px-2.5 py-1.5 text-xs font-mono uppercase focus:outline-none focus:border-[#FF9B35]',
            subtleBg,
            borderCol
          )}
        />
      </div>

      <div className="flex flex-wrap gap-1 pt-0.5">
        {Array.from(new Set([...recentColors, ...CANVAS_COLOR_SWATCHES])).slice(0, 12).map((hex) => (
          <button
            key={hex}
            type="button"
            onClick={() => onChange(hex)}
            title={hex}
            className={cn(
              'w-4 h-4 rounded-full border cursor-pointer transition-transform hover:scale-125',
              value.toUpperCase() === hex.toUpperCase() ? 'ring-2 ring-[#FF9B35]' : 'border-black/15'
            )}
            style={{ backgroundColor: hex }}
          />
        ))}
      </div>
    </div>
  );
};

export const CanvasPropertiesPanel: React.FC<CanvasPropertiesPanelProps> = ({
  doc,
  isDark,
  selectedElements,
  onUpdateBackground,
  onResizeCanvas,
  onUpdateElement,
  onRecordColor,
  onLayerAction,
  onDuplicateSelection,
  onDeleteSelection,
  onGroupSelection,
  onUngroupSelection,
  onAlignSelection,
  onTriggerImageReplace,
}) => {
  const surfaceBg = isDark ? 'bg-zinc-900' : 'bg-white';
  const subtleBg = isDark ? 'bg-zinc-950' : 'bg-[#F8F7F4]';
  const borderCol = isDark ? 'border-zinc-800' : 'border-[#E8E4DC]';
  const mutedText = isDark ? 'text-zinc-400' : 'text-[#777A80]';
  const primaryBtn = isDark
    ? 'bg-white hover:bg-zinc-200 text-[#17191D]'
    : 'bg-[#17191D] hover:bg-[#262930] text-white';

  const singleEl = selectedElements.length === 1 ? selectedElements[0] : null;
  const hasGroup = selectedElements.some((el) => Boolean(el.groupId));

  // MULTI-ELEMENT PANEL
  if (selectedElements.length > 1) {
    return (
      <div className={cn('p-4 space-y-5 text-xs', surfaceBg)}>
        <div>
          <h3 className="text-xs font-bold uppercase tracking-wider">Multi-Selection ({selectedElements.length} layers)</h3>
          <p className={cn('text-[11px] mt-0.5', mutedText)}>
            Align, group, duplicate, or remove selected elements together.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={onGroupSelection}
            className={cn('px-3 py-2 rounded-xl border font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer', subtleBg, borderCol)}
          >
            <Group className="w-3.5 h-3.5 text-[#FF9B35]" />
            <span>Group</span>
          </button>
          <button
            type="button"
            disabled={!hasGroup}
            onClick={onUngroupSelection}
            className={cn('px-3 py-2 rounded-xl border font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-40', subtleBg, borderCol)}
          >
            <Ungroup className="w-3.5 h-3.5" />
            <span>Ungroup</span>
          </button>
        </div>

        <div className="space-y-2">
          <span className={cn('text-[11px] font-bold uppercase tracking-wider block', mutedText)}>
            Align to Canvas
          </span>
          <div className="grid grid-cols-3 gap-1.5">
            {[
              { id: 'left', label: 'Left' },
              { id: 'center_x', label: 'Center H' },
              { id: 'right', label: 'Right' },
              { id: 'top', label: 'Top' },
              { id: 'center_y', label: 'Middle V' },
              { id: 'bottom', label: 'Bottom' },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onAlignSelection(item.id as any)}
                className={cn('px-2 py-1.5 rounded-lg border text-[11px] font-semibold cursor-pointer', subtleBg, borderCol)}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        <div className={cn('pt-3 border-t grid grid-cols-2 gap-2', borderCol)}>
          <button
            type="button"
            onClick={onDuplicateSelection}
            className={cn('px-3 py-2 rounded-xl border font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer', subtleBg, borderCol)}
          >
            <Copy className="w-3.5 h-3.5" />
            <span>Duplicate</span>
          </button>
          <button
            type="button"
            onClick={onDeleteSelection}
            className="px-3 py-2 rounded-xl bg-rose-500/10 text-rose-500 border border-rose-500/30 font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Delete</span>
          </button>
        </div>
      </div>
    );
  }

  // NO ELEMENT SELECTED -> CANVAS & BACKGROUND PROPERTIES
  if (!singleEl) {
    return (
      <div className={cn('p-4 space-y-5 text-xs', surfaceBg)}>
        <div>
          <h3 className="text-xs font-bold uppercase tracking-wider">Canvas &amp; Background</h3>
          <p className={cn('text-[11px] mt-0.5 font-mono tabular-nums', mutedText)}>
            {doc.width} × {doc.height} px · {doc.formatLabel}
          </p>
        </div>

        {/* Dimensions Resize */}
        <div className="space-y-1.5">
          <label className={cn('text-[11px] font-semibold block', mutedText)}>
            Resize Canvas Format
          </label>
          <select
            value={doc.formatId}
            onChange={(e) => {
              const preset = CANVAS_FORMAT_PRESETS.find((p) => p.id === e.target.value);
              if (preset && preset.id !== 'custom') {
                onResizeCanvas(preset.width, preset.height, preset.id, preset.label);
              }
            }}
            className={cn('w-full rounded-xl border px-3 py-2 text-xs font-semibold', subtleBg, borderCol)}
          >
            {CANVAS_FORMAT_PRESETS.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label} ({p.width} × {p.height})
              </option>
            ))}
          </select>
        </div>

        {/* Background Mode Tabs */}
        <div className="space-y-2.5">
          <label className={cn('text-[11px] font-semibold block', mutedText)}>Background Type</label>
          <div className={cn('grid grid-cols-3 p-1 rounded-xl border gap-1', subtleBg, borderCol)}>
            {(['solid', 'gradient', 'image'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => onUpdateBackground({ mode }, true)}
                className={cn(
                  'py-1.5 rounded-lg text-xs font-semibold capitalize cursor-pointer transition-colors',
                  doc.background.mode === mode ? primaryBtn : mutedText
                )}
              >
                {mode}
              </button>
            ))}
          </div>
        </div>

        {doc.background.mode === 'solid' && (
          <div className="space-y-3">
            <ColorField
              label="Solid Background Color"
              value={doc.background.color}
              recentColors={doc.recentColors}
              isDark={isDark}
              onChange={(hex) => {
                onRecordColor(hex);
                onUpdateBackground({ color: hex }, true);
              }}
            />
            <div>
              <div className="flex justify-between text-[11px] mb-1">
                <span className={mutedText}>Background Opacity</span>
                <span className="font-mono tabular-nums">{Math.round((doc.background.opacity ?? 1) * 100)}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={Math.round((doc.background.opacity ?? 1) * 100)}
                onChange={(e) => onUpdateBackground({ opacity: Number(e.target.value) / 100 })}
                className="w-full accent-[#FF9B35] cursor-pointer"
              />
            </div>
          </div>
        )}

        {doc.background.mode === 'gradient' && (
          <div className="space-y-3">
            <div className="grid grid-cols-3 gap-1.5">
              {CANVAS_GRADIENT_PRESETS.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() =>
                    onUpdateBackground(
                      { gradientStart: g.start, gradientEnd: g.end, gradientAngle: g.angle },
                      true
                    )
                  }
                  className={cn('h-9 rounded-xl border cursor-pointer transition-transform hover:scale-105', borderCol)}
                  style={{ background: `linear-gradient(${g.angle}deg, ${g.start}, ${g.end})` }}
                  title={g.label}
                />
              ))}
            </div>
            <ColorField
              label="Gradient Start"
              value={doc.background.gradientStart}
              recentColors={doc.recentColors}
              isDark={isDark}
              onChange={(hex) => {
                onRecordColor(hex);
                onUpdateBackground({ gradientStart: hex }, true);
              }}
            />
            <ColorField
              label="Gradient End"
              value={doc.background.gradientEnd}
              recentColors={doc.recentColors}
              isDark={isDark}
              onChange={(hex) => {
                onRecordColor(hex);
                onUpdateBackground({ gradientEnd: hex }, true);
              }}
            />
            <div>
              <div className="flex justify-between text-[11px] mb-1">
                <span className={mutedText}>Gradient Angle</span>
                <span className="font-mono tabular-nums">{doc.background.gradientAngle}°</span>
              </div>
              <input
                type="range"
                min={0}
                max={360}
                value={doc.background.gradientAngle}
                onChange={(e) => onUpdateBackground({ gradientAngle: Number(e.target.value) })}
                className="w-full accent-[#FF9B35] cursor-pointer"
              />
            </div>
          </div>
        )}

        {doc.background.mode === 'image' && (
          <div className="space-y-3">
            <div>
              <div className="flex justify-between text-[11px] mb-1">
                <span className={mutedText}>Backdrop Image Opacity</span>
                <span className="font-mono tabular-nums">{Math.round((doc.background.imageOpacity ?? 1) * 100)}%</span>
              </div>
              <input
                type="range"
                min={10}
                max={100}
                value={Math.round((doc.background.imageOpacity ?? 1) * 100)}
                onChange={(e) => onUpdateBackground({ imageOpacity: Number(e.target.value) / 100 })}
                className="w-full accent-[#FF9B35] cursor-pointer"
              />
            </div>
            <div>
              <div className="flex justify-between text-[11px] mb-1">
                <span className={mutedText}>Backdrop Blur</span>
                <span className="font-mono tabular-nums">{doc.background.blur || 0}px</span>
              </div>
              <input
                type="range"
                min={0}
                max={24}
                value={doc.background.blur || 0}
                onChange={(e) => onUpdateBackground({ blur: Number(e.target.value) })}
                className="w-full accent-[#FF9B35] cursor-pointer"
              />
            </div>
          </div>
        )}

        {/* Overlays & Textures */}
        <div className={cn('pt-3 border-t space-y-3', borderCol)}>
          <h4 className="text-[11px] font-bold uppercase tracking-wider">Overlay &amp; Texture</h4>
          <ColorField
            label="Overlay Tint Color"
            value={doc.background.overlayColor}
            recentColors={doc.recentColors}
            isDark={isDark}
            onChange={(hex) => {
              onRecordColor(hex);
              onUpdateBackground({ overlayColor: hex, overlayGradient: '' }, true);
            }}
          />
          <div>
            <div className="flex justify-between text-[11px] mb-1">
              <span className={mutedText}>Overlay Opacity</span>
              <span className="font-mono tabular-nums">{Math.round((doc.background.overlayOpacity ?? 0) * 100)}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={95}
              value={Math.round((doc.background.overlayOpacity ?? 0) * 100)}
              onChange={(e) => onUpdateBackground({ overlayOpacity: Number(e.target.value) / 100 })}
              className="w-full accent-[#FF9B35] cursor-pointer"
            />
          </div>

          <div className="space-y-1.5">
            <label className={cn('text-[11px] font-semibold block', mutedText)}>Surface Texture</label>
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  { id: 'none', label: 'None' },
                  { id: 'dots', label: 'Dots' },
                  { id: 'grid', label: 'Grid' },
                  { id: 'diagonal', label: 'Lines' },
                  { id: 'paper', label: 'Grain' },
                ] as Array<{ id: CanvasTextureKind; label: string }>
              ).map((tex) => (
                <button
                  key={tex.id}
                  type="button"
                  onClick={() => onUpdateBackground({ texture: tex.id }, true)}
                  className={cn(
                    'py-1.5 rounded-lg border text-[11px] font-semibold cursor-pointer',
                    doc.background.texture === tex.id ? primaryBtn : cn(subtleBg, borderCol, mutedText)
                  )}
                >
                  {tex.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // SHARED ELEMENT TRANSFORM & LAYER CONTROLS BLOCK
  const renderSharedTransformAndLayers = () => (
    <div className={cn('pt-3 border-t space-y-3', borderCol)}>
      <div className="flex items-center justify-between gap-2">
        <span className={cn('text-[11px] font-bold uppercase tracking-wider', mutedText)}>
          Position &amp; Layer Order
        </span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => onUpdateElement(singleEl.id, { locked: !singleEl.locked }, true)}
            className={cn('p-1.5 rounded-lg border cursor-pointer', subtleBg, borderCol)}
            title={singleEl.locked ? 'Unlock element' : 'Lock element'}
          >
            {singleEl.locked ? <Lock className="w-3.5 h-3.5 text-[#FF9B35]" /> : <Unlock className="w-3.5 h-3.5" />}
          </button>
          <button
            type="button"
            onClick={onDuplicateSelection}
            className={cn('p-1.5 rounded-lg border cursor-pointer', subtleBg, borderCol)}
            title="Duplicate (Ctrl/Cmd+D)"
          >
            <Copy className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onDeleteSelection}
            className="p-1.5 rounded-lg border border-rose-500/30 bg-rose-500/10 text-rose-500 cursor-pointer"
            title="Delete (Del)"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Z-Order Controls */}
      <div className="grid grid-cols-4 gap-1.5">
        <button
          type="button"
          onClick={() => onLayerAction(singleEl.id, 'front')}
          className={cn('py-1.5 rounded-lg border flex flex-col items-center gap-0.5 text-[10px] font-semibold cursor-pointer', subtleBg, borderCol)}
          title="Bring to Front"
        >
          <ArrowUpToLine className="w-3.5 h-3.5" /> Front
        </button>
        <button
          type="button"
          onClick={() => onLayerAction(singleEl.id, 'forward')}
          className={cn('py-1.5 rounded-lg border flex flex-col items-center gap-0.5 text-[10px] font-semibold cursor-pointer', subtleBg, borderCol)}
          title="Bring Forward"
        >
          <ArrowUp className="w-3.5 h-3.5" /> Up
        </button>
        <button
          type="button"
          onClick={() => onLayerAction(singleEl.id, 'backward')}
          className={cn('py-1.5 rounded-lg border flex flex-col items-center gap-0.5 text-[10px] font-semibold cursor-pointer', subtleBg, borderCol)}
          title="Send Backward"
        >
          <ArrowDown className="w-3.5 h-3.5" /> Down
        </button>
        <button
          type="button"
          onClick={() => onLayerAction(singleEl.id, 'back')}
          className={cn('py-1.5 rounded-lg border flex flex-col items-center gap-0.5 text-[10px] font-semibold cursor-pointer', subtleBg, borderCol)}
          title="Send to Back"
        >
          <ArrowDownToLine className="w-3.5 h-3.5" /> Back
        </button>
      </div>

      {/* Align Element to Canvas */}
      <div className="grid grid-cols-3 gap-1.5">
        {[
          { id: 'left', label: 'Left' },
          { id: 'center_x', label: 'Center' },
          { id: 'right', label: 'Right' },
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => onAlignSelection(item.id as any)}
            className={cn('py-1 rounded-lg border text-[11px] font-semibold cursor-pointer', subtleBg, borderCol)}
          >
            Align {item.label}
          </button>
        ))}
      </div>

      {/* Numeric Geometry */}
      <div className="grid grid-cols-2 gap-2">
        {[
          { key: 'x', label: 'X' },
          { key: 'y', label: 'Y' },
          { key: 'width', label: 'Width' },
          { key: 'height', label: 'Height' },
        ].map((f) => (
          <div key={f.key}>
            <label className={cn('text-[10px] font-semibold block mb-0.5', mutedText)}>{f.label}</label>
            <input
              type="number"
              value={Math.round((singleEl as any)[f.key])}
              onChange={(e) =>
                onUpdateElement(
                  singleEl.id,
                  {
                    [f.key]:
                      f.key === 'width' || f.key === 'height'
                        ? Math.max(16, Number(e.target.value) || 16)
                        : Number(e.target.value) || 0,
                  } as any,
                  true
                )
              }
              className={cn('w-full rounded-lg border px-2 py-1 text-xs font-mono tabular-nums', subtleBg, borderCol)}
            />
          </div>
        ))}
      </div>

      {/* Rotation & Opacity */}
      <div>
        <div className="flex justify-between text-[11px] mb-1">
          <span className={mutedText}>Rotation</span>
          <span className="font-mono tabular-nums">{Math.round(singleEl.rotation || 0)}°</span>
        </div>
        <input
          type="range"
          min={-180}
          max={180}
          value={Math.round(singleEl.rotation || 0)}
          onChange={(e) => onUpdateElement(singleEl.id, { rotation: Number(e.target.value) })}
          className="w-full accent-[#FF9B35] cursor-pointer"
        />
      </div>

      <div>
        <div className="flex justify-between text-[11px] mb-1">
          <span className={mutedText}>Opacity</span>
          <span className="font-mono tabular-nums">{Math.round((singleEl.opacity ?? 1) * 100)}%</span>
        </div>
        <input
          type="range"
          min={5}
          max={100}
          value={Math.round((singleEl.opacity ?? 1) * 100)}
          onChange={(e) => onUpdateElement(singleEl.id, { opacity: Number(e.target.value) / 100 })}
          className="w-full accent-[#FF9B35] cursor-pointer"
        />
      </div>

      {/* Shadow Toggle */}
      <div className={cn('p-2.5 rounded-xl border space-y-2', subtleBg, borderCol)}>
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-semibold">Drop Shadow</span>
          <button
            type="button"
            onClick={() =>
              onUpdateElement(
                singleEl.id,
                { shadow: { ...singleEl.shadow, enabled: !singleEl.shadow?.enabled } },
                true
              )
            }
            className={cn(
              'px-2.5 py-0.5 rounded text-[10px] font-bold cursor-pointer',
              singleEl.shadow?.enabled ? 'bg-[#FF9B35] text-white' : cn(surfaceBg, borderCol, 'border', mutedText)
            )}
          >
            {singleEl.shadow?.enabled ? 'On' : 'Off'}
          </button>
        </div>
        {singleEl.shadow?.enabled && (
          <div className="space-y-2">
            <div>
              <div className="flex justify-between text-[10px] mb-0.5">
                <span className={mutedText}>Shadow Blur</span>
                <span className="font-mono tabular-nums">{singleEl.shadow.blur}px</span>
              </div>
              <input
                type="range"
                min={0}
                max={48}
                value={singleEl.shadow.blur}
                onChange={(e) =>
                  onUpdateElement(singleEl.id, {
                    shadow: { ...singleEl.shadow, blur: Number(e.target.value) },
                  })
                }
                className="w-full accent-[#FF9B35] cursor-pointer"
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );

  // TEXT PROPERTIES
  if (singleEl.type === 'text') {
    const el = singleEl as TextCanvasElement;
    return (
      <div className={cn('p-4 space-y-4 text-xs', surfaceBg)}>
        <div>
          <h3 className="text-xs font-bold uppercase tracking-wider">Text Properties</h3>
          <p className={cn('text-[11px] mt-0.5 truncate', mutedText)}>{el.name}</p>
        </div>

        <textarea
          rows={3}
          value={el.text}
          onChange={(e) => onUpdateElement(el.id, { text: e.target.value })}
          className={cn('w-full rounded-xl border p-2.5 text-xs leading-relaxed focus:outline-none focus:border-[#FF9B35]', subtleBg, borderCol)}
        />

        {/* Font Family */}
        <div className="space-y-1">
          <label className={cn('text-[11px] font-semibold block', mutedText)}>Font Family</label>
          <select
            value={el.fontFamily}
            onChange={(e) => onUpdateElement(el.id, { fontFamily: e.target.value }, true)}
            className={cn('w-full rounded-xl border px-3 py-2 text-xs font-semibold', subtleBg, borderCol)}
          >
            {CANVAS_FONTS.map((f) => (
              <option key={f.label} value={f.value} style={{ fontFamily: f.value }}>
                {f.label} · {f.category}
              </option>
            ))}
          </select>
        </div>

        {/* Size & Style Formatting */}
        <div className="grid grid-cols-2 gap-2 items-end">
          <div>
            <label className={cn('text-[11px] font-semibold block mb-1', mutedText)}>Size (px)</label>
            <input
              type="number"
              min={8}
              max={320}
              value={Math.round(el.fontSize)}
              onChange={(e) => onUpdateElement(el.id, { fontSize: Math.max(8, Number(e.target.value) || 12) }, true)}
              className={cn('w-full rounded-xl border px-2.5 py-1.5 text-xs font-mono tabular-nums', subtleBg, borderCol)}
            />
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => onUpdateElement(el.id, { fontWeight: el.fontWeight >= 700 ? 400 : 800 }, true)}
              className={cn('flex-1 py-2 rounded-lg border flex justify-center cursor-pointer', el.fontWeight >= 700 ? primaryBtn : cn(subtleBg, borderCol))}
              title="Bold"
            >
              <Bold className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onUpdateElement(el.id, { fontStyle: el.fontStyle === 'italic' ? 'normal' : 'italic' }, true)}
              className={cn('flex-1 py-2 rounded-lg border flex justify-center cursor-pointer', el.fontStyle === 'italic' ? primaryBtn : cn(subtleBg, borderCol))}
              title="Italic"
            >
              <Italic className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onUpdateElement(el.id, { textDecoration: el.textDecoration === 'underline' ? 'none' : 'underline' }, true)}
              className={cn('flex-1 py-2 rounded-lg border flex justify-center cursor-pointer', el.textDecoration === 'underline' ? primaryBtn : cn(subtleBg, borderCol))}
              title="Underline"
            >
              <Underline className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Text Alignment */}
        <div className={cn('grid grid-cols-3 p-1 rounded-xl border gap-1', subtleBg, borderCol)}>
          {(
            [
              { align: 'left', icon: AlignLeft },
              { align: 'center', icon: AlignCenter },
              { align: 'right', icon: AlignRight },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.align}
                type="button"
                onClick={() => onUpdateElement(el.id, { textAlign: item.align }, true)}
                className={cn(
                  'py-1.5 rounded-lg flex justify-center cursor-pointer',
                  el.textAlign === item.align ? primaryBtn : mutedText
                )}
              >
                <Icon className="w-3.5 h-3.5" />
              </button>
            );
          })}
        </div>

        {/* Letter Spacing & Line Height */}
        <div className="space-y-2.5">
          <div>
            <div className="flex justify-between text-[11px] mb-1">
              <span className={mutedText}>Letter Spacing</span>
              <span className="font-mono tabular-nums">{el.letterSpacing}px</span>
            </div>
            <input
              type="range"
              min={-4}
              max={20}
              step={0.5}
              value={el.letterSpacing}
              onChange={(e) => onUpdateElement(el.id, { letterSpacing: Number(e.target.value) })}
              className="w-full accent-[#FF9B35] cursor-pointer"
            />
          </div>
          <div>
            <div className="flex justify-between text-[11px] mb-1">
              <span className={mutedText}>Line Height</span>
              <span className="font-mono tabular-nums">{el.lineHeight.toFixed(2)}</span>
            </div>
            <input
              type="range"
              min={0.85}
              max={2.4}
              step={0.05}
              value={el.lineHeight}
              onChange={(e) => onUpdateElement(el.id, { lineHeight: Number(e.target.value) })}
              className="w-full accent-[#FF9B35] cursor-pointer"
            />
          </div>
        </div>

        <ColorField
          label="Text Color"
          value={el.color}
          recentColors={doc.recentColors}
          isDark={isDark}
          onChange={(hex) => {
            onRecordColor(hex);
            onUpdateElement(el.id, { color: hex }, true);
          }}
        />

        <ColorField
          label="Text Highlight / Pill Background"
          value={el.backgroundColor || 'transparent'}
          recentColors={doc.recentColors}
          isDark={isDark}
          allowTransparent
          onChange={(hex) => {
            if (hex !== 'transparent') onRecordColor(hex);
            onUpdateElement(
              el.id,
              {
                backgroundColor: hex,
                backgroundPadding: hex === 'transparent' ? 0 : Math.max(10, el.backgroundPadding || 12),
              },
              true
            );
          }}
        />

        {el.backgroundColor !== 'transparent' && (
          <div className="grid grid-cols-2 gap-2">
            <div>
              <span className={cn('text-[10px] block mb-0.5', mutedText)}>Pad ({el.backgroundPadding}px)</span>
              <input
                type="range"
                min={0}
                max={48}
                value={el.backgroundPadding}
                onChange={(e) => onUpdateElement(el.id, { backgroundPadding: Number(e.target.value) })}
                className="w-full accent-[#FF9B35] cursor-pointer"
              />
            </div>
            <div>
              <span className={cn('text-[10px] block mb-0.5', mutedText)}>Radius ({el.borderRadius}px)</span>
              <input
                type="range"
                min={0}
                max={64}
                value={el.borderRadius}
                onChange={(e) => onUpdateElement(el.id, { borderRadius: Number(e.target.value) })}
                className="w-full accent-[#FF9B35] cursor-pointer"
              />
            </div>
          </div>
        )}

        {renderSharedTransformAndLayers()}
      </div>
    );
  }

  // IMAGE PROPERTIES
  if (singleEl.type === 'image') {
    const el = singleEl as ImageCanvasElement;
    return (
      <div className={cn('p-4 space-y-4 text-xs', surfaceBg)}>
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider">Image Controls</h3>
            <p className={cn('text-[11px] truncate', mutedText)}>{el.name}</p>
          </div>
          <button
            type="button"
            onClick={onTriggerImageReplace}
            className={cn('px-3 py-1.5 rounded-lg font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer', primaryBtn)}
          >
            <ImagePlus className="w-3.5 h-3.5" /> Replace
          </button>
        </div>

        {/* Flip & Fit */}
        <div className="grid grid-cols-3 gap-1.5">
          <button
            type="button"
            onClick={() => onUpdateElement(el.id, { flipX: !el.flipX }, true)}
            className={cn('py-1.5 rounded-lg border font-semibold inline-flex items-center justify-center gap-1 cursor-pointer', el.flipX ? primaryBtn : cn(subtleBg, borderCol))}
          >
            <FlipHorizontal className="w-3.5 h-3.5" /> Flip H
          </button>
          <button
            type="button"
            onClick={() => onUpdateElement(el.id, { flipY: !el.flipY }, true)}
            className={cn('py-1.5 rounded-lg border font-semibold inline-flex items-center justify-center gap-1 cursor-pointer', el.flipY ? primaryBtn : cn(subtleBg, borderCol))}
          >
            <FlipVertical className="w-3.5 h-3.5" /> Flip V
          </button>
          <button
            type="button"
            onClick={() =>
              onUpdateElement(el.id, { objectFit: el.objectFit === 'cover' ? 'contain' : 'cover' }, true)
            }
            className={cn('py-1.5 rounded-lg border font-semibold capitalize cursor-pointer', subtleBg, borderCol)}
          >
            {el.objectFit}
          </button>
        </div>

        {/* Crop & Pan */}
        <div className={cn('p-3 rounded-xl border space-y-2', subtleBg, borderCol)}>
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold">Crop &amp; Focal Zoom</span>
            <button
              type="button"
              onClick={() => onUpdateElement(el.id, { cropZoom: 1, cropX: 0, cropY: 0 }, true)}
              className={cn('text-[10px] font-semibold inline-flex items-center gap-1 cursor-pointer', mutedText)}
            >
              <RotateCcw className="w-3 h-3" /> Reset
            </button>
          </div>
          <div>
            <div className="flex justify-between text-[10px]">
              <span className={mutedText}>Zoom</span>
              <span className="font-mono tabular-nums">{el.cropZoom.toFixed(2)}x</span>
            </div>
            <input
              type="range"
              min={1}
              max={2.4}
              step={0.05}
              value={el.cropZoom}
              onChange={(e) => onUpdateElement(el.id, { cropZoom: Number(e.target.value) })}
              className="w-full accent-[#FF9B35] cursor-pointer"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <span className={cn('text-[10px] block', mutedText)}>Pan X ({el.cropX}%)</span>
              <input
                type="range"
                min={-35}
                max={35}
                value={el.cropX}
                onChange={(e) => onUpdateElement(el.id, { cropX: Number(e.target.value) })}
                className="w-full accent-[#FF9B35] cursor-pointer"
              />
            </div>
            <div>
              <span className={cn('text-[10px] block', mutedText)}>Pan Y ({el.cropY}%)</span>
              <input
                type="range"
                min={-35}
                max={35}
                value={el.cropY}
                onChange={(e) => onUpdateElement(el.id, { cropY: Number(e.target.value) })}
                className="w-full accent-[#FF9B35] cursor-pointer"
              />
            </div>
          </div>
        </div>

        {/* Rounded Corners & Borders */}
        <div className="space-y-2">
          <div>
            <div className="flex justify-between text-[11px] mb-1">
              <span className={mutedText}>Corner Radius</span>
              <span className="font-mono tabular-nums">{el.borderRadius}px</span>
            </div>
            <input
              type="range"
              min={0}
              max={200}
              value={el.borderRadius}
              onChange={(e) => onUpdateElement(el.id, { borderRadius: Number(e.target.value) })}
              className="w-full accent-[#FF9B35] cursor-pointer"
            />
          </div>
          <div>
            <div className="flex justify-between text-[11px] mb-1">
              <span className={mutedText}>Border Width</span>
              <span className="font-mono tabular-nums">{el.borderWidth}px</span>
            </div>
            <input
              type="range"
              min={0}
              max={24}
              value={el.borderWidth}
              onChange={(e) => onUpdateElement(el.id, { borderWidth: Number(e.target.value) })}
              className="w-full accent-[#FF9B35] cursor-pointer"
            />
          </div>
          {el.borderWidth > 0 && (
            <ColorField
              label="Border Color"
              value={el.borderColor}
              recentColors={doc.recentColors}
              isDark={isDark}
              onChange={(hex) => {
                onRecordColor(hex);
                onUpdateElement(el.id, { borderColor: hex }, true);
              }}
            />
          )}
        </div>

        {/* Filters & Color Grading */}
        <div className={cn('pt-2 border-t space-y-2', borderCol)}>
          <span className={cn('text-[11px] font-bold uppercase tracking-wider block', mutedText)}>
            Image Filters
          </span>
          <div className="grid grid-cols-3 gap-1.5">
            {(Object.keys(IMAGE_FILTER_PRESETS) as CanvasImageFilterPreset[]).map((key) => {
              const preset = IMAGE_FILTER_PRESETS[key];
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() =>
                    onUpdateElement(
                      el.id,
                      {
                        filterPreset: key,
                        filterBrightness: preset.brightness,
                        filterContrast: preset.contrast,
                        filterSaturate: preset.saturate,
                        filterGrayscale: preset.grayscale,
                        filterSepia: preset.sepia,
                      },
                      true
                    )
                  }
                  className={cn(
                    'py-1.5 px-1 rounded-lg border text-[10px] font-semibold truncate cursor-pointer',
                    el.filterPreset === key ? primaryBtn : cn(subtleBg, borderCol, mutedText)
                  )}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>
          <div className="space-y-1.5">
            <div>
              <div className="flex justify-between text-[10px]">
                <span className={mutedText}>Brightness</span>
                <span className="font-mono tabular-nums">{el.filterBrightness}%</span>
              </div>
              <input
                type="range"
                min={50}
                max={160}
                value={el.filterBrightness}
                onChange={(e) => onUpdateElement(el.id, { filterBrightness: Number(e.target.value) })}
                className="w-full accent-[#FF9B35] cursor-pointer"
              />
            </div>
            <div>
              <div className="flex justify-between text-[10px]">
                <span className={mutedText}>Contrast</span>
                <span className="font-mono tabular-nums">{el.filterContrast}%</span>
              </div>
              <input
                type="range"
                min={50}
                max={160}
                value={el.filterContrast}
                onChange={(e) => onUpdateElement(el.id, { filterContrast: Number(e.target.value) })}
                className="w-full accent-[#FF9B35] cursor-pointer"
              />
            </div>
            <div>
              <div className="flex justify-between text-[10px]">
                <span className={mutedText}>Blur Effect</span>
                <span className="font-mono tabular-nums">{el.blur || 0}px</span>
              </div>
              <input
                type="range"
                min={0}
                max={20}
                value={el.blur || 0}
                onChange={(e) => onUpdateElement(el.id, { blur: Number(e.target.value) })}
                className="w-full accent-[#FF9B35] cursor-pointer"
              />
            </div>
          </div>
        </div>

        {renderSharedTransformAndLayers()}
      </div>
    );
  }

  // SHAPE PROPERTIES
  const el = singleEl as ShapeCanvasElement;
  return (
    <div className={cn('p-4 space-y-4 text-xs', surfaceBg)}>
      <div>
        <h3 className="text-xs font-bold uppercase tracking-wider">Shape Properties</h3>
        <p className={cn('text-[11px] truncate', mutedText)}>{el.name}</p>
      </div>

      <div className="space-y-1">
        <label className={cn('text-[11px] font-semibold block', mutedText)}>Shape Geometry</label>
        <select
          value={el.shapeKind}
          onChange={(e) => onUpdateElement(el.id, { shapeKind: e.target.value as CanvasShapeKind }, true)}
          className={cn('w-full rounded-xl border px-3 py-2 text-xs font-semibold capitalize', subtleBg, borderCol)}
        >
          {[
            'rectangle',
            'square',
            'circle',
            'rounded_pill',
            'triangle',
            'polygon_hex',
            'star',
            'line',
            'arrow',
            'badge_ribbon',
            'frame_outline',
          ].map((k) => (
            <option key={k} value={k}>
              {k.replace(/_/g, ' ')}
            </option>
          ))}
        </select>
      </div>

      <ColorField
        label="Fill Color"
        value={el.fillColor}
        recentColors={doc.recentColors}
        isDark={isDark}
        allowTransparent
        onChange={(hex) => {
          if (hex !== 'transparent') onRecordColor(hex);
          onUpdateElement(el.id, { fillColor: hex }, true);
        }}
      />

      <ColorField
        label="Border / Stroke Color"
        value={el.strokeColor}
        recentColors={doc.recentColors}
        isDark={isDark}
        onChange={(hex) => {
          onRecordColor(hex);
          onUpdateElement(el.id, { strokeColor: hex }, true);
        }}
      />

      <div className="space-y-2">
        <div>
          <div className="flex justify-between text-[11px] mb-1">
            <span className={mutedText}>Border Thickness</span>
            <span className="font-mono tabular-nums">{el.strokeWidth}px</span>
          </div>
          <input
            type="range"
            min={0}
            max={32}
            value={el.strokeWidth}
            onChange={(e) => onUpdateElement(el.id, { strokeWidth: Number(e.target.value) })}
            className="w-full accent-[#FF9B35] cursor-pointer"
          />
        </div>

        {(el.shapeKind === 'rectangle' || el.shapeKind === 'square' || el.shapeKind === 'frame_outline') && (
          <div>
            <div className="flex justify-between text-[11px] mb-1">
              <span className={mutedText}>Corner Radius</span>
              <span className="font-mono tabular-nums">{el.borderRadius}px</span>
            </div>
            <input
              type="range"
              min={0}
              max={180}
              value={el.borderRadius}
              onChange={(e) => onUpdateElement(el.id, { borderRadius: Number(e.target.value) })}
              className="w-full accent-[#FF9B35] cursor-pointer"
            />
          </div>
        )}

        <div>
          <div className="flex justify-between text-[11px] mb-1">
            <span className={mutedText}>Blur Effect</span>
            <span className="font-mono tabular-nums">{el.blur || 0}px</span>
          </div>
          <input
            type="range"
            min={0}
            max={24}
            value={el.blur || 0}
            onChange={(e) => onUpdateElement(el.id, { blur: Number(e.target.value) })}
            className="w-full accent-[#FF9B35] cursor-pointer"
          />
        </div>
      </div>

      {renderSharedTransformAndLayers()}
    </div>
  );
};

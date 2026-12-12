import React from 'react';
import { Lock, RotateCw } from 'lucide-react';
import {
  CanvasBackground,
  CanvasDocument,
  CanvasElement,
  ImageCanvasElement,
  ShapeCanvasElement,
  TextCanvasElement,
} from '../../../types/canvasEditor';

export type ResizeHandleDir = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w';

export interface AlignmentGuideLines {
  x?: number;
  y?: number;
}

interface CanvasStageRendererProps {
  doc: CanvasDocument;
  interactive?: boolean;
  selectedIds?: string[];
  editingTextId?: string | null;
  showGrid?: boolean;
  gridSize?: number;
  guides?: AlignmentGuideLines;
  zoom?: number;
  marqueeRect?: { x: number; y: number; width: number; height: number } | null;
  stageRef?: React.Ref<HTMLDivElement>;
  onBackgroundPointerDown?: (e: React.PointerEvent<HTMLDivElement>) => void;
  onElementPointerDown?: (e: React.PointerEvent<HTMLDivElement>, el: CanvasElement) => void;
  onElementDoubleClick?: (e: React.MouseEvent<HTMLDivElement>, el: CanvasElement) => void;
  onResizePointerDown?: (e: React.PointerEvent<HTMLButtonElement>, el: CanvasElement, dir: ResizeHandleDir) => void;
  onRotatePointerDown?: (e: React.PointerEvent<HTMLButtonElement>, el: CanvasElement) => void;
  onInlineTextChange?: (id: string, nextText: string) => void;
  onInlineTextBlur?: () => void;
}

function getBackgroundBaseStyle(bg: CanvasBackground): React.CSSProperties {
  if (bg.mode === 'gradient') {
    return {
      background: `linear-gradient(${bg.gradientAngle}deg, ${bg.gradientStart}, ${bg.gradientEnd})`,
      opacity: bg.opacity,
    };
  }
  return {
    backgroundColor: bg.color || '#FFFFFF',
    opacity: bg.opacity,
  };
}

function getTextureStyle(bg: CanvasBackground): React.CSSProperties | null {
  if (!bg.texture || bg.texture === 'none') return null;
  if (bg.texture === 'dots') {
    return {
      backgroundImage: 'radial-gradient(rgba(148,163,184,0.28) 1.5px, transparent 1.5px)',
      backgroundSize: '24px 24px',
    };
  }
  if (bg.texture === 'grid') {
    return {
      backgroundImage:
        'linear-gradient(rgba(148,163,184,0.18) 1px, transparent 1px), linear-gradient(90deg, rgba(148,163,184,0.18) 1px, transparent 1px)',
      backgroundSize: '32px 32px',
    };
  }
  if (bg.texture === 'diagonal') {
    return {
      backgroundImage:
        'repeating-linear-gradient(45deg, rgba(148,163,184,0.11) 0, rgba(148,163,184,0.11) 2px, transparent 2px, transparent 14px)',
    };
  }
  // paper subtle grain
  return {
    backgroundImage:
      'radial-gradient(rgba(15,23,42,0.06) 1px, transparent 0), radial-gradient(rgba(15,23,42,0.04) 1px, transparent 0)',
    backgroundSize: '18px 18px',
    backgroundPosition: '0 0, 9px 9px',
  };
}

const renderShapeSvg = (el: ShapeCanvasElement) => {
  const w = Math.max(4, el.width);
  const h = Math.max(4, el.height);
  const sw = Math.max(0, el.strokeWidth || 0);
  const stroke = sw > 0 ? el.strokeColor : 'none';
  const fill = el.fillColor === 'transparent' ? 'none' : el.fillColor;
  const fillOpacity = el.fillOpacity ?? 1;

  if (el.shapeKind === 'rectangle' || el.shapeKind === 'square' || el.shapeKind === 'rounded_pill' || el.shapeKind === 'frame_outline') {
    const rx = el.shapeKind === 'rounded_pill' ? Math.min(w, h) / 2 : el.borderRadius || 0;
    const isOutline = el.shapeKind === 'frame_outline';
    return (
      <div
        className="w-full h-full"
        style={{
          backgroundColor: isOutline ? 'transparent' : fill,
          opacity: isOutline ? 1 : fillOpacity,
          borderRadius: `${rx}px`,
          border: sw > 0 ? `${sw}px solid ${el.strokeColor}` : undefined,
        }}
      />
    );
  }

  if (el.shapeKind === 'circle') {
    return (
      <div
        className="w-full h-full rounded-full"
        style={{
          backgroundColor: fill,
          opacity: fillOpacity,
          border: sw > 0 ? `${sw}px solid ${el.strokeColor}` : undefined,
        }}
      />
    );
  }

  return (
    <svg
      width="100%"
      height="100%"
      viewBox={`0 0 ${w} ${h}`}
      preserveAspectRatio="none"
      className="overflow-visible block"
    >
      {el.shapeKind === 'triangle' && (
        <polygon
          points={`${w / 2},${sw} ${w - sw},${h - sw} ${sw},${h - sw}`}
          fill={fill}
          fillOpacity={fillOpacity}
          stroke={stroke}
          strokeWidth={sw}
          strokeLinejoin="round"
        />
      )}
      {el.shapeKind === 'polygon_hex' && (
        <polygon
          points={`${w * 0.25},${sw} ${w * 0.75},${sw} ${w - sw},${h * 0.5} ${w * 0.75},${h - sw} ${w * 0.25},${h - sw} ${sw},${h * 0.5}`}
          fill={fill}
          fillOpacity={fillOpacity}
          stroke={stroke}
          strokeWidth={sw}
          strokeLinejoin="round"
        />
      )}
      {el.shapeKind === 'star' && (() => {
        const cx = w / 2;
        const cy = h / 2;
        const outerR = Math.min(w, h) / 2 - sw;
        const innerR = outerR * 0.44;
        const pts: string[] = [];
        for (let i = 0; i < 10; i += 1) {
          const r = i % 2 === 0 ? outerR : innerR;
          const angle = (Math.PI / 5) * i - Math.PI / 2;
          pts.push(`${(cx + r * Math.cos(angle)).toFixed(1)},${(cy + r * Math.sin(angle)).toFixed(1)}`);
        }
        return (
          <polygon
            points={pts.join(' ')}
            fill={fill}
            fillOpacity={fillOpacity}
            stroke={stroke}
            strokeWidth={sw}
            strokeLinejoin="round"
          />
        );
      })()}
      {el.shapeKind === 'line' && (
        <line
          x1={0}
          y1={h / 2}
          x2={w}
          y2={h / 2}
          stroke={el.strokeColor || el.fillColor}
          strokeWidth={Math.max(2, sw || 6)}
          strokeLinecap="round"
        />
      )}
      {el.shapeKind === 'arrow' && (() => {
        const lineY = h / 2;
        const headW = Math.min(w * 0.35, Math.max(18, h * 0.7));
        const strokeCol = el.strokeColor || el.fillColor;
        const widthPx = Math.max(3, sw || 6);
        return (
          <g>
            <line
              x1={0}
              y1={lineY}
              x2={Math.max(4, w - headW * 0.6)}
              y2={lineY}
              stroke={strokeCol}
              strokeWidth={widthPx}
              strokeLinecap="round"
            />
            <polyline
              points={`${w - headW},${Math.max(2, lineY - headW * 0.55)} ${w - 2},${lineY} ${w - headW},${Math.min(h - 2, lineY + headW * 0.55)}`}
              fill="none"
              stroke={strokeCol}
              strokeWidth={widthPx}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </g>
        );
      })()}
      {el.shapeKind === 'badge_ribbon' && (
        <polygon
          points={`0,0 ${w},0 ${w * 0.92},${h * 0.5} ${w},${h} 0,${h} ${w * 0.08},${h * 0.5}`}
          fill={fill}
          fillOpacity={fillOpacity}
          stroke={stroke}
          strokeWidth={sw}
        />
      )}
    </svg>
  );
};

const renderImageInner = (el: ImageCanvasElement) => {
  const filterStr = [
    `brightness(${el.filterBrightness}%)`,
    `contrast(${el.filterContrast}%)`,
    `saturate(${el.filterSaturate}%)`,
    el.filterGrayscale > 0 ? `grayscale(${el.filterGrayscale}%)` : '',
    el.filterSepia > 0 ? `sepia(${el.filterSepia}%)` : '',
    el.blur && el.blur > 0 ? `blur(${el.blur}px)` : '',
  ]
    .filter(Boolean)
    .join(' ');

  const transformParts = [
    el.flipX ? 'scaleX(-1)' : '',
    el.flipY ? 'scaleY(-1)' : '',
    el.cropZoom !== 1 ? `scale(${el.cropZoom})` : '',
    el.cropX !== 0 || el.cropY !== 0 ? `translate(${el.cropX}%, ${el.cropY}%)` : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div
      className="w-full h-full overflow-hidden"
      style={{
        borderRadius: `${el.borderRadius}px`,
        border: el.borderWidth > 0 ? `${el.borderWidth}px solid ${el.borderColor}` : undefined,
      }}
    >
      {el.src ? (
        <img
          src={el.src}
          alt={el.name}
          referrerPolicy="no-referrer"
          draggable={false}
          className="w-full h-full select-none pointer-events-none"
          style={{
            objectFit: el.objectFit || 'cover',
            filter: filterStr || undefined,
            transform: transformParts || undefined,
            transformOrigin: 'center center',
          }}
        />
      ) : (
        <div className="w-full h-full bg-zinc-200 flex items-center justify-center text-xs text-zinc-500">
          Empty Image
        </div>
      )}
    </div>
  );
};

const renderTextInner = (
  el: TextCanvasElement,
  isEditing: boolean,
  onInlineTextChange?: (id: string, nextText: string) => void,
  onInlineTextBlur?: () => void
) => {
  const shadowVal = el.shadow?.enabled
    ? `${el.shadow.offsetX}px ${el.shadow.offsetY}px ${el.shadow.blur}px ${el.shadow.color}`
    : undefined;

  const sharedStyle: React.CSSProperties = {
    fontFamily: el.fontFamily,
    fontSize: `${el.fontSize}px`,
    fontWeight: el.fontWeight,
    fontStyle: el.fontStyle,
    textDecoration: el.textDecoration,
    textAlign: el.textAlign,
    color: el.color,
    letterSpacing: `${el.letterSpacing}px`,
    lineHeight: el.lineHeight,
    textShadow: shadowVal,
    backgroundColor: el.backgroundColor && el.backgroundColor !== 'transparent' ? el.backgroundColor : undefined,
    padding: el.backgroundPadding ? `${el.backgroundPadding}px` : undefined,
    borderRadius: el.borderRadius ? `${el.borderRadius}px` : undefined,
    whiteSpace: 'pre-wrap',
    wordBreak: 'break-word',
  };

  if (isEditing) {
    return (
      <textarea
        autoFocus
        value={el.text}
        onChange={(e) => onInlineTextChange?.(el.id, e.target.value)}
        onBlur={onInlineTextBlur}
        onPointerDown={(e) => e.stopPropagation()}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            onInlineTextBlur?.();
          }
          e.stopPropagation();
        }}
        className="w-full h-full resize-none bg-transparent outline-none ring-2 ring-[#FF9B35]/70"
        style={sharedStyle}
      />
    );
  }

  return (
    <div
      className="w-full h-full overflow-hidden flex flex-col justify-center"
      style={sharedStyle}
    >
      {el.text}
    </div>
  );
};

export const CanvasStageRenderer: React.FC<CanvasStageRendererProps> = ({
  doc,
  interactive = false,
  selectedIds = [],
  editingTextId = null,
  showGrid = false,
  gridSize = 40,
  guides = {},
  zoom = 1,
  marqueeRect = null,
  stageRef,
  onBackgroundPointerDown,
  onElementPointerDown,
  onElementDoubleClick,
  onResizePointerDown,
  onRotatePointerDown,
  onInlineTextChange,
  onInlineTextBlur,
}) => {
  const textureStyle = getTextureStyle(doc.background);
  const handleScale = interactive ? Math.max(0.8, 1 / Math.max(0.25, zoom)) : 1;

  return (
    <div
      ref={stageRef}
      onPointerDown={interactive ? onBackgroundPointerDown : undefined}
      style={{
        width: `${doc.width}px`,
        height: `${doc.height}px`,
        position: 'relative',
        overflow: 'hidden',
        userSelect: 'none',
      }}
      className={interactive ? 'shadow-2xl bg-white' : undefined}
    >
      {/* 1. Background Fill / Gradient */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={getBackgroundBaseStyle(doc.background)}
      />

      {/* 2. Background Image (if mode === image or imageUrl set) */}
      {doc.background.mode === 'image' && doc.background.imageUrl && (
        <img
          src={doc.background.imageUrl}
          alt="Canvas background"
          referrerPolicy="no-referrer"
          draggable={false}
          className="absolute inset-0 w-full h-full pointer-events-none"
          style={{
            objectFit: doc.background.imageFit || 'cover',
            opacity: doc.background.imageOpacity ?? 1,
            filter: doc.background.blur > 0 ? `blur(${doc.background.blur}px)` : undefined,
          }}
        />
      )}

      {/* 3. Background Color / Gradient Overlay */}
      {doc.background.overlayOpacity > 0 && (
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background: doc.background.overlayGradient || doc.background.overlayColor || '#090D16',
            opacity: doc.background.overlayOpacity,
          }}
        />
      )}

      {/* 4. Decorative Texture */}
      {textureStyle && (
        <div className="absolute inset-0 pointer-events-none" style={textureStyle} />
      )}

      {/* 5. Canvas Elements in Layer Order */}
      {doc.elements.map((el) => {
        if (el.hidden) return null;
        const isSelected = interactive && selectedIds.includes(el.id);
        const isEditing = interactive && editingTextId === el.id;

        const dropShadow =
          el.type !== 'text' && el.shadow?.enabled
            ? `drop-shadow(${el.shadow.offsetX}px ${el.shadow.offsetY}px ${el.shadow.blur}px ${el.shadow.color})`
            : undefined;

        const elementBlur =
          el.type !== 'image' && el.blur && el.blur > 0 ? `blur(${el.blur}px)` : undefined;

        const combinedFilter = [dropShadow, elementBlur].filter(Boolean).join(' ') || undefined;

        return (
          <div
            key={el.id}
            onPointerDown={interactive ? (e) => onElementPointerDown?.(e, el) : undefined}
            onDoubleClick={interactive ? (e) => onElementDoubleClick?.(e, el) : undefined}
            style={{
              position: 'absolute',
              left: `${el.x}px`,
              top: `${el.y}px`,
              width: `${el.width}px`,
              height: `${el.height}px`,
              transform: `rotate(${el.rotation || 0}deg)`,
              opacity: el.opacity ?? 1,
              filter: combinedFilter,
              cursor: !interactive ? 'default' : el.locked ? 'not-allowed' : isEditing ? 'text' : 'move',
            }}
            className={interactive ? 'group' : undefined}
          >
            {el.type === 'text' &&
              renderTextInner(el, isEditing, onInlineTextChange, onInlineTextBlur)}
            {el.type === 'image' && renderImageInner(el)}
            {el.type === 'shape' && renderShapeSvg(el)}

            {/* Hover / Selection Outline & Handles (Interactive Only) */}
            {interactive && (
              <div
                className="pointer-events-none absolute inset-0"
                style={{
                  border: isSelected
                    ? `${Math.max(1.5, 2 * handleScale)}px solid #FF9B35`
                    : '1px solid transparent',
                }}
              >
                {!isSelected && (
                  <div className="absolute inset-0 border border-[#FF9B35]/0 group-hover:border-[#FF9B35]/50 transition-colors" />
                )}

                {isSelected && el.locked && (
                  <div
                    className="absolute -top-7 left-0 bg-[#17191D] text-white px-2 py-0.5 rounded text-[11px] flex items-center gap-1"
                    style={{ transform: `scale(${handleScale})`, transformOrigin: 'bottom left' }}
                  >
                    <Lock className="w-3 h-3" /> Locked
                  </div>
                )}

                {isSelected && !el.locked && !isEditing && (
                  <>
                    {/* Resize Handles */}
                    {(
                      [
                        { dir: 'nw', left: '0%', top: '0%', cursor: 'nwse-resize' },
                        { dir: 'n', left: '50%', top: '0%', cursor: 'ns-resize' },
                        { dir: 'ne', left: '100%', top: '0%', cursor: 'nesw-resize' },
                        { dir: 'e', left: '100%', top: '50%', cursor: 'ew-resize' },
                        { dir: 'se', left: '100%', top: '100%', cursor: 'nwse-resize' },
                        { dir: 's', left: '50%', top: '100%', cursor: 'ns-resize' },
                        { dir: 'sw', left: '0%', top: '100%', cursor: 'nesw-resize' },
                        { dir: 'w', left: '0%', top: '50%', cursor: 'ew-resize' },
                      ] as const
                    ).map((h) => (
                      <button
                        key={h.dir}
                        type="button"
                        aria-label={`Resize ${h.dir}`}
                        onPointerDown={(e) => {
                          e.stopPropagation();
                          onResizePointerDown?.(e, el, h.dir);
                        }}
                        className="pointer-events-auto absolute bg-white border-2 border-[#FF9B35] rounded-full shadow"
                        style={{
                          width: `${12 * handleScale}px`,
                          height: `${12 * handleScale}px`,
                          left: h.left,
                          top: h.top,
                          transform: 'translate(-50%, -50%)',
                          cursor: h.cursor,
                        }}
                      />
                    ))}

                    {/* Rotation Handle */}
                    <div
                      className="absolute left-1/2 -translate-x-1/2 flex flex-col items-center pointer-events-none"
                      style={{ top: `${-36 * handleScale}px` }}
                    >
                      <button
                        type="button"
                        aria-label="Rotate element"
                        onPointerDown={(e) => {
                          e.stopPropagation();
                          onRotatePointerDown?.(e, el);
                        }}
                        className="pointer-events-auto bg-white text-[#17191D] border-2 border-[#FF9B35] rounded-full shadow flex items-center justify-center hover:bg-[#FF9B35] hover:text-white transition-colors"
                        style={{
                          width: `${24 * handleScale}px`,
                          height: `${24 * handleScale}px`,
                          cursor: 'grab',
                        }}
                      >
                        <RotateCw style={{ width: `${12 * handleScale}px`, height: `${12 * handleScale}px` }} />
                      </button>
                      <div
                        className="bg-[#FF9B35]"
                        style={{
                          width: `${Math.max(1.5, 2 * handleScale)}px`,
                          height: `${12 * handleScale}px`,
                        }}
                      />
                    </div>
                  </>
                )}
              </div>
            )}
          </div>
        );
      })}

      {/* 6. Interactive Grid Overlay */}
      {interactive && showGrid && (
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            backgroundImage: `linear-gradient(rgba(59,130,246,0.16) 1px, transparent 1px), linear-gradient(90deg, rgba(59,130,246,0.16) 1px, transparent 1px)`,
            backgroundSize: `${gridSize}px ${gridSize}px`,
          }}
        />
      )}

      {/* 7. Smart Alignment Guides */}
      {interactive && typeof guides.x === 'number' && (
        <div
          className="absolute top-0 bottom-0 pointer-events-none bg-[#FF9B35]"
          style={{
            left: `${guides.x}px`,
            width: `${Math.max(1.5, 2 * handleScale)}px`,
          }}
        />
      )}
      {interactive && typeof guides.y === 'number' && (
        <div
          className="absolute left-0 right-0 pointer-events-none bg-[#FF9B35]"
          style={{
            top: `${guides.y}px`,
            height: `${Math.max(1.5, 2 * handleScale)}px`,
          }}
        />
      )}

      {/* 8. Marquee Multi-Select Rectangle */}
      {interactive && marqueeRect && marqueeRect.width > 4 && marqueeRect.height > 4 && (
        <div
          className="absolute pointer-events-none border-2 border-[#FF9B35] bg-[#FF9B35]/12"
          style={{
            left: `${marqueeRect.x}px`,
            top: `${marqueeRect.y}px`,
            width: `${marqueeRect.width}px`,
            height: `${marqueeRect.height}px`,
          }}
        />
      )}
    </div>
  );
};

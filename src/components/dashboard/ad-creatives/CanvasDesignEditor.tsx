import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowUp,
  ArrowDown,
  Copy,
  Download,
  Eye,
  EyeOff,
  FileText,
  Grid,
  Image as ImageIcon,
  Layers,
  LayoutTemplate,
  Lock,
  Magnet,
  Maximize,
  Palette,
  Redo2,
  Save,
  Shapes,
  SlidersHorizontal,
  Trash2,
  Type,
  Undo2,
  Unlock,
  Upload,
  X,
  ZoomIn,
  ZoomOut,
  Check,
} from 'lucide-react';
import { toast } from 'react-toastify';
import { cn } from '../../../lib/utils';
import {
  CURATED_PHOTO_CATEGORIES,
  LOCAL_STOCK_GALLERY,
  sanitizeSafeImageUrl,
} from '../../../services/adCreativeService';
import {
  CANVAS_DESIGN_TEMPLATES,
  CANVAS_GRADIENT_PRESETS,
  createImageElement,
  createShapeElement,
  createTextElement,
  ensureCanvasGoogleFontsLoaded,
  exportCanvasDocumentNode,
  genCanvasId,
} from '../../../services/canvasEditorService';
import {
  CanvasBackground,
  CanvasDocument,
  CanvasElement,
  CanvasExportFormat,
  CanvasFormatPresetId,
  CanvasShapeKind,
  CanvasTextureKind,
} from '../../../types/canvasEditor';
import { CanvasPropertiesPanel } from './CanvasPropertiesPanel';
import { AlignmentGuideLines, CanvasStageRenderer, ResizeHandleDir } from './CanvasStageRenderer';

type SidebarTab = 'templates' | 'text' | 'elements' | 'uploads' | 'images' | 'backgrounds' | 'layers';

export interface CanvasLibraryImage {
  id: string;
  label: string;
  url: string;
  source: string;
}

interface CanvasDesignEditorProps {
  initialDoc: CanvasDocument;
  businessName: string;
  brandAccentColor?: string;
  availableImages: CanvasLibraryImage[];
  isDark?: boolean;
  onBack: () => void;
  onSaveDocument: (doc: CanvasDocument) => void;
}

export const CanvasDesignEditor: React.FC<CanvasDesignEditorProps> = ({
  initialDoc,
  businessName,
  brandAccentColor = '#FF9B35',
  availableImages,
  isDark = false,
  onBack,
  onSaveDocument,
}) => {
  const [doc, setDoc] = useState<CanvasDocument>(initialDoc);
  const [undoPast, setUndoPast] = useState<CanvasDocument[]>([]);
  const [redoFuture, setRedoFuture] = useState<CanvasDocument[]>([]);

  const [activeTab, setActiveTab] = useState<SidebarTab>('templates');
  const [showMobileDrawer, setShowMobileDrawer] = useState(false);
  const [showMobileInspector, setShowMobileInspector] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [editingTextId, setEditingTextId] = useState<string | null>(null);
  const [clipboardElements, setClipboardElements] = useState<CanvasElement[]>([]);
  const [uploadedSessionImages, setUploadedSessionImages] = useState<CanvasLibraryImage[]>([]);

  const [zoom, setZoom] = useState<number>(0.5);
  const [showGrid, setShowGrid] = useState<boolean>(false);
  const [snapEnabled, setSnapEnabled] = useState<boolean>(true);
  const [guides, setGuides] = useState<AlignmentGuideLines>({});
  const [marqueeRect, setMarqueeRect] = useState<{ x: number; y: number; width: number; height: number } | null>(null);

  const [showPreviewModal, setShowPreviewModal] = useState<boolean>(false);
  const [showExportMenu, setShowExportMenu] = useState<boolean>(false);
  const [exportQuality, setExportQuality] = useState<1 | 2 | 3>(2);
  const [jpgQuality, setJpgQuality] = useState<number>(0.94);
  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState<boolean>(false);

  const workspaceRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const exportStageRef = useRef<HTMLDivElement>(null);
  const uploadInputRef = useRef<HTMLInputElement>(null);
  const replaceInputRef = useRef<HTMLInputElement>(null);

  const docRef = useRef(doc);
  docRef.current = doc;
  const selectedIdsRef = useRef(selectedIds);
  selectedIdsRef.current = selectedIds;

  useEffect(() => {
    ensureCanvasGoogleFontsLoaded();
  }, []);

  const fitCanvasToViewport = useCallback(() => {
    const container = workspaceRef.current;
    if (!container) return;
    const availW = Math.max(280, container.clientWidth - 72);
    const availH = Math.max(240, container.clientHeight - 72);
    const fitScale = Math.min(availW / docRef.current.width, availH / docRef.current.height, 1.25);
    setZoom(Math.max(0.15, Number(fitScale.toFixed(2))));
  }, []);

  useEffect(() => {
    const timer = setTimeout(fitCanvasToViewport, 40);
    window.addEventListener('resize', fitCanvasToViewport);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('resize', fitCanvasToViewport);
    };
  }, [fitCanvasToViewport, doc.width, doc.height]);

  const commitDocUpdate = useCallback(
    (updater: (prev: CanvasDocument) => CanvasDocument, recordUndo = true) => {
      setDoc((prev) => {
        const next = updater(prev);
        if (recordUndo && next !== prev) {
          setUndoPast((past) => [...past.slice(-39), prev]);
          setRedoFuture([]);
        }
        setHasUnsavedChanges(true);
        return { ...next, updatedAt: new Date().toISOString() };
      });
    },
    []
  );

  const handleUndo = useCallback(() => {
    setUndoPast((past) => {
      if (past.length === 0) return past;
      const previous = past[past.length - 1];
      setRedoFuture((fut) => [docRef.current, ...fut.slice(0, 39)]);
      setDoc(previous);
      setSelectedIds([]);
      setEditingTextId(null);
      return past.slice(0, -1);
    });
  }, []);

  const handleRedo = useCallback(() => {
    setRedoFuture((fut) => {
      if (fut.length === 0) return fut;
      const [next, ...rest] = fut;
      setUndoPast((past) => [...past.slice(-39), docRef.current]);
      setDoc(next);
      setSelectedIds([]);
      setEditingTextId(null);
      return rest;
    });
  }, []);

  const selectedElements = useMemo(
    () => doc.elements.filter((el) => selectedIds.includes(el.id)),
    [doc.elements, selectedIds]
  );

  const recordRecentColor = useCallback((hex: string) => {
    if (!hex || hex === 'transparent') return;
    setDoc((prev) => ({
      ...prev,
      recentColors: [hex.toUpperCase(), ...prev.recentColors.filter((c) => c.toUpperCase() !== hex.toUpperCase())].slice(0, 12),
    }));
  }, []);

  const handleUpdateBackground = useCallback(
    (patch: Partial<CanvasBackground>, recordUndo = false) => {
      commitDocUpdate(
        (prev) => ({ ...prev, background: { ...prev.background, ...patch } }),
        recordUndo
      );
    },
    [commitDocUpdate]
  );

  const handleResizeCanvas = useCallback(
    (width: number, height: number, formatId: CanvasFormatPresetId, formatLabel: string) => {
      commitDocUpdate((prev) => {
        const sx = width / prev.width;
        const sy = height / prev.height;
        const uniform = Math.min(sx, sy);
        return {
          ...prev,
          width,
          height,
          formatId,
          formatLabel: `${formatLabel} (${width} × ${height})`,
          elements: prev.elements.map((el) => ({
            ...el,
            x: Math.round(el.x * sx),
            y: Math.round(el.y * sy),
            width: Math.max(20, Math.round(el.width * sx)),
            height: Math.max(20, Math.round(el.height * sy)),
            ...(el.type === 'text' ? { fontSize: Math.max(10, Math.round(el.fontSize * uniform)) } : {}),
          })) as CanvasElement[],
        };
      }, true);
      toast.success(`Resized canvas to ${width} × ${height} px.`);
    },
    [commitDocUpdate]
  );

  const handleUpdateElement = useCallback(
    (id: string, patch: Partial<CanvasElement>, recordUndo = false) => {
      commitDocUpdate(
        (prev) => ({
          ...prev,
          elements: prev.elements.map((el) => (el.id === id ? ({ ...el, ...patch } as CanvasElement) : el)),
        }),
        recordUndo
      );
    },
    [commitDocUpdate]
  );

  const handleDuplicateSelection = useCallback(() => {
    const ids = selectedIdsRef.current;
    if (ids.length === 0) return;
    const newIds: string[] = [];
    commitDocUpdate((prev) => {
      const copies = prev.elements
        .filter((el) => ids.includes(el.id))
        .map((el) => {
          const newId = genCanvasId(el.type.slice(0, 3));
          newIds.push(newId);
          return {
            ...el,
            id: newId,
            name: `${el.name} Copy`,
            x: el.x + 28,
            y: el.y + 28,
            groupId: undefined,
          } as CanvasElement;
        });
      return { ...prev, elements: [...prev.elements, ...copies] };
    }, true);
    setSelectedIds(newIds);
    toast.info(`Duplicated ${newIds.length} element${newIds.length > 1 ? 's' : ''}.`);
  }, [commitDocUpdate]);

  const handleDeleteSelection = useCallback(() => {
    const ids = selectedIdsRef.current;
    if (ids.length === 0) return;
    commitDocUpdate((prev) => ({
      ...prev,
      elements: prev.elements.filter((el) => !ids.includes(el.id)),
    }), true);
    setSelectedIds([]);
    setEditingTextId(null);
  }, [commitDocUpdate]);

  const handleCopySelection = useCallback(() => {
    const picked = docRef.current.elements.filter((el) => selectedIdsRef.current.includes(el.id));
    if (picked.length > 0) {
      setClipboardElements(picked);
      toast.info(`Copied ${picked.length} element${picked.length > 1 ? 's' : ''}.`);
    }
  }, []);

  const handlePasteSelection = useCallback(() => {
    if (clipboardElements.length === 0) return;
    const pastedIds: string[] = [];
    commitDocUpdate((prev) => {
      const clones = clipboardElements.map((el) => {
        const nid = genCanvasId(el.type.slice(0, 3));
        pastedIds.push(nid);
        return {
          ...el,
          id: nid,
          x: Math.min(prev.width - 40, el.x + 36),
          y: Math.min(prev.height - 40, el.y + 36),
          groupId: undefined,
        } as CanvasElement;
      });
      return { ...prev, elements: [...prev.elements, ...clones] };
    }, true);
    setSelectedIds(pastedIds);
  }, [clipboardElements, commitDocUpdate]);

  const handleLayerAction = useCallback(
    (id: string, action: 'front' | 'back' | 'forward' | 'backward') => {
      commitDocUpdate((prev) => {
        const idx = prev.elements.findIndex((el) => el.id === id);
        if (idx === -1) return prev;
        const arr = [...prev.elements];
        const [item] = arr.splice(idx, 1);
        if (action === 'front') arr.push(item);
        else if (action === 'back') arr.unshift(item);
        else if (action === 'forward') arr.splice(Math.min(arr.length, idx + 1), 0, item);
        else arr.splice(Math.max(0, idx - 1), 0, item);
        return { ...prev, elements: arr };
      }, true);
    },
    [commitDocUpdate]
  );

  const handleGroupSelection = useCallback(() => {
    if (selectedIdsRef.current.length < 2) return;
    const grpId = genCanvasId('grp');
    commitDocUpdate((prev) => ({
      ...prev,
      elements: prev.elements.map((el) =>
        selectedIdsRef.current.includes(el.id) ? { ...el, groupId: grpId } : el
      ),
    }), true);
    toast.success('Grouped selected layers.');
  }, [commitDocUpdate]);

  const handleUngroupSelection = useCallback(() => {
    commitDocUpdate((prev) => ({
      ...prev,
      elements: prev.elements.map((el) =>
        selectedIdsRef.current.includes(el.id) ? { ...el, groupId: undefined } : el
      ),
    }), true);
    toast.info('Ungrouped layers.');
  }, [commitDocUpdate]);

  const handleAlignSelection = useCallback(
    (edge: 'left' | 'center_x' | 'right' | 'top' | 'center_y' | 'bottom') => {
      const ids = selectedIdsRef.current;
      if (ids.length === 0) return;
      commitDocUpdate((prev) => ({
        ...prev,
        elements: prev.elements.map((el) => {
          if (!ids.includes(el.id) || el.locked) return el;
          if (edge === 'left') return { ...el, x: 40 };
          if (edge === 'center_x') return { ...el, x: Math.round((prev.width - el.width) / 2) };
          if (edge === 'right') return { ...el, x: Math.max(0, prev.width - el.width - 40) };
          if (edge === 'top') return { ...el, y: 40 };
          if (edge === 'center_y') return { ...el, y: Math.round((prev.height - el.height) / 2) };
          return { ...el, y: Math.max(0, prev.height - el.height - 40) };
        }),
      }), true);
    },
    [commitDocUpdate]
  );

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      const isTextField = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
      if (isTextField) return;

      const meta = e.metaKey || e.ctrlKey;
      if (meta && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
        return;
      }
      if (meta && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
        return;
      }
      if (meta && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        handleDuplicateSelection();
        return;
      }
      if (meta && e.key.toLowerCase() === 'c') {
        e.preventDefault();
        handleCopySelection();
        return;
      }
      if (meta && e.key.toLowerCase() === 'v') {
        e.preventDefault();
        handlePasteSelection();
        return;
      }
      if ((e.key === 'Delete' || e.key === 'Backspace') && selectedIdsRef.current.length > 0) {
        e.preventDefault();
        handleDeleteSelection();
        return;
      }
      if (e.key === 'Escape') {
        if (showPreviewModal) setShowPreviewModal(false);
        else {
          setSelectedIds([]);
          setEditingTextId(null);
        }
        return;
      }
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key) && selectedIdsRef.current.length > 0) {
        e.preventDefault();
        const step = e.shiftKey ? 10 : 2;
        const dx = e.key === 'ArrowRight' ? step : e.key === 'ArrowLeft' ? -step : 0;
        const dy = e.key === 'ArrowDown' ? step : e.key === 'ArrowUp' ? -step : 0;
        commitDocUpdate((prev) => ({
          ...prev,
          elements: prev.elements.map((el) =>
            selectedIdsRef.current.includes(el.id) && !el.locked
              ? { ...el, x: el.x + dx, y: el.y + dy }
              : el
          ),
        }), false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    commitDocUpdate,
    handleCopySelection,
    handleDeleteSelection,
    handleDuplicateSelection,
    handlePasteSelection,
    handleRedo,
    handleUndo,
    showPreviewModal,
  ]);

  // Helper to convert client coordinates to exact canvas logical coordinates
  const clientToCanvas = useCallback(
    (clientX: number, clientY: number) => {
      const rect = stageRef.current?.getBoundingClientRect();
      if (!rect) return { x: 0, y: 0 };
      return {
        x: (clientX - rect.left) / zoom,
        y: (clientY - rect.top) / zoom,
      };
    },
    [zoom]
  );

  // Drag Element(s) with Snap & Alignment Guides
  const handleElementPointerDown = (e: React.PointerEvent<HTMLDivElement>, el: CanvasElement) => {
    if (e.button !== 0) return;
    e.stopPropagation();

    let nextSelected: string[];
    if (e.shiftKey) {
      nextSelected = selectedIds.includes(el.id)
        ? selectedIds.filter((id) => id !== el.id)
        : [...selectedIds, el.id];
    } else if (el.groupId) {
      nextSelected = doc.elements.filter((item) => item.groupId === el.groupId).map((i) => i.id);
    } else if (selectedIds.includes(el.id)) {
      nextSelected = selectedIds;
    } else {
      nextSelected = [el.id];
    }
    setSelectedIds(nextSelected);
    if (editingTextId && editingTextId !== el.id) {
      setEditingTextId(null);
    }
    if (el.locked) return;

    const startPt = clientToCanvas(e.clientX, e.clientY);
    const snapshot = docRef.current;
    const initialPositions = new Map<string, { x: number; y: number }>();
    snapshot.elements.forEach((item) => {
      if (nextSelected.includes(item.id) && !item.locked) {
        initialPositions.set(item.id, { x: item.x, y: item.y });
      }
    });

    let moved = false;
    const onMove = (ev: PointerEvent) => {
      const currPt = clientToCanvas(ev.clientX, ev.clientY);
      const rawDx = currPt.x - startPt.x;
      const rawDy = currPt.y - startPt.y;
      if (Math.abs(rawDx) > 1 || Math.abs(rawDy) > 1) moved = true;

      const primaryStart = initialPositions.get(el.id);
      if (!primaryStart) return;

      let candidateX = primaryStart.x + rawDx;
      let candidateY = primaryStart.y + rawDy;
      const nextGuides: AlignmentGuideLines = {};

      if (snapEnabled) {
        const gridStep = 20;
        const centerTargetX = snapshot.width / 2 - el.width / 2;
        const centerTargetY = snapshot.height / 2 - el.height / 2;
        if (Math.abs(candidateX - centerTargetX) < 12) {
          candidateX = centerTargetX;
          nextGuides.x = snapshot.width / 2;
        } else if (showGrid) {
          candidateX = Math.round(candidateX / gridStep) * gridStep;
        }

        if (Math.abs(candidateY - centerTargetY) < 12) {
          candidateY = centerTargetY;
          nextGuides.y = snapshot.height / 2;
        } else if (showGrid) {
          candidateY = Math.round(candidateY / gridStep) * gridStep;
        }

        // Snap to sibling edges when dragging single element
        if (nextSelected.length === 1) {
          for (const sibling of snapshot.elements) {
            if (sibling.id === el.id || sibling.hidden) continue;
            if (Math.abs(candidateX - sibling.x) < 9) {
              candidateX = sibling.x;
              nextGuides.x = sibling.x;
              break;
            }
            if (Math.abs(candidateX + el.width / 2 - (sibling.x + sibling.width / 2)) < 9) {
              candidateX = sibling.x + sibling.width / 2 - el.width / 2;
              nextGuides.x = sibling.x + sibling.width / 2;
              break;
            }
          }
          for (const sibling of snapshot.elements) {
            if (sibling.id === el.id || sibling.hidden) continue;
            if (Math.abs(candidateY - sibling.y) < 9) {
              candidateY = sibling.y;
              nextGuides.y = sibling.y;
              break;
            }
          }
        }
      }

      const snappedDx = candidateX - primaryStart.x;
      const snappedDy = candidateY - primaryStart.y;
      setGuides(nextGuides);

      setDoc((prev) => ({
        ...prev,
        elements: prev.elements.map((item) => {
          const base = initialPositions.get(item.id);
          if (!base) return item;
          return {
            ...item,
            x: Math.round(base.x + snappedDx),
            y: Math.round(base.y + snappedDy),
          };
        }),
      }));
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      setGuides({});
      if (moved) {
        setUndoPast((past) => [...past.slice(-39), snapshot]);
        setRedoFuture([]);
        setHasUnsavedChanges(true);
      }
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  // Resize Handle Pointer Down
  const handleResizePointerDown = (
    e: React.PointerEvent<HTMLButtonElement>,
    el: CanvasElement,
    dir: ResizeHandleDir
  ) => {
    if (e.button !== 0 || el.locked) return;
    const startPt = clientToCanvas(e.clientX, e.clientY);
    const snapshot = docRef.current;
    const orig = { x: el.x, y: el.y, width: el.width, height: el.height };
    let resized = false;

    const onMove = (ev: PointerEvent) => {
      const currPt = clientToCanvas(ev.clientX, ev.clientY);
      const dx = currPt.x - startPt.x;
      const dy = currPt.y - startPt.y;
      if (Math.abs(dx) > 1 || Math.abs(dy) > 1) resized = true;

      let nx = orig.x;
      let ny = orig.y;
      let nw = orig.width;
      let nh = orig.height;

      if (dir.includes('e')) nw = Math.max(24, orig.width + dx);
      if (dir.includes('s')) nh = Math.max(20, orig.height + dy);
      if (dir.includes('w')) {
        const nextW = Math.max(24, orig.width - dx);
        nx = orig.x + (orig.width - nextW);
        nw = nextW;
      }
      if (dir.includes('n')) {
        const nextH = Math.max(20, orig.height - dy);
        ny = orig.y + (orig.height - nextH);
        nh = nextH;
      }

      setDoc((prev) => ({
        ...prev,
        elements: prev.elements.map((item) =>
          item.id === el.id
            ? {
                ...item,
                x: Math.round(nx),
                y: Math.round(ny),
                width: Math.round(nw),
                height: Math.round(nh),
              }
            : item
        ),
      }));
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      if (resized) {
        setUndoPast((past) => [...past.slice(-39), snapshot]);
        setRedoFuture([]);
        setHasUnsavedChanges(true);
      }
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  // Rotate Handle Pointer Down
  const handleRotatePointerDown = (e: React.PointerEvent<HTMLButtonElement>, el: CanvasElement) => {
    if (e.button !== 0 || el.locked) return;
    const snapshot = docRef.current;
    const centerX = el.x + el.width / 2;
    const centerY = el.y + el.height / 2;
    let rotated = false;

    const onMove = (ev: PointerEvent) => {
      const pt = clientToCanvas(ev.clientX, ev.clientY);
      const rad = Math.atan2(pt.y - centerY, pt.x - centerX);
      let deg = Math.round((rad * 180) / Math.PI + 90);
      if (ev.shiftKey) {
        deg = Math.round(deg / 15) * 15;
      }
      rotated = true;
      setDoc((prev) => ({
        ...prev,
        elements: prev.elements.map((item) => (item.id === el.id ? { ...item, rotation: deg } : item)),
      }));
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      if (rotated) {
        setUndoPast((past) => [...past.slice(-39), snapshot]);
        setRedoFuture([]);
        setHasUnsavedChanges(true);
      }
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  // Background Pointer Down -> Deselect or Marquee Select
  const handleBackgroundPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    setEditingTextId(null);
    if (!e.shiftKey) setSelectedIds([]);

    const startPt = clientToCanvas(e.clientX, e.clientY);
    let currentRect: { x: number; y: number; width: number; height: number } | null = null;

    const onMove = (ev: PointerEvent) => {
      const pt = clientToCanvas(ev.clientX, ev.clientY);
      const x = Math.min(startPt.x, pt.x);
      const y = Math.min(startPt.y, pt.y);
      const width = Math.abs(pt.x - startPt.x);
      const height = Math.abs(pt.y - startPt.y);
      currentRect = { x, y, width, height };
      setMarqueeRect(currentRect);
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      if (currentRect && currentRect.width > 12 && currentRect.height > 12) {
        const box = currentRect;
        const hits = docRef.current.elements
          .filter(
            (el) =>
              !el.hidden &&
              el.x < box.x + box.width &&
              el.x + el.width > box.x &&
              el.y < box.y + box.height &&
              el.y + el.height > box.y
          )
          .map((el) => el.id);
        if (hits.length > 0) setSelectedIds(hits);
      }
      setMarqueeRect(null);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  // Adding Elements
  const addTextPreset = (preset: 'heading' | 'subheading' | 'body' | 'cta') => {
    const scale = Math.min(doc.width, doc.height) / 1080;
    const isDarkBg =
      doc.background.mode === 'image' ||
      ['#090D16', '#0F172A', '#111827', '#064E3B', '#17191D'].includes(
        (doc.background.color || '').toUpperCase()
      );
    const defaultInk = isDarkBg ? '#FFFFFF' : '#17191D';

    let newEl;
    if (preset === 'heading') {
      newEl = createTextElement({
        name: 'Heading',
        text: 'Add A Bold Headline',
        fontSize: Math.max(28, Math.round(64 * scale)),
        fontWeight: 900,
        color: defaultInk,
        width: Math.round(doc.width * 0.78),
        height: Math.round(140 * scale),
        x: Math.round(doc.width * 0.11),
        y: Math.round(doc.height * 0.25),
      });
    } else if (preset === 'subheading') {
      newEl = createTextElement({
        name: 'Subheading',
        text: 'Add a concise supporting subheading',
        fontSize: Math.max(18, Math.round(36 * scale)),
        fontWeight: 700,
        color: defaultInk,
        width: Math.round(doc.width * 0.7),
        height: Math.round(90 * scale),
        x: Math.round(doc.width * 0.15),
        y: Math.round(doc.height * 0.44),
      });
    } else if (preset === 'cta') {
      newEl = createTextElement({
        name: 'CTA Button',
        text: 'Get Instant Access →',
        fontSize: Math.max(16, Math.round(26 * scale)),
        fontWeight: 800,
        color: '#FFFFFF',
        backgroundColor: brandAccentColor,
        backgroundPadding: 14,
        borderRadius: 14,
        textAlign: 'center',
        width: Math.round(320 * Math.max(0.75, scale)),
        height: Math.round(74 * Math.max(0.75, scale)),
        x: Math.round(doc.width * 0.11),
        y: Math.round(doc.height * 0.7),
      });
    } else {
      newEl = createTextElement({
        name: 'Body Text',
        text: 'Describe your core offer, transformation, or proof statement clearly in two short lines.',
        fontSize: Math.max(14, Math.round(24 * scale)),
        fontWeight: 500,
        lineHeight: 1.45,
        color: defaultInk,
        width: Math.round(doc.width * 0.72),
        height: Math.round(110 * scale),
        x: Math.round(doc.width * 0.14),
        y: Math.round(doc.height * 0.56),
      });
    }

    commitDocUpdate((prev) => ({ ...prev, elements: [...prev.elements, newEl] }), true);
    setSelectedIds([newEl.id]);
  };

  const addShapePreset = (kind: CanvasShapeKind) => {
    const newEl = createShapeElement(kind, {
      x: Math.round(doc.width / 2 - 120),
      y: Math.round(doc.height / 2 - 110),
      fillColor: brandAccentColor,
      strokeColor: '#17191D',
    });
    commitDocUpdate((prev) => ({ ...prev, elements: [...prev.elements, newEl] }), true);
    setSelectedIds([newEl.id]);
  };

  const addOrReplaceImage = (url: string, label: string, forceNew = false) => {
    const selectedImage =
      !forceNew && selectedElements.length === 1 && selectedElements[0].type === 'image'
        ? selectedElements[0]
        : null;

    if (selectedImage) {
      handleUpdateElement(selectedImage.id, { src: url, name: label }, true);
      toast.success(`Replaced image with "${label}".`);
      return;
    }

    const imgW = Math.round(Math.min(doc.width * 0.55, 520));
    const imgH = Math.round(Math.min(doc.height * 0.5, 420));
    const newImg = createImageElement(url, {
      name: label,
      x: Math.round((doc.width - imgW) / 2),
      y: Math.round((doc.height - imgH) / 2),
      width: imgW,
      height: imgH,
    });
    commitDocUpdate((prev) => ({ ...prev, elements: [...prev.elements, newImg] }), true);
    setSelectedIds([newImg.id]);
    toast.success(`Added "${label}" to canvas.`);
  };

  const handleUploadFiles = (e: React.ChangeEvent<HTMLInputElement>, replaceSelected = false) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    files.forEach((file) => {
      if (!file.type.startsWith('image/')) {
        toast.error(`"${file.name}" is not a valid image file.`);
        return;
      }
      const reader = new FileReader();
      reader.onload = (ev) => {
        const raw = typeof ev.target?.result === 'string' ? ev.target.result : '';
        const safe = sanitizeSafeImageUrl(raw);
        if (!safe) return;
        const entry: CanvasLibraryImage = {
          id: genCanvasId('upl'),
          label: file.name.replace(/\.[^.]+$/, ''),
          url: safe,
          source: 'Uploaded',
        };
        setUploadedSessionImages((prev) => [entry, ...prev]);
        addOrReplaceImage(safe, entry.label, !replaceSelected);
      };
      reader.readAsDataURL(file);
    });
    e.target.value = '';
  };

  const handleExport = async (format: CanvasExportFormat) => {
    if (!exportStageRef.current) return;
    setIsExporting(true);
    setShowExportMenu(false);
    try {
      await exportCanvasDocumentNode({
        node: exportStageRef.current,
        format,
        width: doc.width,
        height: doc.height,
        fileName: doc.name || businessName,
        qualityScale: format === 'pdf' ? 2 : exportQuality,
        jpegQuality: jpgQuality,
      });
      toast.success(`Exported ${format.toUpperCase()} (${doc.width} × ${doc.height}).`);
    } catch {
      toast.error('Export failed. Verify external images support CORS or upload locally.');
    } finally {
      setIsExporting(false);
    }
  };

  const handleSaveAndFinish = () => {
    onSaveDocument(doc);
    setHasUnsavedChanges(false);
    toast.success(`Saved "${doc.name}" to Creative Studio library.`);
    onBack();
  };

  const handleSaveOnly = () => {
    onSaveDocument(doc);
    setHasUnsavedChanges(false);
    toast.success(`Saved "${doc.name}".`);
  };

  const allLibraryImages = useMemo(() => {
    const map = new Map<string, CanvasLibraryImage>();
    [...uploadedSessionImages, ...availableImages].forEach((img) => {
      if (img.url && !map.has(img.url)) map.set(img.url, img);
    });
    LOCAL_STOCK_GALLERY.forEach((p) => {
      if (!map.has(p.url)) map.set(p.url, { id: p.id, label: p.title, url: p.url, source: 'Studio Stock' });
    });
    Object.values(CURATED_PHOTO_CATEGORIES).forEach((cat) => {
      cat.photos.forEach((p) => {
        if (!map.has(p.url)) map.set(p.url, { id: p.id, label: p.title, url: p.url, source: cat.label });
      });
    });
    return Array.from(map.values());
  }, [availableImages, uploadedSessionImages]);

  const shellBg = isDark ? 'bg-[#09090b] text-zinc-100' : 'bg-[#F8F7F4] text-[#17191D]';
  const surfaceBg = isDark ? 'bg-zinc-900' : 'bg-white';
  const subtleBg = isDark ? 'bg-zinc-950' : 'bg-[#F8F7F4]';
  const borderCol = isDark ? 'border-zinc-800' : 'border-[#E8E4DC]';
  const mutedText = isDark ? 'text-zinc-400' : 'text-[#777A80]';
  const primaryBtn = isDark
    ? 'bg-white hover:bg-zinc-200 text-[#17191D]'
    : 'bg-[#17191D] hover:bg-[#262930] text-white';

  const sidebarItems: Array<{ id: SidebarTab; label: string; icon: React.ComponentType<any> }> = [
    { id: 'templates', label: 'Templates', icon: LayoutTemplate },
    { id: 'text', label: 'Text', icon: Type },
    { id: 'elements', label: 'Elements', icon: Shapes },
    { id: 'uploads', label: 'Uploads', icon: Upload },
    { id: 'images', label: 'Images', icon: ImageIcon },
    { id: 'backgrounds', label: 'Background', icon: Palette },
    { id: 'layers', label: 'Layers', icon: Layers },
  ];

  return (
    <div className={cn('h-full min-h-0 flex-1 flex flex-col overflow-hidden', shellBg)}>
      {/* Hidden File Inputs */}
      <input
        ref={uploadInputRef}
        type="file"
        accept="image/*"
        multiple
        onChange={(e) => handleUploadFiles(e, false)}
        className="hidden"
      />
      <input
        ref={replaceInputRef}
        type="file"
        accept="image/*"
        onChange={(e) => handleUploadFiles(e, true)}
        className="hidden"
      />

      {/* TOP TOOLBAR */}
      <header
        className={cn(
          'h-15 border-b px-3 sm:px-5 flex items-center justify-between gap-2 shrink-0 relative z-30',
          surfaceBg,
          borderCol
        )}
      >
        {/* Left: Back + Editable Title */}
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <button
            type="button"
            onClick={onBack}
            className={cn(
              'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 transition-colors',
              subtleBg,
              borderCol,
              isDark ? 'hover:bg-zinc-800' : 'hover:bg-[#F2EFE9]'
            )}
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Back to Studio</span>
          </button>

          <input
            type="text"
            value={doc.name}
            onChange={(e) => {
              const name = e.target.value;
              setDoc((prev) => ({ ...prev, name }));
              setHasUnsavedChanges(true);
            }}
            aria-label="Design name"
            className={cn(
              'text-xs sm:text-sm font-bold bg-transparent border border-transparent hover:border-current/15 focus:border-[#FF9B35] rounded-lg px-2 py-1 focus:outline-none truncate max-w-[160px] sm:max-w-[260px]'
            )}
          />

          <span className={cn('hidden xl:inline text-[11px] font-mono tabular-nums shrink-0', mutedText)}>
            {doc.width} × {doc.height} px
          </span>
        </div>

        {/* Center: Undo / Redo / Grid / Snap / Zoom */}
        <div className="hidden md:flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={handleUndo}
            disabled={undoPast.length === 0}
            className={cn('p-2 rounded-lg border cursor-pointer disabled:opacity-35', subtleBg, borderCol)}
            title="Undo (Ctrl/Cmd+Z)"
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={handleRedo}
            disabled={redoFuture.length === 0}
            className={cn('p-2 rounded-lg border cursor-pointer disabled:opacity-35', subtleBg, borderCol)}
            title="Redo (Ctrl/Cmd+Shift+Z)"
          >
            <Redo2 className="w-3.5 h-3.5" />
          </button>

          <div className={cn('w-px h-5 mx-1', borderCol, 'bg-current/10')} />

          <button
            type="button"
            onClick={() => setShowGrid((v) => !v)}
            className={cn(
              'inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer',
              showGrid ? 'border-[#FF9B35] text-[#FF9B35] bg-[#FF9B35]/10' : cn(subtleBg, borderCol, mutedText)
            )}
            title="Toggle Grid Overlay"
          >
            <Grid className="w-3.5 h-3.5" />
            <span className="hidden xl:inline">Grid</span>
          </button>
          <button
            type="button"
            onClick={() => setSnapEnabled((v) => !v)}
            className={cn(
              'inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer',
              snapEnabled ? 'border-[#FF9B35] text-[#FF9B35] bg-[#FF9B35]/10' : cn(subtleBg, borderCol, mutedText)
            )}
            title="Toggle Smart Guides & Snap"
          >
            <Magnet className="w-3.5 h-3.5" />
            <span className="hidden xl:inline">Snap</span>
          </button>

          <div className={cn('w-px h-5 mx-1', borderCol, 'bg-current/10')} />

          <div className={cn('flex items-center rounded-lg border overflow-hidden', subtleBg, borderCol)}>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.15, Number((z - 0.1).toFixed(2))))}
              className="p-1.5 hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer"
              title="Zoom Out"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <span className="px-2 text-[11px] font-mono tabular-nums font-semibold">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(2, Number((z + 0.1).toFixed(2))))}
              className="p-1.5 hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer"
              title="Zoom In"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={fitCanvasToViewport}
              className={cn('px-2 py-1 text-[11px] font-semibold border-l cursor-pointer', borderCol)}
              title="Fit Canvas to Screen"
            >
              <Maximize className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Right: Preview / Export / Save */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setShowMobileInspector((v) => !v)}
            className={cn('lg:hidden p-2 rounded-full border cursor-pointer', subtleBg, borderCol)}
            title="Toggle Properties Inspector"
          >
            <SlidersHorizontal className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => setShowPreviewModal(true)}
            className={cn(
              'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs font-semibold cursor-pointer whitespace-nowrap',
              subtleBg,
              borderCol
            )}
          >
            <Eye className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Preview</span>
          </button>

          {/* Export Dropdown */}
          <div className="relative">
            <button
              type="button"
              disabled={isExporting}
              onClick={() => setShowExportMenu((v) => !v)}
              className={cn(
                'inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border text-xs font-bold cursor-pointer whitespace-nowrap disabled:opacity-50',
                primaryBtn
              )}
            >
              <Download className="w-3.5 h-3.5" />
              <span>{isExporting ? 'Exporting...' : 'Export'}</span>
            </button>

            {showExportMenu && (
              <div
                className={cn(
                  'absolute right-0 mt-2 w-64 rounded-2xl border p-4 shadow-2xl space-y-3 z-50',
                  surfaceBg,
                  borderCol
                )}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold">Export Design</span>
                  <button type="button" onClick={() => setShowExportMenu(false)} className="cursor-pointer">
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div>
                  <label className={cn('text-[10px] font-bold uppercase block mb-1', mutedText)}>
                    Resolution Scale
                  </label>
                  <div className="grid grid-cols-3 gap-1">
                    {([1, 2, 3] as const).map((q) => (
                      <button
                        key={q}
                        type="button"
                        onClick={() => setExportQuality(q)}
                        className={cn(
                          'py-1 rounded-lg border text-[11px] font-bold cursor-pointer',
                          exportQuality === q ? 'border-[#FF9B35] bg-[#FF9B35]/10 text-[#FF9B35]' : cn(subtleBg, borderCol)
                        )}
                      >
                        {q}x ({doc.width * q}px)
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="flex justify-between text-[10px] mb-1">
                    <span className={mutedText}>JPG Quality</span>
                    <span className="font-mono">{Math.round(jpgQuality * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min={60}
                    max={100}
                    value={Math.round(jpgQuality * 100)}
                    onChange={(e) => setJpgQuality(Number(e.target.value) / 100)}
                    className="w-full accent-[#FF9B35]"
                  />
                </div>

                <div className="space-y-1.5 pt-1">
                  <button
                    type="button"
                    onClick={() => handleExport('png')}
                    className={cn('w-full py-2 px-3 rounded-xl border text-left text-xs font-bold flex items-center justify-between cursor-pointer', subtleBg, borderCol, 'hover:border-[#FF9B35]')}
                  >
                    <span>PNG Image (Lossless)</span>
                    <Download className="w-3.5 h-3.5 text-[#FF9B35]" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleExport('jpg')}
                    className={cn('w-full py-2 px-3 rounded-xl border text-left text-xs font-bold flex items-center justify-between cursor-pointer', subtleBg, borderCol, 'hover:border-[#FF9B35]')}
                  >
                    <span>JPG Image (Compressed)</span>
                    <Download className="w-3.5 h-3.5 text-[#FF9B35]" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleExport('pdf')}
                    className={cn('w-full py-2 px-3 rounded-xl border text-left text-xs font-bold flex items-center justify-between cursor-pointer', subtleBg, borderCol, 'hover:border-[#FF9B35]')}
                  >
                    <span>PDF Document (Print Ready)</span>
                    <FileText className="w-3.5 h-3.5 text-[#FF9B35]" />
                  </button>
                </div>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={handleSaveOnly}
            className={cn(
              'hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs font-semibold cursor-pointer whitespace-nowrap',
              subtleBg,
              borderCol
            )}
          >
            <Save className="w-3.5 h-3.5 text-[#FF9B35]" />
            <span>{hasUnsavedChanges ? 'Save' : 'Saved'}</span>
          </button>

          <button
            type="button"
            onClick={handleSaveAndFinish}
            className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-nc-gradient hover:opacity-95 text-white text-xs font-bold cursor-pointer whitespace-nowrap shadow-xs"
          >
            <Check className="w-3.5 h-3.5" />
            <span>Save &amp; Finish</span>
          </button>
        </div>
      </header>

      {/* MAIN STUDIO WORKSPACE */}
      <div className="flex-1 min-h-0 flex overflow-hidden">
        {/* 1. LEFT ICON RAIL + TOOL DRAWER */}
        <div className="flex shrink-0 min-h-0 overflow-hidden">
          <nav className={cn('w-16 border-r flex flex-col items-center py-3 gap-1.5 shrink-0', surfaceBg, borderCol)}>
            {sidebarItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(item.id);
                    setShowMobileDrawer(true);
                  }}
                  className={cn(
                    'w-13 py-2 rounded-xl flex flex-col items-center gap-1 text-[10px] font-semibold transition-colors cursor-pointer',
                    active
                      ? 'bg-[#FF9B35]/15 text-[#FF9B35]'
                      : cn(mutedText, isDark ? 'hover:bg-zinc-800 hover:text-white' : 'hover:bg-[#F2EFE9] hover:text-[#17191D]')
                  )}
                >
                  <Icon className="w-4 h-4" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Left Contextual Drawer */}
          <aside
            className={cn(
              'w-64 xl:w-72 border-r overflow-y-auto p-4 space-y-4',
              surfaceBg,
              borderCol,
              showMobileDrawer
                ? 'fixed inset-y-15 left-16 z-40 shadow-2xl block md:static md:shadow-none'
                : 'hidden md:block'
            )}
          >
            {showMobileDrawer && (
              <div className={cn('pb-2 mb-2 border-b flex items-center justify-between md:hidden', borderCol)}>
                <span className="text-xs font-bold capitalize">{activeTab}</span>
                <button type="button" onClick={() => setShowMobileDrawer(false)} className="p-1 cursor-pointer">
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}
            {/* TAB: TEMPLATES */}
            {activeTab === 'templates' && (
              <div className="space-y-3">
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider">Design Templates</h3>
                  <p className={cn('text-[11px] mt-0.5', mutedText)}>
                    Apply a clean starting composition scaled to {doc.width} × {doc.height} px.
                  </p>
                </div>
                <div className="space-y-2.5">
                  {CANVAS_DESIGN_TEMPLATES.map((tpl) => (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => {
                        const sampleUrls = allLibraryImages.map((img) => img.url);
                        const built = tpl.build(doc.width, doc.height, businessName, brandAccentColor, sampleUrls);
                        commitDocUpdate((prev) => ({
                          ...prev,
                          background: built.background,
                          elements: built.elements,
                        }), true);
                        setSelectedIds([]);
                        toast.success(`Applied "${tpl.name}" template.`);
                      }}
                      className={cn(
                        'w-full p-3 rounded-2xl border text-left transition-all cursor-pointer space-y-1.5',
                        subtleBg,
                        borderCol,
                        'hover:border-[#FF9B35]'
                      )}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold">{tpl.name}</span>
                        <span
                          className="w-4 h-4 rounded-full border shrink-0"
                          style={{ backgroundColor: tpl.previewBg, borderColor: tpl.previewAccent }}
                        />
                      </div>
                      <p className={cn('text-[11px] leading-snug', mutedText)}>{tpl.description}</p>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* TAB: TEXT */}
            {activeTab === 'text' && (
              <div className="space-y-3">
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider">Add Text</h3>
                  <p className={cn('text-[11px] mt-0.5', mutedText)}>
                    Click to drop editable typography onto the canvas. Double-click canvas text to edit inline.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => addTextPreset('heading')}
                  className={cn('w-full p-3.5 rounded-2xl border text-left cursor-pointer hover:border-[#FF9B35]', subtleBg, borderCol)}
                >
                  <div className="text-lg font-black tracking-tight">Add a Heading</div>
                  <div className={cn('text-[10px]', mutedText)}>64px Bold Display</div>
                </button>
                <button
                  type="button"
                  onClick={() => addTextPreset('subheading')}
                  className={cn('w-full p-3 rounded-2xl border text-left cursor-pointer hover:border-[#FF9B35]', subtleBg, borderCol)}
                >
                  <div className="text-sm font-bold">Add a Subheading</div>
                  <div className={cn('text-[10px]', mutedText)}>36px SemiBold Support</div>
                </button>
                <button
                  type="button"
                  onClick={() => addTextPreset('body')}
                  className={cn('w-full p-3 rounded-2xl border text-left cursor-pointer hover:border-[#FF9B35]', subtleBg, borderCol)}
                >
                  <div className="text-xs font-medium">Add a little bit of body text</div>
                  <div className={cn('text-[10px]', mutedText)}>24px Regular Paragraph</div>
                </button>
                <button
                  type="button"
                  onClick={() => addTextPreset('cta')}
                  className="w-full py-2.5 px-4 rounded-xl bg-nc-gradient text-white text-xs font-bold cursor-pointer shadow-xs"
                >
                  + Add Highlighted CTA Button
                </button>
              </div>
            )}

            {/* TAB: ELEMENTS (SHAPES & GRAPHICS) */}
            {activeTab === 'elements' && (
              <div className="space-y-3">
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider">Shapes &amp; Elements</h3>
                  <p className={cn('text-[11px] mt-0.5', mutedText)}>
                    Customizable vector shapes, badges, lines, and arrows.
                  </p>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {(
                    [
                      { kind: 'rectangle', label: 'Rectangle' },
                      { kind: 'square', label: 'Square' },
                      { kind: 'circle', label: 'Circle' },
                      { kind: 'rounded_pill', label: 'Pill Badge' },
                      { kind: 'triangle', label: 'Triangle' },
                      { kind: 'polygon_hex', label: 'Hexagon' },
                      { kind: 'star', label: 'Star' },
                      { kind: 'line', label: 'Line Rule' },
                      { kind: 'arrow', label: 'Arrow' },
                      { kind: 'badge_ribbon', label: 'Ribbon' },
                      { kind: 'frame_outline', label: 'Frame Border' },
                    ] as Array<{ kind: CanvasShapeKind; label: string }>
                  ).map((item) => (
                    <button
                      key={item.kind}
                      type="button"
                      onClick={() => addShapePreset(item.kind)}
                      className={cn(
                        'p-2.5 rounded-xl border text-xs font-semibold text-left hover:border-[#FF9B35] cursor-pointer transition-colors',
                        subtleBg,
                        borderCol
                      )}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* TAB: UPLOADS */}
            {activeTab === 'uploads' && (
              <div className="space-y-3">
                <button
                  type="button"
                  onClick={() => uploadInputRef.current?.click()}
                  className="w-full py-2.5 px-4 rounded-xl bg-nc-gradient text-white text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Upload Images From Device</span>
                </button>
                <p className={cn('text-[11px]', mutedText)}>
                  Supports PNG, JPG, WebP, and SVG. Click any uploaded image below to add or replace selection.
                </p>

                {uploadedSessionImages.length === 0 ? (
                  <div className={cn('p-4 rounded-2xl border text-center text-[11px]', subtleBg, borderCol, mutedText)}>
                    No uploads in this session yet.
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-2">
                    {uploadedSessionImages.map((img) => (
                      <button
                        key={img.id}
                        type="button"
                        onClick={() => addOrReplaceImage(img.url, img.label)}
                        className={cn('rounded-xl border overflow-hidden cursor-pointer hover:border-[#FF9B35]', subtleBg, borderCol)}
                      >
                        <img src={img.url} alt={img.label} referrerPolicy="no-referrer" className="w-full h-20 object-cover" />
                        <div className="p-1.5 text-[10px] font-semibold truncate">{img.label}</div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* TAB: IMAGES (AI GENERATED + BRAND KIT + STUDIO STOCK) */}
            {activeTab === 'images' && (
              <div className="space-y-3">
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider">Studio &amp; AI Images</h3>
                  <p className={cn('text-[11px] mt-0.5', mutedText)}>
                    Click an image to add it to canvas (or replace if an image layer is selected).
                  </p>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {allLibraryImages.map((img) => (
                    <div
                      key={img.id}
                      className={cn('rounded-xl border overflow-hidden flex flex-col', subtleBg, borderCol)}
                    >
                      <button
                        type="button"
                        onClick={() => addOrReplaceImage(img.url, img.label)}
                        className="text-left cursor-pointer group"
                      >
                        <img
                          src={img.url}
                          alt={img.label}
                          referrerPolicy="no-referrer"
                          className="w-full h-20 object-cover group-hover:scale-105 transition-transform"
                        />
                        <div className="px-2 pt-1.5 text-[10px] font-bold truncate">{img.label}</div>
                        <div className={cn('px-2 pb-1 text-[9px] truncate', mutedText)}>{img.source}</div>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          handleUpdateBackground({ mode: 'image', imageUrl: img.url }, true);
                          toast.success(`Applied "${img.label}" as canvas background.`);
                        }}
                        className={cn('mx-1.5 mb-1.5 py-1 rounded-md border text-[9px] font-semibold cursor-pointer', surfaceBg, borderCol, mutedText)}
                      >
                        Set Background
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* TAB: BACKGROUNDS & OVERLAYS */}
            {activeTab === 'backgrounds' && (
              <div className="space-y-4">
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider">Backgrounds &amp; Overlays</h3>
                  <p className={cn('text-[11px] mt-0.5', mutedText)}>
                    Apply solid colors, gradients, atmospheric scrims, and surface textures.
                  </p>
                </div>

                <div className="space-y-1.5">
                  <span className={cn('text-[10px] font-bold uppercase', mutedText)}>Solid Studio Tones</span>
                  <div className="grid grid-cols-5 gap-1.5">
                    {['#FFFFFF', '#FAF8F5', '#090D16', '#0F172A', '#17191D', '#064E3B', '#1E1B4B', '#7C2D12', '#2563EB', '#FF9B35'].map(
                      (hex) => (
                        <button
                          key={hex}
                          type="button"
                          onClick={() => {
                            recordRecentColor(hex);
                            handleUpdateBackground({ mode: 'solid', color: hex }, true);
                          }}
                          className={cn('h-8 rounded-lg border cursor-pointer', borderCol)}
                          style={{ backgroundColor: hex }}
                          title={hex}
                        />
                      )
                    )}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <span className={cn('text-[10px] font-bold uppercase', mutedText)}>Gradients</span>
                  <div className="grid grid-cols-2 gap-2">
                    {CANVAS_GRADIENT_PRESETS.map((g) => (
                      <button
                        key={g.id}
                        type="button"
                        onClick={() =>
                          handleUpdateBackground(
                            {
                              mode: 'gradient',
                              gradientStart: g.start,
                              gradientEnd: g.end,
                              gradientAngle: g.angle,
                            },
                            true
                          )
                        }
                        className={cn('p-2 rounded-xl border text-left cursor-pointer', borderCol)}
                      >
                        <div
                          className="h-8 rounded-lg mb-1"
                          style={{ background: `linear-gradient(${g.angle}deg, ${g.start}, ${g.end})` }}
                        />
                        <div className="text-[10px] font-semibold truncate">{g.label}</div>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <span className={cn('text-[10px] font-bold uppercase', mutedText)}>Gradient &amp; Color Overlays</span>
                  <div className="grid grid-cols-2 gap-1.5">
                    {[
                      { label: 'Clear (0%)', color: '#090D16', opacity: 0, grad: '' },
                      { label: 'Soft Tint (35%)', color: '#090D16', opacity: 0.35, grad: '' },
                      { label: 'Deep Scrim (70%)', color: '#090D16', opacity: 0.7, grad: '' },
                      {
                        label: 'Bottom Fade',
                        color: '#06080F',
                        opacity: 0.88,
                        grad: 'linear-gradient(180deg, rgba(6,8,15,0.08) 0%, rgba(6,8,15,0.92) 100%)',
                      },
                    ].map((ov) => (
                      <button
                        key={ov.label}
                        type="button"
                        onClick={() =>
                          handleUpdateBackground(
                            { overlayColor: ov.color, overlayOpacity: ov.opacity, overlayGradient: ov.grad },
                            true
                          )
                        }
                        className={cn('py-1.5 px-2 rounded-lg border text-[10px] font-semibold cursor-pointer', subtleBg, borderCol)}
                      >
                        {ov.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <span className={cn('text-[10px] font-bold uppercase', mutedText)}>Decorative Texture</span>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(['none', 'dots', 'grid', 'diagonal', 'paper'] as CanvasTextureKind[]).map((tex) => (
                      <button
                        key={tex}
                        type="button"
                        onClick={() => handleUpdateBackground({ texture: tex }, true)}
                        className={cn(
                          'py-1.5 rounded-lg border text-[10px] font-semibold capitalize cursor-pointer',
                          doc.background.texture === tex ? primaryBtn : cn(subtleBg, borderCol, mutedText)
                        )}
                      >
                        {tex}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* TAB: LAYERS */}
            {activeTab === 'layers' && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold uppercase tracking-wider">
                    Layers ({doc.elements.length})
                  </h3>
                  {selectedIds.length > 1 && (
                    <button
                      type="button"
                      onClick={handleGroupSelection}
                      className="text-[10px] font-bold text-[#FF9B35] cursor-pointer"
                    >
                      Group ({selectedIds.length})
                    </button>
                  )}
                </div>

                {doc.elements.length === 0 ? (
                  <div className={cn('p-4 rounded-2xl border text-center text-[11px]', subtleBg, borderCol, mutedText)}>
                    Canvas is blank. Add Text, Elements, Images, or pick a Template to begin.
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    {[...doc.elements].reverse().map((el) => {
                      const isSel = selectedIds.includes(el.id);
                      return (
                        <div
                          key={el.id}
                          onClick={(e) => {
                            if (e.shiftKey) {
                              setSelectedIds((prev) =>
                                prev.includes(el.id) ? prev.filter((id) => id !== el.id) : [...prev, el.id]
                              );
                            } else {
                              setSelectedIds([el.id]);
                            }
                          }}
                          className={cn(
                            'p-2 rounded-xl border flex items-center justify-between gap-2 cursor-pointer transition-colors',
                            isSel
                              ? 'border-[#FF9B35] bg-[#FF9B35]/10'
                              : cn(subtleBg, borderCol)
                          )}
                        >
                          <div className="min-w-0 flex-1">
                            <div className="text-[11px] font-bold truncate">{el.name}</div>
                            <div className={cn('text-[9px] uppercase tracking-wider', mutedText)}>
                              {el.type}
                              {el.groupId ? ' · Grouped' : ''}
                            </div>
                          </div>

                          <div className="flex items-center gap-0.5 shrink-0">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleLayerAction(el.id, 'forward');
                              }}
                              className="p-1 rounded hover:bg-black/10 dark:hover:bg-white/10 cursor-pointer"
                              title="Bring Forward"
                            >
                              <ArrowUp className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleLayerAction(el.id, 'backward');
                              }}
                              className="p-1 rounded hover:bg-black/10 dark:hover:bg-white/10 cursor-pointer"
                              title="Send Backward"
                            >
                              <ArrowDown className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleUpdateElement(el.id, { hidden: !el.hidden }, true);
                              }}
                              className="p-1 rounded hover:bg-black/10 dark:hover:bg-white/10 cursor-pointer"
                              title={el.hidden ? 'Show Layer' : 'Hide Layer'}
                            >
                              {el.hidden ? <EyeOff className="w-3 h-3 text-rose-400" /> : <Eye className="w-3 h-3" />}
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleUpdateElement(el.id, { locked: !el.locked }, true);
                              }}
                              className="p-1 rounded hover:bg-black/10 dark:hover:bg-white/10 cursor-pointer"
                              title={el.locked ? 'Unlock' : 'Lock'}
                            >
                              {el.locked ? <Lock className="w-3 h-3 text-[#FF9B35]" /> : <Unlock className="w-3 h-3" />}
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                commitDocUpdate(
                                  (prev) => ({
                                    ...prev,
                                    elements: prev.elements.filter((item) => item.id !== el.id),
                                  }),
                                  true
                                );
                                setSelectedIds((prev) => prev.filter((id) => id !== el.id));
                              }}
                              className="p-1 rounded hover:text-rose-500 cursor-pointer"
                              title="Delete Layer"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </aside>
        </div>

        {/* 2. CENTRAL CANVAS WORKSPACE */}
        <main
          ref={workspaceRef}
          onClick={(e) => {
            if (e.target === workspaceRef.current) {
              setSelectedIds([]);
              setEditingTextId(null);
            }
          }}
          className={cn(
            'flex-1 min-w-0 overflow-auto p-6 flex flex-col items-center justify-center relative',
            isDark ? 'bg-zinc-950' : 'bg-[#EAE6DF]'
          )}
        >
          {/* Scaled Layout Footprint Wrapper */}
          <div
            style={{
              width: `${Math.round(doc.width * zoom)}px`,
              height: `${Math.round(doc.height * zoom)}px`,
              position: 'relative',
              flexShrink: 0,
            }}
          >
            <div
              style={{
                width: `${doc.width}px`,
                height: `${doc.height}px`,
                transform: `scale(${zoom})`,
                transformOrigin: 'top left',
              }}
            >
              <CanvasStageRenderer
                doc={doc}
                interactive
                selectedIds={selectedIds}
                editingTextId={editingTextId}
                showGrid={showGrid}
                guides={guides}
                zoom={zoom}
                marqueeRect={marqueeRect}
                stageRef={stageRef}
                onBackgroundPointerDown={handleBackgroundPointerDown}
                onElementPointerDown={handleElementPointerDown}
                onElementDoubleClick={(e, el) => {
                  e.stopPropagation();
                  if (el.type === 'text' && !el.locked) {
                    setEditingTextId(el.id);
                    setSelectedIds([el.id]);
                  }
                }}
                onResizePointerDown={handleResizePointerDown}
                onRotatePointerDown={handleRotatePointerDown}
                onInlineTextChange={(id, nextText) => handleUpdateElement(id, { text: nextText })}
                onInlineTextBlur={() => setEditingTextId(null)}
              />
            </div>
          </div>

          {/* Mobile Quick Add Bar */}
          <div className="md:hidden fixed bottom-4 left-1/2 -translate-x-1/2 z-40 flex items-center gap-1.5 px-3 py-2 rounded-full border shadow-xl bg-white/95 dark:bg-zinc-900/95 backdrop-blur border-zinc-200 dark:border-zinc-800">
            <button type="button" onClick={() => addTextPreset('heading')} className="px-2.5 py-1 rounded-full text-xs font-bold cursor-pointer">
              + Text
            </button>
            <button type="button" onClick={() => addShapePreset('rectangle')} className="px-2.5 py-1 rounded-full text-xs font-bold cursor-pointer">
              + Shape
            </button>
            <button type="button" onClick={() => uploadInputRef.current?.click()} className="px-2.5 py-1 rounded-full text-xs font-bold cursor-pointer">
              + Image
            </button>
            <button type="button" onClick={handleUndo} disabled={undoPast.length === 0} className="p-1.5 disabled:opacity-40">
              <Undo2 className="w-3.5 h-3.5" />
            </button>
            <button type="button" onClick={() => setShowMobileInspector(true)} className="px-2.5 py-1 rounded-full bg-[#FF9B35] text-white text-xs font-bold">
              Edit
            </button>
          </div>
        </main>

        {/* 3. RIGHT CONTEXTUAL PROPERTIES PANEL */}
        <aside
          className={cn(
            'w-72 xl:w-80 border-l overflow-y-auto shrink-0',
            surfaceBg,
            borderCol,
            showMobileInspector
              ? 'fixed inset-y-15 right-0 z-40 shadow-2xl block'
              : 'hidden lg:block'
          )}
        >
          {showMobileInspector && (
            <div className={cn('px-4 py-2 border-b flex items-center justify-between lg:hidden', borderCol)}>
              <span className="text-xs font-bold">Properties Inspector</span>
              <button type="button" onClick={() => setShowMobileInspector(false)} className="p-1">
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          <CanvasPropertiesPanel
            doc={doc}
            isDark={isDark}
            selectedElements={selectedElements}
            onUpdateBackground={handleUpdateBackground}
            onResizeCanvas={handleResizeCanvas}
            onUpdateElement={handleUpdateElement}
            onRecordColor={recordRecentColor}
            onLayerAction={handleLayerAction}
            onDuplicateSelection={handleDuplicateSelection}
            onDeleteSelection={handleDeleteSelection}
            onGroupSelection={handleGroupSelection}
            onUngroupSelection={handleUngroupSelection}
            onAlignSelection={handleAlignSelection}
            onTriggerImageReplace={() => replaceInputRef.current?.click()}
          />
        </aside>
      </div>

      {/* HIDDEN CLEAN UN-TRANSFORMED EXPORT MOUNT (Exact pixel dims, zero UI handles) */}
      <div aria-hidden="true" className="fixed -left-[99999px] top-0 pointer-events-none opacity-0">
        <CanvasStageRenderer doc={doc} interactive={false} stageRef={exportStageRef} />
      </div>

      {/* CLEAN FULLSCREEN PREVIEW MODAL */}
      {showPreviewModal && (
        <div
          onClick={() => setShowPreviewModal(false)}
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-6 overflow-auto"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative flex flex-col items-center gap-4 max-w-full max-h-full"
          >
            <div className="flex items-center justify-between gap-4 w-full text-white">
              <span className="text-xs font-bold">
                {doc.name} · {doc.width} × {doc.height} px
              </span>
              <button
                type="button"
                onClick={() => setShowPreviewModal(false)}
                className="p-2 rounded-full bg-white/10 hover:bg-white/20 cursor-pointer"
                aria-label="Close preview"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {(() => {
              const prevScale = Math.min(760 / doc.width, 580 / doc.height, 1);
              return (
                <div
                  style={{
                    width: `${Math.round(doc.width * prevScale)}px`,
                    height: `${Math.round(doc.height * prevScale)}px`,
                    overflow: 'hidden',
                    borderRadius: '12px',
                  }}
                >
                  <div
                    style={{
                      width: `${doc.width}px`,
                      height: `${doc.height}px`,
                      transform: `scale(${prevScale})`,
                      transformOrigin: 'top left',
                    }}
                  >
                    <CanvasStageRenderer doc={doc} interactive={false} />
                  </div>
                </div>
              );
            })()}
          </div>
        </div>
      )}
    </div>
  );
};

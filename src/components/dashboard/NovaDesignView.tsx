import React, { useState, useRef, useEffect, useMemo } from 'react';
import {
  Sparkles,
  Download,
  Copy,
  Check,
  Upload,
  Layers,
  Image as ImageIcon,
  X,
  Plus,
  Trash2,
  Edit3,
  Send,
  RotateCcw,
  FolderArchive,
  Clock,
  RefreshCw,
  ExternalLink,
  Link2,
  Sliders,
  PenTool,
} from 'lucide-react';
import { toast } from 'react-toastify';
import { toPng, toBlob } from 'html-to-image';
import JSZip from 'jszip';
import { useBrandContext } from '../../contexts/BrandContext';
import { useAuth } from '../../contexts/AuthContext';
import { cn } from '../../lib/utils';
import { resolveCreativeDirectorContext } from '../../services/pageCreativeDirectorService';
import {
  AD_FORMAT_SPECS,
  AD_STYLE_TEMPLATES,
  AdAspectRatio,
  AdStyleType,
  BATCH_EXPORT_FORMATS,
  CreativeConcept,
  CURATED_PHOTO_CATEGORIES,
  CuratedPhotoCategory,
  SavedCreativeSession,
  aiGenerateAdConcepts,
  aiTweakAdCreative,
  buildDefaultConceptsFromContext,
  buildUtmLink,
  deleteCreativeSessionFromProject,
  inferPhotoCategory,
  loadSavedCreativeSessions,
  resolveProjectPublishedUrl,
  sanitizeSafeImageUrl,
  saveCreativeSessionToProject,
} from '../../services/adCreativeService';
import { AdCanvasCard } from './ad-creatives/AdCanvasCard';
import { CanvasFormatModal } from './ad-creatives/CanvasFormatModal';
import { CanvasDesignEditor, CanvasLibraryImage } from './ad-creatives/CanvasDesignEditor';
import {
  conceptToCanvasDocument,
  createBlankCanvasDocument,
  deleteCanvasDesignFromProject,
  loadSavedCanvasDesigns,
  saveCanvasDesignToProject,
} from '../../services/canvasEditorService';
import { CanvasDocument, CanvasFormatPreset } from '../../types/canvasEditor';

const PLACEMENT_OPTIONS: Array<{
  id: string;
  label: string;
  sub: string;
  ratio: AdAspectRatio;
}> = [
  { id: 'social_feed', label: 'Social Feed (1:1)', sub: '1080 × 1080 px', ratio: '1:1' },
  { id: 'portrait_feed', label: 'Portrait Feed (4:5)', sub: '1080 × 1350 px', ratio: '4:5' },
  { id: 'stories_reels', label: 'Stories & Reels (9:16)', sub: '1080 × 1920 px', ratio: '9:16' },
  { id: 'link_banner', label: 'Link Share (1.91:1)', sub: '1200 × 628 px', ratio: '1.91:1' },
];

const OBJECTIVE_OPTIONS = [
  'Generate Qualified Leads',
  'Direct Offer Conversion',
  'Book Strategy Calls',
  'Drive Funnel Landing Traffic',
];

const DIRECTION_OPTIONS: Array<{
  id: string;
  label: string;
  shortDesc: string;
  styleType: AdStyleType;
}> = AD_STYLE_TEMPLATES.map((tpl) => ({
  id: tpl.label,
  label: tpl.label,
  shortDesc: tpl.shortDesc,
  styleType: tpl.id,
}));

export const NovaDesignView: React.FC<{ isDark?: boolean }> = ({ isDark = false }) => {
  const { blueprint, profile } = useBrandContext();
  const { user, credits, syncCreditsBalance } = useAuth();

  const [ctxRefreshKey, setCtxRefreshKey] = useState(0);
  const directorCtx = useMemo(() => {
    void ctxRefreshKey;
    return resolveCreativeDirectorContext(blueprint, profile, user?.email);
  }, [blueprint, profile, user?.email, ctxRefreshKey]);

  const projectId = directorCtx.projectId || 'proj_default';
  const businessName = directorCtx.businessName;
  const brandLogoUrl = directorCtx.brandAssets?.logoUrl;

  const [studioMode, setStudioMode] = useState<'director' | 'split_studio' | 'canvas_only'>('split_studio');
  const [rightView, setRightView] = useState<'canvas' | 'copy_utm'>('canvas');

  const [wizardStep, setWizardStep] = useState<1 | 2 | 3>(1);
  const [selectedPlacementId, setSelectedPlacementId] = useState<string>('social_feed');
  const [selectedObjective, setSelectedObjective] = useState<string>(OBJECTIVE_OPTIONS[0]);
  const [selectedVisualDirection, setSelectedVisualDirection] = useState<string>(DIRECTION_OPTIONS[0].label);
  const [selectedAssetTags, setSelectedAssetTags] = useState<string[]>(['brand_logo', 'brand_hero', 'price_offer']);
  const [creativeBrief, setCreativeBrief] = useState<string>('');

  const [concepts, setConcepts] = useState<CreativeConcept[]>(() =>
    buildDefaultConceptsFromContext(directorCtx)
  );
  const [activeConceptId, setActiveConceptId] = useState<string>('concept-1');
  const [undoStack, setUndoStack] = useState<CreativeConcept[][]>([]);

  const [savedSessions, setSavedSessions] = useState<SavedCreativeSession[]>(() =>
    loadSavedCreativeSessions(projectId)
  );
  const [publishedSiteUrl, setPublishedSiteUrl] = useState<string>(
    `${typeof window !== 'undefined' ? window.location.origin : ''}/site/${projectId}`
  );

  const [isSynthesizing, setIsSynthesizing] = useState(false);
  const [isTweaking, setIsTweaking] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [copiedState, setCopiedState] = useState<'none' | 'png' | 'copy' | 'utm'>('none');
  const [tweakInput, setTweakInput] = useState('');
  const [lastAiNote, setLastAiNote] = useState<string>('');

  const [showCustomizerModal, setShowCustomizerModal] = useState(false);
  const [editingCategoryKey, setEditingCategoryKey] = useState<CuratedPhotoCategory>(() =>
    inferPhotoCategory(directorCtx.industryNiche)
  );
  const [customImageUrlInput, setCustomImageUrlInput] = useState('');

  const [showScratchFormatModal, setShowScratchFormatModal] = useState(false);
  const [canvasEditorDoc, setCanvasEditorDoc] = useState<CanvasDocument | null>(null);
  const [savedCanvasDesigns, setSavedCanvasDesigns] = useState<CanvasDocument[]>(() =>
    loadSavedCanvasDesigns(projectId)
  );

  const canvasRef = useRef<HTMLDivElement>(null);
  const batchRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setSavedSessions(loadSavedCreativeSessions(projectId));
    setSavedCanvasDesigns(loadSavedCanvasDesigns(projectId));
    let cancelled = false;
    resolveProjectPublishedUrl(projectId).then((url) => {
      if (!cancelled && url) setPublishedSiteUrl(url);
    });
    return () => {
      cancelled = true;
    };
  }, [projectId]);

  const activeConcept = useMemo(
    () => concepts.find((c) => c.id === activeConceptId) || concepts[0],
    [concepts, activeConceptId]
  );

  const pushUndoSnapshot = (prevConcepts: CreativeConcept[]) => {
    setUndoStack((stack) => [...stack.slice(-11), prevConcepts]);
  };

  const handleUndo = () => {
    setUndoStack((stack) => {
      if (stack.length === 0) return stack;
      const previous = stack[stack.length - 1];
      setConcepts(previous);
      if (previous.length > 0 && !previous.some((c) => c.id === activeConceptId)) {
        setActiveConceptId(previous[0].id);
      }
      toast.info('Reverted last creative edit.');
      return stack.slice(0, -1);
    });
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) {
        const tag = (e.target as HTMLElement)?.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA') return;
        if (undoStack.length > 0) {
          e.preventDefault();
          handleUndo();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const updateActiveConcept = (
    updater: (c: CreativeConcept) => CreativeConcept,
    recordUndo = false
  ) => {
    setConcepts((prev) => {
      if (recordUndo) pushUndoSnapshot(prev);
      return prev.map((c) => (c.id === activeConcept.id ? updater(c) : c));
    });
  };

  const handleSyncFromBrandContext = () => {
    setCtxRefreshKey((k) => k + 1);
    const freshCtx = resolveCreativeDirectorContext(blueprint, profile, user?.email);
    pushUndoSnapshot(concepts);
    const fresh = buildDefaultConceptsFromContext(freshCtx);
    setConcepts(fresh);
    setActiveConceptId(fresh[0].id);
    setEditingCategoryKey(inferPhotoCategory(freshCtx.industryNiche));
    toast.success(`Synced workspace creatives with ${freshCtx.businessName}.`);
  };

  const handleGenerateConcepts = async () => {
    const placement = PLACEMENT_OPTIONS.find((p) => p.id === selectedPlacementId) || PLACEMENT_OPTIONS[0];
    setIsSynthesizing(true);
    try {
      const result = await aiGenerateAdConcepts({
        context: directorCtx,
        formatPlacement: placement.label,
        preferredRatio: placement.ratio,
        objective: selectedObjective,
        visualDirection: selectedVisualDirection,
        selectedAssetTags,
        creativeBrief,
        targetLandingUrl: publishedSiteUrl,
      });

      if (typeof result.remainingCredits === 'number') {
        syncCreditsBalance(result.remainingCredits);
      }

      pushUndoSnapshot(concepts);
      setConcepts(result.concepts);
      setActiveConceptId(result.concepts[0].id);
      setLastAiNote(
        `Generated ${result.concepts.length} tailored concepts for ${businessName} targeting ${directorCtx.targetAudience}.`
      );

      const newSession: SavedCreativeSession = {
        id: `sess_${Date.now()}`,
        projectId,
        name: `${businessName} — ${selectedObjective}`,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        objective: selectedObjective,
        visualDirection: selectedVisualDirection,
        concepts: result.concepts,
        activeConceptId: result.concepts[0].id,
      };
      setSavedSessions(saveCreativeSessionToProject(projectId, newSession));
      toast.success(`Generated ${result.concepts.length} AI ad concepts.`);
    } catch (err: any) {
      toast.error(err?.message || 'Failed to generate ad creatives.');
    } finally {
      setIsSynthesizing(false);
    }
  };

  const handleSendTweak = async (promptOverride?: string) => {
    const promptText = (promptOverride ?? tweakInput).trim();
    if (!promptText || !activeConcept) return;
    if (!promptOverride) setTweakInput('');

    setIsTweaking(true);
    try {
      const res = await aiTweakAdCreative({
        context: directorCtx,
        concept: activeConcept,
        prompt: promptText,
      });

      if (typeof res.remainingCredits === 'number') {
        syncCreditsBalance(res.remainingCredits);
      }

      updateActiveConcept(
        (c) => ({
          ...c,
          ...res.updates,
          palette: res.updates.palette ? { ...c.palette, ...res.updates.palette } : c.palette,
        }),
        true
      );
      setLastAiNote(res.explanation);
      toast.success(res.explanation);
    } catch (err: any) {
      toast.error(err?.message || 'Failed to apply AI tweak.');
    } finally {
      setIsTweaking(false);
    }
  };

  const handleSaveCurrentSession = () => {
    const session: SavedCreativeSession = {
      id: `sess_${Date.now()}`,
      projectId,
      name: `${activeConcept.title} (${businessName})`,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      objective: selectedObjective,
      visualDirection: selectedVisualDirection,
      concepts,
      activeConceptId: activeConcept.id,
    };
    setSavedSessions(saveCreativeSessionToProject(projectId, session));
    toast.success('Saved creative set to project library.');
  };

  const handleLoadSession = (sess: SavedCreativeSession) => {
    if (!sess.concepts?.length) return;
    pushUndoSnapshot(concepts);
    setConcepts(sess.concepts);
    setActiveConceptId(sess.activeConceptId || sess.concepts[0].id);
    setSelectedObjective(sess.objective || OBJECTIVE_OPTIONS[0]);
    setSelectedVisualDirection(sess.visualDirection || DIRECTION_OPTIONS[0].label);
    toast.success(`Loaded "${sess.name}".`);
  };

  const handleDeleteSession = (sessionId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setSavedSessions(deleteCreativeSessionFromProject(projectId, sessionId));
    toast.info('Removed saved creative set.');
  };

  const handleExportPng = async () => {
    if (!canvasRef.current || !activeConcept) return;
    setIsExporting(true);
    try {
      const dataUrl = await toPng(canvasRef.current, {
        quality: 1,
        pixelRatio: 2,
        cacheBust: true,
        skipFonts: true,
      });
      const spec = AD_FORMAT_SPECS[activeConcept.format] || AD_FORMAT_SPECS['1:1'];
      const link = document.createElement('a');
      link.download = `${businessName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${spec.fileSlug}.png`;
      link.href = dataUrl;
      link.click();
      toast.success(`Exported ${spec.label} PNG (2x).`);
    } catch {
      toast.error('Export failed. Try using a local or uploaded image asset.');
    } finally {
      setIsExporting(false);
    }
  };

  const handleCopyPng = async () => {
    if (!canvasRef.current) return;
    try {
      const blob = await toBlob(canvasRef.current, {
        pixelRatio: 2,
        cacheBust: true,
        skipFonts: true,
      });
      if (blob && navigator.clipboard) {
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
        setCopiedState('png');
        setTimeout(() => setCopiedState('none'), 2200);
        toast.success('Creative PNG copied to clipboard.');
      }
    } catch {
      toast.error('Clipboard copy unavailable; use PNG download instead.');
    }
  };

  const handleExportAllZip = async () => {
    if (!activeConcept) return;
    setIsExporting(true);
    try {
      const zip = new JSZip();
      const slug = businessName.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'creative';
      const folder = zip.folder(`${slug}-ad-kit`);

      let capturedCount = 0;
      for (const ratio of BATCH_EXPORT_FORMATS) {
        const node = batchRefs.current[ratio];
        if (!node) continue;
        const spec = AD_FORMAT_SPECS[ratio];
        const dataUrl = await toPng(node, {
          quality: 0.96,
          pixelRatio: 2,
          cacheBust: true,
          skipFonts: true,
        });
        const base64 = dataUrl.split(',')[1];
        if (base64) {
          folder?.file(`${slug}-${spec.fileSlug}.png`, base64, { base64: true });
          capturedCount += 1;
        }
      }

      const utmUrl = buildUtmLink(
        publishedSiteUrl,
        activeConcept.utmCampaignSlug,
        'paid_social',
        activeConcept.id
      );

      const specText = [
        `${businessName} — Ad Creative Campaign Kit`,
        `Concept: ${activeConcept.title}`,
        `Destination URL (UTM): ${utmUrl}`,
        ``,
        `PRIMARY AD BODY COPY:`,
        activeConcept.primaryAdText || activeConcept.subheadline,
        ``,
        `CREATIVE HEADLINE:`,
        activeConcept.headline,
        ``,
        `SUBHEADLINE:`,
        activeConcept.subheadline,
        ``,
        `CTA LABEL:`,
        activeConcept.ctaText,
        ``,
        `INCLUDED PNG FILES (${capturedCount} placements):`,
        ...BATCH_EXPORT_FORMATS.map((r) => `- ${slug}-${AD_FORMAT_SPECS[r].fileSlug}.png (${AD_FORMAT_SPECS[r].pixelDims})`),
      ].join('\n');

      folder?.file('ad-copy-and-utm.txt', specText);

      const content = await zip.generateAsync({ type: 'blob' });
      const link = document.createElement('a');
      link.href = URL.createObjectURL(content);
      link.download = `${slug}-multi-size-ad-kit.zip`;
      link.click();
      toast.success(`Downloaded ZIP kit (${capturedCount} ad sizes + copy spec).`);
    } catch {
      toast.error('Failed to package multi-size ZIP archive.');
    } finally {
      setIsExporting(false);
    }
  };

  const handleLocalImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      toast.error('Please upload a valid PNG, JPG, or WebP image.');
      return;
    }
    const reader = new FileReader();
    reader.onload = (ev) => {
      const dataUrl = typeof ev.target?.result === 'string' ? ev.target.result : '';
      const safe = sanitizeSafeImageUrl(dataUrl);
      if (safe) {
        updateActiveConcept((c) => ({ ...c, bgImageUrl: safe }), true);
        toast.success('Uploaded image applied to canvas.');
      }
    };
    reader.readAsDataURL(file);
  };

  const activeSpec = AD_FORMAT_SPECS[activeConcept.format] || AD_FORMAT_SPECS['1:1'];
  const fullUtmUrl = buildUtmLink(
    publishedSiteUrl,
    activeConcept.utmCampaignSlug,
    'paid_social',
    activeConcept.id
  );

  const availableCanvasImages = useMemo<CanvasLibraryImage[]>(() => {
    const items: CanvasLibraryImage[] = [];
    if (brandLogoUrl) {
      items.push({ id: 'brand-logo', label: `${businessName} Logo`, url: brandLogoUrl, source: 'Brand Kit' });
    }
    if (directorCtx.brandAssets?.heroUrl) {
      items.push({ id: 'brand-hero', label: 'Brand Hero Image', url: directorCtx.brandAssets.heroUrl, source: 'Brand Kit' });
    }
    (directorCtx.brandAssets?.gallery || []).forEach((g) => {
      items.push({ id: `brand-${g.id}`, label: g.label, url: g.url, source: 'Brand Kit' });
    });
    concepts.forEach((c, idx) => {
      if (c.bgImageUrl) {
        items.push({ id: `concept-img-${c.id}`, label: `AI Concept ${idx + 1}`, url: c.bgImageUrl, source: 'AI Studio' });
      }
    });
    return items;
  }, [brandLogoUrl, businessName, concepts, directorCtx.brandAssets]);

  const handleOpenScratchCanvas = (params: {
    preset: CanvasFormatPreset;
    customWidth?: number;
    customHeight?: number;
    name: string;
  }) => {
    const blankDoc = createBlankCanvasDocument(params);
    setShowScratchFormatModal(false);
    setCanvasEditorDoc(blankDoc);
  };

  const handleOpenConceptInCanvas = () => {
    if (!activeConcept) return;
    const loadedDoc = conceptToCanvasDocument(
      activeConcept,
      businessName,
      selectedAssetTags.includes('brand_logo') ? brandLogoUrl : undefined
    );
    setCanvasEditorDoc(loadedDoc);
  };

  const handleSaveCanvasDocument = (nextDoc: CanvasDocument) => {
    setSavedCanvasDesigns(saveCanvasDesignToProject(projectId, nextDoc));
    setCanvasEditorDoc(nextDoc);
  };

  // Unified NovaContentAI surface tokens aligned with isDark
  const shellBg = isDark ? 'bg-[#09090b] text-zinc-100' : 'bg-[#F8F7F4] text-[#17191D]';
  const surfaceBg = isDark ? 'bg-zinc-900' : 'bg-white';
  const subtleBg = isDark ? 'bg-zinc-950' : 'bg-[#F8F7F4]';
  const borderCol = isDark ? 'border-zinc-800' : 'border-[#E8E4DC]';
  const mutedText = isDark ? 'text-zinc-400' : 'text-[#777A80]';
  const primaryBtn = isDark
    ? 'bg-white hover:bg-zinc-200 text-[#17191D]'
    : 'bg-[#17191D] hover:bg-[#262930] text-white';

  if (canvasEditorDoc) {
    return (
      <CanvasDesignEditor
        initialDoc={canvasEditorDoc}
        businessName={businessName}
        brandAccentColor={directorCtx.colors.primary || '#FF9B35'}
        availableImages={availableCanvasImages}
        isDark={isDark}
        onBack={() => setCanvasEditorDoc(null)}
        onSaveDocument={handleSaveCanvasDocument}
      />
    );
  }

  return (
    <div className={cn('h-full min-h-0 flex-1 flex flex-col overflow-hidden', shellBg)}>
      {/* TOP BAR */}
      <header
        className={cn(
          'h-16 border-b px-4 sm:px-6 flex items-center justify-between gap-3 shrink-0',
          surfaceBg,
          borderCol
        )}
      >
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-2xl bg-nc-gradient text-white font-black text-xs flex items-center justify-center shrink-0 shadow-xs">
            AC
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 min-w-0">
              <h1 className="text-sm font-bold tracking-tight truncate">Ads Creative Studio</h1>
              <span className={cn('hidden sm:inline text-xs font-semibold truncate', mutedText)}>
                · {businessName}
              </span>
            </div>
            <p className={cn('text-[11px] truncate', mutedText)}>
              {directorCtx.industryNiche} · {directorCtx.targetAudience}
            </p>
          </div>
        </div>

        {/* Mode Switcher */}
        <div
          className={cn(
            'hidden md:flex items-center p-1 rounded-full border shrink-0',
            subtleBg,
            borderCol
          )}
        >
          {[
            { id: 'director', label: 'Brief & AI Director' },
            { id: 'split_studio', label: 'Split Studio' },
            { id: 'canvas_only', label: 'Canvas Editor' },
          ].map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setStudioMode(m.id as any)}
              className={cn(
                'px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer',
                studioMode === m.id
                  ? primaryBtn
                  : cn(mutedText, isDark ? 'hover:text-white' : 'hover:text-[#17191D]')
              )}
            >
              {m.label}
            </button>
          ))}
        </div>

        {/* Right Actions */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setShowScratchFormatModal(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-nc-gradient hover:opacity-95 text-white text-xs font-bold transition-opacity whitespace-nowrap shrink-0 cursor-pointer shadow-xs"
          >
            <PenTool className="w-3.5 h-3.5" />
            <span>Start from Scratch</span>
          </button>
          <button
            type="button"
            onClick={handleUndo}
            disabled={undoStack.length === 0}
            className={cn(
              'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-40',
              subtleBg,
              borderCol,
              isDark ? 'hover:bg-zinc-800 text-zinc-200' : 'hover:bg-[#F2EFE9] text-[#17191D]'
            )}
            title="Undo last edit (Ctrl/Cmd+Z)"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span className="hidden lg:inline">Undo</span>
          </button>

          <button
            type="button"
            onClick={handleSaveCurrentSession}
            className={cn(
              'inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 cursor-pointer',
              subtleBg,
              borderCol,
              isDark ? 'hover:bg-zinc-800 text-zinc-200' : 'hover:bg-[#F2EFE9] text-[#17191D]'
            )}
          >
            <Layers className="w-3.5 h-3.5 text-[#FF9B35]" />
            <span>Save Set</span>
          </button>

          <span
            className={cn(
              'px-3 py-1.5 rounded-full text-xs font-semibold tabular-nums border whitespace-nowrap shrink-0',
              isDark
                ? 'bg-zinc-950 border-zinc-800 text-zinc-200'
                : 'bg-[#F8F7F4] border-[#E8E4DC] text-[#17191D]'
            )}
          >
            {credits} cr
          </span>
        </div>
      </header>

      {/* WORKSPACE GRID */}
      <div className="flex-1 min-h-0 flex overflow-hidden">
        {/* 1. LEFT SIDEBAR: Brand Context & Saved Sets */}
        <aside
          className={cn(
            'w-64 border-r hidden lg:flex flex-col shrink-0 overflow-hidden',
            surfaceBg,
            borderCol
          )}
        >
          <div className={cn('p-3.5 border-b space-y-3', borderCol)}>
            <button
              type="button"
              onClick={() => {
                setWizardStep(1);
                setStudioMode('split_studio');
              }}
              className={cn(
                'w-full py-2.5 px-4 rounded-full text-xs font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap',
                primaryBtn
              )}
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New Creative Brief</span>
            </button>

            <button
              type="button"
              onClick={() => setShowScratchFormatModal(true)}
              className="w-full py-2.5 px-4 rounded-full bg-nc-gradient hover:opacity-95 text-white text-xs font-bold flex items-center justify-center gap-2 transition-opacity cursor-pointer whitespace-nowrap shadow-xs"
            >
              <PenTool className="w-3.5 h-3.5" />
              <span>Start from Scratch</span>
            </button>

            <div className={cn('p-3 rounded-2xl border space-y-1.5', subtleBg, borderCol)}>
              <div className="flex items-center justify-between gap-2">
                <span className={cn('text-[10px] font-bold uppercase tracking-wider', mutedText)}>
                  Brand Foundation
                </span>
                <button
                  type="button"
                  onClick={handleSyncFromBrandContext}
                  className="text-[11px] font-semibold text-[#FF9B35] hover:text-[#F36D78] inline-flex items-center gap-1 cursor-pointer transition-colors"
                >
                  <RefreshCw className="w-3 h-3" />
                  <span>Sync</span>
                </button>
              </div>
              <p className="text-xs font-bold truncate">{businessName}</p>
              <p className={cn('text-[11px] line-clamp-2 leading-snug', mutedText)}>
                {directorCtx.coreOffer} ({directorCtx.pricePoint})
              </p>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-3 space-y-2">
            <div className="flex items-center justify-between px-1">
              <span className={cn('text-[10px] font-bold uppercase tracking-wider', mutedText)}>
                Saved Creative Sets ({savedSessions.length})
              </span>
            </div>

            {savedSessions.length === 0 ? (
              <div className={cn('p-3 rounded-2xl border text-[11px] leading-relaxed', subtleBg, borderCol, mutedText)}>
                Generate concepts or click <strong>Save Set</strong> to store campaign variations for this workspace.
              </div>
            ) : (
              savedSessions.map((sess) => (
                <div
                  key={sess.id}
                  onClick={() => handleLoadSession(sess)}
                  className={cn(
                    'group p-3 rounded-2xl border transition-colors cursor-pointer space-y-1',
                    subtleBg,
                    borderCol,
                    isDark ? 'hover:border-zinc-700' : 'hover:border-[#17191D]/30 hover:bg-[#F2EFE9]/50'
                  )}
                >
                  <div className="flex items-start justify-between gap-1.5">
                    <span className="text-xs font-semibold line-clamp-1">{sess.name}</span>
                    <button
                      type="button"
                      onClick={(e) => handleDeleteSession(sess.id, e)}
                      className={cn(
                        'p-1 rounded-full opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer',
                        isDark ? 'hover:bg-zinc-800 text-zinc-400' : 'hover:bg-[#E8E4DC] text-[#777A80]'
                      )}
                      aria-label="Delete saved creative set"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                  <div className={cn('flex items-center justify-between text-[10px]', mutedText)}>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-2.5 h-2.5" />
                      {new Date(sess.updatedAt).toLocaleDateString()}
                    </span>
                    <span className="tabular-nums">{sess.concepts.length} ads</span>
                  </div>
                </div>
              ))
            )}

            {/* Saved Custom Canvas Designs */}
            <div className={cn('pt-3 mt-3 border-t space-y-2', borderCol)}>
              <div className="flex items-center justify-between px-1">
                <span className={cn('text-[10px] font-bold uppercase tracking-wider', mutedText)}>
                  Canvas Designs ({savedCanvasDesigns.length})
                </span>
              </div>

              {savedCanvasDesigns.length === 0 ? (
                <div className={cn('p-3 rounded-2xl border text-[11px] leading-relaxed', subtleBg, borderCol, mutedText)}>
                  Designs created from scratch or customized in Canvas Editor appear here.
                </div>
              ) : (
                savedCanvasDesigns.map((design) => (
                  <div
                    key={design.id}
                    onClick={() => setCanvasEditorDoc(design)}
                    className={cn(
                      'group p-3 rounded-2xl border transition-colors cursor-pointer space-y-1',
                      subtleBg,
                      borderCol,
                      isDark ? 'hover:border-zinc-700' : 'hover:border-[#17191D]/30 hover:bg-[#F2EFE9]/50'
                    )}
                  >
                    <div className="flex items-start justify-between gap-1.5">
                      <span className="text-xs font-semibold line-clamp-1">{design.name}</span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSavedCanvasDesigns(deleteCanvasDesignFromProject(projectId, design.id));
                          toast.info('Removed saved canvas design.');
                        }}
                        className={cn(
                          'p-1 rounded-full opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer',
                          isDark ? 'hover:bg-zinc-800 text-zinc-400' : 'hover:bg-[#E8E4DC] text-[#777A80]'
                        )}
                        aria-label="Delete saved canvas design"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                    <div className={cn('flex items-center justify-between text-[10px]', mutedText)}>
                      <span className="font-mono tabular-nums">
                        {design.width} × {design.height}
                      </span>
                      <span className="tabular-nums">{design.elements.length} layers</span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </aside>

        {/* 2. DIRECTOR COLUMN: 3-Step Campaign Brief + Concepts + AI Tweak */}
        {studioMode !== 'canvas_only' && (
          <section
            className={cn(
              'flex flex-col border-r min-w-0 overflow-hidden',
              studioMode === 'director' ? 'flex-1 max-w-3xl mx-auto w-full border-r-0' : 'w-full md:w-[44%] lg:w-[420px] xl:w-[460px] shrink-0',
              borderCol
            )}
          >
            <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-5">
              {/* Stepper Header */}
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-xs font-bold uppercase tracking-wider">Campaign Setup</h2>
                <div className="flex items-center gap-1.5">
                  {([1, 2, 3] as const).map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setWizardStep(s)}
                      className={cn(
                        'px-3 py-1 rounded-full text-[11px] font-bold transition-colors cursor-pointer tabular-nums whitespace-nowrap',
                        wizardStep === s
                          ? primaryBtn
                          : cn(subtleBg, borderCol, 'border', mutedText)
                      )}
                    >
                      Step {s}
                    </button>
                  ))}
                </div>
              </div>

              {/* Step 1: Placement & Ratio */}
              {wizardStep === 1 && (
                <div className={cn('p-4 rounded-3xl border space-y-3.5 shadow-2xs', surfaceBg, borderCol)}>
                  <div>
                    <h3 className="text-xs font-bold">1. Primary Ad Placement &amp; Aspect Ratio</h3>
                    <p className={cn('text-[11px] mt-0.5', mutedText)}>
                      Choose your lead placement. All 5 sizes remain available in multi-size ZIP export.
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    {PLACEMENT_OPTIONS.map((opt) => {
                      const active = selectedPlacementId === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => {
                            setSelectedPlacementId(opt.id);
                            updateActiveConcept((c) => ({ ...c, format: opt.ratio, formatLabel: opt.label }));
                          }}
                          className={cn(
                            'p-3 rounded-2xl border text-left transition-colors cursor-pointer',
                            active
                              ? isDark
                                ? 'border-[#FF9B35] bg-[#FF9B35]/10'
                                : 'border-[#17191D] bg-[#F8F7F4] ring-1 ring-[#17191D]'
                              : cn(subtleBg, borderCol, isDark ? 'hover:border-zinc-700' : 'hover:border-[#17191D]/30')
                          )}
                        >
                          <div className="text-xs font-bold">{opt.label}</div>
                          <div className={cn('text-[10px] font-mono tabular-nums mt-0.5', mutedText)}>
                            {opt.sub}
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex justify-end pt-1">
                    <button
                      type="button"
                      onClick={() => setWizardStep(2)}
                      className={cn('px-4 py-2 rounded-full text-xs font-bold cursor-pointer whitespace-nowrap transition-colors', primaryBtn)}
                    >
                      Next: Objective &amp; Direction →
                    </button>
                  </div>
                </div>
              )}

              {/* Step 2: Objective & Art Direction */}
              {wizardStep === 2 && (
                <div className={cn('p-4 rounded-3xl border space-y-4 shadow-2xs', surfaceBg, borderCol)}>
                  <div>
                    <h3 className="text-xs font-bold">2. Objective &amp; Visual Art Direction</h3>
                    <p className={cn('text-[11px] mt-0.5', mutedText)}>
                      Guide angle selection and visual composition hierarchy.
                    </p>
                  </div>

                  <div className="space-y-2">
                    <label className={cn('text-[11px] font-semibold block', mutedText)}>
                      Conversion Objective
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      {OBJECTIVE_OPTIONS.map((obj) => (
                        <button
                          key={obj}
                          type="button"
                          onClick={() => setSelectedObjective(obj)}
                          className={cn(
                            'p-2.5 rounded-2xl border text-left text-xs font-semibold transition-colors cursor-pointer',
                            selectedObjective === obj
                              ? isDark
                                ? 'border-[#FF9B35] bg-[#FF9B35]/10'
                                : 'border-[#17191D] bg-[#F8F7F4] ring-1 ring-[#17191D]'
                              : cn(subtleBg, borderCol)
                          )}
                        >
                          {obj}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <label className={cn('text-[11px] font-semibold block', mutedText)}>
                      Layout Template ({DIRECTION_OPTIONS.length} High-Converting Frameworks)
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      {DIRECTION_OPTIONS.map((dir) => (
                        <button
                          key={dir.id}
                          type="button"
                          onClick={() => {
                            setSelectedVisualDirection(dir.label);
                            updateActiveConcept((c) => ({ ...c, styleType: dir.styleType }), true);
                          }}
                          className={cn(
                            'p-2.5 rounded-2xl border text-left transition-colors cursor-pointer space-y-0.5',
                            activeConcept.styleType === dir.styleType || selectedVisualDirection === dir.label
                              ? isDark
                                ? 'border-[#FF9B35] bg-[#FF9B35]/10'
                                : 'border-[#17191D] bg-[#F8F7F4] ring-1 ring-[#17191D]'
                              : cn(subtleBg, borderCol)
                          )}
                        >
                          <div className="text-xs font-semibold">{dir.label}</div>
                          <div className={cn('text-[10px] leading-snug line-clamp-1', mutedText)}>
                            {dir.shortDesc}
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-1">
                    <button
                      type="button"
                      onClick={() => setWizardStep(1)}
                      className={cn('text-xs font-semibold cursor-pointer', mutedText)}
                    >
                      ← Back
                    </button>
                    <button
                      type="button"
                      onClick={() => setWizardStep(3)}
                      className={cn('px-4 py-2 rounded-full text-xs font-bold cursor-pointer whitespace-nowrap transition-colors', primaryBtn)}
                    >
                      Next: Brand Assets &amp; Generate →
                    </button>
                  </div>
                </div>
              )}

              {/* Step 3: Brand Inputs, Brief Note & Generate */}
              {wizardStep === 3 && (
                <div className={cn('p-4 rounded-3xl border space-y-4 shadow-2xs', surfaceBg, borderCol)}>
                  <div>
                    <h3 className="text-xs font-bold">3. Brand Context &amp; Creative Angle</h3>
                    <p className={cn('text-[11px] mt-0.5', mutedText)}>
                      Include specific brand elements or steer the campaign hook before generating.
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    {[
                      { id: 'brand_logo', label: 'Brand Logo Lockup' },
                      { id: 'brand_hero', label: 'Brand Kit Visuals' },
                      { id: 'price_offer', label: `Offer (${directorCtx.pricePoint})` },
                      { id: 'guarantee', label: 'Risk-Free Guarantee' },
                    ].map((tag) => {
                      const checked = selectedAssetTags.includes(tag.id);
                      return (
                        <button
                          key={tag.id}
                          type="button"
                          onClick={() =>
                            setSelectedAssetTags((prev) =>
                              prev.includes(tag.id)
                                ? prev.filter((x) => x !== tag.id)
                                : [...prev, tag.id]
                            )
                          }
                          className={cn(
                            'p-2.5 rounded-2xl border text-left text-xs font-semibold flex items-center justify-between cursor-pointer',
                            checked
                              ? isDark
                                ? 'border-[#FF9B35] bg-[#FF9B35]/10'
                                : 'border-[#17191D] bg-[#F8F7F4] ring-1 ring-[#17191D]'
                              : cn(subtleBg, borderCol, mutedText)
                          )}
                        >
                          <span className="truncate">{tag.label}</span>
                          {checked && <Check className="w-3.5 h-3.5 text-[#FF9B35] shrink-0" />}
                        </button>
                      );
                    })}
                  </div>

                  <div className="space-y-1.5">
                    <label className={cn('text-[11px] font-semibold block', mutedText)}>
                      Optional Creative Note (offer deadline, specific pain point, persona)
                    </label>
                    <textarea
                      rows={2}
                      value={creativeBrief}
                      onChange={(e) => setCreativeBrief(e.target.value)}
                      placeholder="e.g., Focus on cutting manual onboarding time in half for agencies..."
                      className={cn(
                        'w-full rounded-2xl border p-3 text-xs focus:outline-none focus:border-[#FF9B35]',
                        subtleBg,
                        borderCol
                      )}
                    />
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setWizardStep(2)}
                      className={cn('text-xs font-semibold cursor-pointer', mutedText)}
                    >
                      ← Back
                    </button>
                    <button
                      type="button"
                      onClick={handleGenerateConcepts}
                      disabled={isSynthesizing}
                      className="px-4 py-2 rounded-full bg-nc-gradient hover:opacity-95 text-white text-xs font-bold inline-flex items-center gap-2 transition-opacity cursor-pointer disabled:opacity-50 whitespace-nowrap shadow-xs"
                    >
                      <Sparkles className={cn('w-3.5 h-3.5', isSynthesizing && 'animate-spin')} />
                      <span>
                        {isSynthesizing ? 'Generating 5 Concepts...' : 'Generate 5 AI Concepts (5 cr)'}
                      </span>
                    </button>
                  </div>
                </div>
              )}

              {/* Quick Generate Action Always Visible Below Compacted Step 1/2 */}
              {wizardStep !== 3 && (
                <button
                  type="button"
                  onClick={handleGenerateConcepts}
                  disabled={isSynthesizing}
                  className="w-full py-2.5 px-4 rounded-full bg-nc-gradient hover:opacity-95 text-white text-xs font-bold inline-flex items-center justify-center gap-2 transition-opacity cursor-pointer disabled:opacity-50 shadow-xs"
                >
                  <Sparkles className={cn('w-3.5 h-3.5', isSynthesizing && 'animate-spin')} />
                  <span>
                    {isSynthesizing
                      ? 'Generating 5 Tailored Concepts...'
                      : `Generate 5 AI Concepts for ${businessName} (5 cr)`}
                  </span>
                </button>
              )}

              {/* Generated Concepts Selector */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <h3 className={cn('text-[11px] font-bold uppercase tracking-wider', mutedText)}>
                    Active Creative Concepts ({concepts.length})
                  </h3>
                  {lastAiNote && (
                    <span className="text-[11px] text-[#FF9B35] font-semibold truncate max-w-[200px]">
                      AI Synced
                    </span>
                  )}
                </div>

                {lastAiNote && (
                  <div className={cn('p-3 rounded-2xl border text-[11px] leading-relaxed', subtleBg, borderCol)}>
                    {lastAiNote}
                  </div>
                )}

                <div className="space-y-2">
                  {concepts.map((concept, idx) => {
                    const isSelected = concept.id === activeConcept.id;
                    return (
                      <button
                        key={concept.id}
                        type="button"
                        onClick={() => setActiveConceptId(concept.id)}
                        className={cn(
                          'w-full p-3 rounded-2xl border text-left transition-all cursor-pointer space-y-1',
                          isSelected
                            ? isDark
                              ? 'bg-[#FF9B35]/10 border-[#FF9B35]'
                              : 'bg-white border-[#17191D] ring-1 ring-[#17191D] shadow-xs'
                            : cn(surfaceBg, borderCol, isDark ? 'hover:border-zinc-700' : 'hover:border-[#17191D]/30')
                        )}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold truncate">
                            {idx + 1}. {concept.title}
                          </span>
                          <span className={cn('text-[10px] font-mono tabular-nums shrink-0', mutedText)}>
                            {concept.format}
                          </span>
                        </div>
                        <p className={cn('text-[11px] line-clamp-1', mutedText)}>
                          {concept.headline}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Bottom AI Art Director Prompt Bar */}
            <div className={cn('p-3.5 border-t space-y-2 shrink-0', surfaceBg, borderCol)}>
              <div className="flex flex-wrap gap-1.5">
                {[
                  'Make headline punchier',
                  'Highlight 30-day guarantee',
                  'Switch to editorial light ivory',
                ].map((quick) => (
                  <button
                    key={quick}
                    type="button"
                    disabled={isTweaking}
                    onClick={() => handleSendTweak(quick)}
                    className={cn(
                      'px-2.5 py-1 rounded-full text-[10px] font-semibold border transition-colors cursor-pointer disabled:opacity-50',
                      subtleBg,
                      borderCol,
                      isDark ? 'hover:text-white' : 'hover:text-[#17191D] hover:bg-[#F2EFE9]'
                    )}
                  >
                    {quick}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={tweakInput}
                  onChange={(e) => setTweakInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !isTweaking) handleSendTweak();
                  }}
                  placeholder="Direct AI refinement (e.g., Target agency founders, 1 cr)..."
                  className={cn(
                    'flex-1 rounded-full border px-4 py-2 text-xs focus:outline-none focus:border-[#FF9B35]',
                    subtleBg,
                    borderCol
                  )}
                />
                <button
                  type="button"
                  disabled={isTweaking || !tweakInput.trim()}
                  onClick={() => handleSendTweak()}
                  className={cn('p-2.5 rounded-full transition-colors cursor-pointer disabled:opacity-40 shrink-0', primaryBtn)}
                  title="Apply AI Refinement (1 Credit)"
                >
                  {isTweaking ? (
                    <RefreshCw className="w-4 h-4 animate-spin" />
                  ) : (
                    <Send className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>
          </section>
        )}

        {/* 3. RIGHT WORKSPACE: Interactive Canvas + Multi-Size ZIP + Copy & UTM */}
        {studioMode !== 'director' && (
          <main className="flex-1 min-w-0 flex flex-col overflow-hidden">
            {/* Canvas Top Controls */}
            <div
              className={cn(
                'min-h-12 border-b px-4 py-2 flex flex-wrap items-center justify-between gap-2 shrink-0',
                surfaceBg,
                borderCol
              )}
            >
              <div className="flex items-center gap-2 flex-wrap">
                {/* Canvas vs Ad Copy & UTM tab */}
                <div className={cn('flex items-center p-1 rounded-full border', subtleBg, borderCol)}>
                  <button
                    type="button"
                    onClick={() => setRightView('canvas')}
                    className={cn(
                      'px-3 py-1 rounded-full text-xs font-semibold cursor-pointer whitespace-nowrap',
                      rightView === 'canvas'
                        ? primaryBtn
                        : mutedText
                    )}
                  >
                    Visual Canvas
                  </button>
                  <button
                    type="button"
                    onClick={() => setRightView('copy_utm')}
                    className={cn(
                      'px-3 py-1 rounded-full text-xs font-semibold cursor-pointer whitespace-nowrap',
                      rightView === 'copy_utm'
                        ? primaryBtn
                        : mutedText
                    )}
                  >
                    Ad Copy &amp; UTM
                  </button>
                </div>

                {/* Aspect Ratio Select */}
                <select
                  aria-label="Ad aspect ratio"
                  value={activeConcept.format}
                  onChange={(e) => {
                    const nextRatio = e.target.value as AdAspectRatio;
                    const spec = AD_FORMAT_SPECS[nextRatio];
                    updateActiveConcept(
                      (c) => ({ ...c, format: nextRatio, formatLabel: spec.label }),
                      true
                    );
                  }}
                  className={cn(
                    'rounded-full border px-3 py-1.5 text-xs font-semibold focus:outline-none focus:border-[#FF9B35]',
                    subtleBg,
                    borderCol
                  )}
                >
                  {Object.values(AD_FORMAT_SPECS).map((spec) => (
                    <option key={spec.id} value={spec.id}>
                      {spec.label} · {spec.pixelDims}
                    </option>
                  ))}
                </select>

                {/* Layout Style Select */}
                <select
                  aria-label="Creative layout style"
                  value={activeConcept.styleType}
                  onChange={(e) =>
                    updateActiveConcept((c) => ({
                      ...c,
                      styleType: e.target.value as AdStyleType,
                    }), true)
                  }
                  className={cn(
                    'rounded-full border px-3 py-1.5 text-xs font-semibold focus:outline-none focus:border-[#FF9B35]',
                    subtleBg,
                    borderCol
                  )}
                >
                  {DIRECTION_OPTIONS.map((d) => (
                    <option key={d.styleType} value={d.styleType}>
                      {d.label}
                    </option>
                  ))}
                </select>
              </div>

              {/* Export & Customize Actions */}
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleOpenConceptInCanvas}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-nc-gradient hover:opacity-95 text-white text-xs font-bold cursor-pointer whitespace-nowrap transition-opacity shadow-xs"
                  title="Open this design in the full Canvas Design Editor"
                >
                  <PenTool className="w-3.5 h-3.5" />
                  <span>Customize</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowCustomizerModal(true)}
                  className={cn(
                    'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border cursor-pointer whitespace-nowrap transition-colors',
                    subtleBg,
                    borderCol,
                    isDark ? 'hover:bg-zinc-800' : 'hover:bg-[#F2EFE9]'
                  )}
                  title="Quick photo & text swap"
                >
                  <Edit3 className="w-3.5 h-3.5 text-[#FF9B35]" />
                  <span className="hidden xl:inline">Quick Edit</span>
                </button>

                <button
                  type="button"
                  onClick={handleCopyPng}
                  className={cn(
                    'inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold border cursor-pointer whitespace-nowrap transition-colors',
                    subtleBg,
                    borderCol,
                    isDark ? 'hover:bg-zinc-800' : 'hover:bg-[#F2EFE9]'
                  )}
                  title="Copy PNG to Clipboard"
                >
                  {copiedState === 'png' ? (
                    <Check className="w-3.5 h-3.5 text-emerald-500" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  <span className="hidden sm:inline">Copy</span>
                </button>

                <button
                  type="button"
                  onClick={handleExportPng}
                  disabled={isExporting}
                  className={cn(
                    'inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold cursor-pointer whitespace-nowrap disabled:opacity-50 transition-colors',
                    primaryBtn
                  )}
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>PNG 2x</span>
                </button>

                <button
                  type="button"
                  onClick={handleExportAllZip}
                  disabled={isExporting}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-nc-gradient hover:opacity-95 text-white text-xs font-bold cursor-pointer whitespace-nowrap disabled:opacity-50 transition-opacity shadow-xs"
                >
                  <FolderArchive className={cn('w-3.5 h-3.5', isExporting && 'animate-spin')} />
                  <span>{isExporting ? 'Packaging...' : 'Export 5 Sizes ZIP'}</span>
                </button>
              </div>
            </div>

            {/* Canvas Stage OR Ad Copy & UTM Companion */}
            {rightView === 'canvas' ? (
              <>
                <div
                  className={cn(
                    'flex-1 overflow-auto p-6 flex items-center justify-center',
                    isDark ? 'bg-zinc-950' : 'bg-[#F2EFE9]/70'
                  )}
                >
                  <AdCanvasCard
                    concept={activeConcept}
                    businessName={businessName}
                    logoUrl={selectedAssetTags.includes('brand_logo') ? brandLogoUrl : undefined}
                    forwardRef={canvasRef}
                  />
                </div>

                {/* Bottom Scrim & Color Quick Controls */}
                <div
                  className={cn(
                    'h-12 border-t px-4 sm:px-6 flex items-center justify-between gap-4 text-xs shrink-0',
                    surfaceBg,
                    borderCol
                  )}
                >
                  <div className="flex items-center gap-3">
                    <Sliders className={cn('w-3.5 h-3.5', mutedText)} />
                    <span className={cn('font-mono text-[11px] font-semibold tabular-nums', mutedText)}>
                      Scrim: {activeConcept.scrimDarkness}%
                    </span>
                    <input
                      type="range"
                      min={25}
                      max={92}
                      value={activeConcept.scrimDarkness}
                      onChange={(e) => {
                        const val = parseInt(e.target.value, 10);
                        updateActiveConcept((c) => ({ ...c, scrimDarkness: val }));
                      }}
                      className="w-28 sm:w-36 accent-[#FF9B35] cursor-pointer"
                    />
                  </div>

                  <div className="flex items-center gap-2">
                    <span className={cn('text-[11px] font-mono hidden sm:inline', mutedText)}>
                      {activeSpec.pixelDims}
                    </span>
                    <span className={cn('text-[11px]', mutedText)}>Accent:</span>
                    {[
                      directorCtx.colors.primary,
                      '#FF9B35',
                      '#17191D',
                      '#10B981',
                      '#F36D78',
                    ].map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        onClick={() =>
                          updateActiveConcept(
                            (c) => ({ ...c, palette: { ...c.palette, primary: hex } }),
                            true
                          )
                        }
                        className={cn(
                          'w-4 h-4 rounded-full border cursor-pointer transition-transform hover:scale-125',
                          activeConcept.palette.primary === hex
                            ? isDark
                              ? 'ring-2 ring-[#FF9B35] ring-offset-1 ring-offset-zinc-900 border-white'
                              : 'ring-2 ring-[#17191D] ring-offset-1 ring-offset-white border-white'
                            : 'border-black/20'
                        )}
                        style={{ backgroundColor: hex }}
                        aria-label={`Select accent color ${hex}`}
                      />
                    ))}
                  </div>
                </div>
              </>
            ) : (
              /* AD COPY & UTM COMPANION */
              <div className="flex-1 overflow-y-auto p-6 space-y-5 max-w-2xl">
                <div className={cn('p-5 rounded-3xl border space-y-3 shadow-2xs', surfaceBg, borderCol)}>
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-bold uppercase tracking-wider">
                      Ready-to-Publish Primary Ad Copy
                    </h3>
                    <button
                      type="button"
                      onClick={() => {
                        const fullCopy = `${activeConcept.primaryAdText}\n\n${activeConcept.headline}\n${fullUtmUrl}`;
                        navigator.clipboard?.writeText(fullCopy);
                        setCopiedState('copy');
                        setTimeout(() => setCopiedState('none'), 2000);
                        toast.success('Ad copy + UTM link copied.');
                      }}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#FF9B35] hover:text-[#F36D78] cursor-pointer"
                    >
                      {copiedState === 'copy' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>Copy Full Ad Text</span>
                    </button>
                  </div>

                  <textarea
                    rows={4}
                    value={activeConcept.primaryAdText}
                    onChange={(e) =>
                      updateActiveConcept((c) => ({ ...c, primaryAdText: e.target.value }))
                    }
                    className={cn(
                      'w-full rounded-2xl border p-3 text-xs leading-relaxed focus:outline-none focus:border-[#FF9B35]',
                      subtleBg,
                      borderCol
                    )}
                  />

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <div className={cn('p-3 rounded-2xl border', subtleBg, borderCol)}>
                      <span className={cn('text-[10px] font-bold uppercase block mb-1', mutedText)}>
                        Canvas Headline
                      </span>
                      <p className="font-semibold">{activeConcept.headline}</p>
                    </div>
                    <div className={cn('p-3 rounded-2xl border', subtleBg, borderCol)}>
                      <span className={cn('text-[10px] font-bold uppercase block mb-1', mutedText)}>
                        CTA Button Label
                      </span>
                      <p className="font-semibold">{activeConcept.ctaText}</p>
                    </div>
                  </div>
                </div>

                {/* Live Destination URL & UTM Builder */}
                <div className={cn('p-5 rounded-3xl border space-y-3 shadow-2xs', surfaceBg, borderCol)}>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Link2 className="w-4 h-4 text-[#FF9B35]" />
                      <h3 className="text-xs font-bold uppercase tracking-wider">
                        Destination URL &amp; UTM Attribution
                      </h3>
                    </div>
                    <a
                      href={fullUtmUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#FF9B35] hover:text-[#F36D78]"
                    >
                      <span>Open Page</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className={cn('text-[11px] font-semibold block mb-1', mutedText)}>
                        Hosted Funnel / Custom Domain URL
                      </label>
                      <input
                        type="url"
                        value={publishedSiteUrl}
                        onChange={(e) => setPublishedSiteUrl(e.target.value)}
                        className={cn(
                          'w-full rounded-2xl border px-3 py-2 text-xs font-mono focus:outline-none focus:border-[#FF9B35]',
                          subtleBg,
                          borderCol
                        )}
                      />
                    </div>
                    <div>
                      <label className={cn('text-[11px] font-semibold block mb-1', mutedText)}>
                        UTM Campaign Tag
                      </label>
                      <input
                        type="text"
                        value={activeConcept.utmCampaignSlug}
                        onChange={(e) =>
                          updateActiveConcept((c) => ({ ...c, utmCampaignSlug: e.target.value }))
                        }
                        className={cn(
                          'w-full rounded-2xl border px-3 py-2 text-xs font-mono focus:outline-none focus:border-[#FF9B35]',
                          subtleBg,
                          borderCol
                        )}
                      />
                    </div>
                  </div>

                  <div className={cn('p-2.5 rounded-2xl border flex items-center justify-between gap-2', subtleBg, borderCol)}>
                    <code className="text-[11px] font-mono truncate pl-1">{fullUtmUrl}</code>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(fullUtmUrl);
                        setCopiedState('utm');
                        setTimeout(() => setCopiedState('none'), 2000);
                        toast.success('UTM destination link copied.');
                      }}
                      className={cn('px-3 py-1.5 rounded-full text-[11px] font-bold shrink-0 cursor-pointer', primaryBtn)}
                    >
                      {copiedState === 'utm' ? 'Copied' : 'Copy Link'}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </main>
        )}
      </div>

      {/* HIDDEN OFF-SCREEN MULTI-SIZE BATCH STAGE FOR REAL 5-RATIO ZIP EXPORT */}
      <div
        aria-hidden="true"
        className="fixed -left-[99999px] top-0 pointer-events-none opacity-0"
      >
        {BATCH_EXPORT_FORMATS.map((ratio) => (
          <div key={ratio} className="inline-block">
            <AdCanvasCard
              concept={activeConcept}
              formatOverride={ratio}
              businessName={businessName}
              logoUrl={selectedAssetTags.includes('brand_logo') ? brandLogoUrl : undefined}
              forwardRef={(el) => {
                batchRefs.current[ratio] = el;
              }}
            />
          </div>
        ))}
      </div>

      {/* CUSTOMIZE CREATIVE MODAL */}
      {showCustomizerModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div
            className={cn(
              'w-full max-w-2xl rounded-3xl border p-6 shadow-2xl space-y-5 my-8',
              surfaceBg,
              borderCol
            )}
          >
            <div className="flex items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-bold">Customize Ad Creative</h3>
                <p className={cn('text-xs font-mono', mutedText)}>
                  {activeSpec.label} ({activeSpec.pixelDims})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowCustomizerModal(false)}
                className={cn('p-1.5 rounded-full cursor-pointer', mutedText)}
                aria-label="Close modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Visual Photography Selector */}
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className={cn('text-[11px] font-bold uppercase tracking-wider', mutedText)}>
                  Brand Kit &amp; Studio Photography
                </span>
                <div>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleLocalImageUpload}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className={cn('inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-bold cursor-pointer', primaryBtn)}
                  >
                    <Upload className="w-3 h-3" />
                    <span>Upload Photo</span>
                  </button>
                </div>
              </div>

              {directorCtx.brandAssets?.gallery?.length > 0 && (
                <div className="space-y-1.5">
                  <span className={cn('text-[10px] font-semibold uppercase tracking-wider block', mutedText)}>
                    Synced Brand Kit Assets
                  </span>
                  <div className="grid grid-cols-4 gap-2">
                    {directorCtx.brandAssets.gallery
                      .filter((item) => item.slot !== 'logo')
                      .map((asset) => (
                        <button
                          key={asset.id}
                          type="button"
                          onClick={() => {
                            updateActiveConcept((c) => ({ ...c, bgImageUrl: asset.url }), true);
                            toast.success(`Applied Brand Kit "${asset.label}".`);
                          }}
                          className={cn(
                            'p-1.5 rounded-2xl border text-left transition-all cursor-pointer',
                            activeConcept.bgImageUrl === asset.url
                              ? isDark
                                ? 'border-[#FF9B35] bg-[#FF9B35]/10'
                                : 'border-[#17191D] bg-[#F8F7F4] ring-1 ring-[#17191D]'
                              : cn(subtleBg, borderCol)
                          )}
                        >
                          <img
                            src={asset.url}
                            alt={asset.label}
                            referrerPolicy="no-referrer"
                            className="w-full h-12 object-cover rounded-xl mb-1"
                          />
                          <div className="text-[10px] font-semibold truncate">{asset.label}</div>
                        </button>
                      ))}
                  </div>
                </div>
              )}

              <div className="flex flex-wrap gap-1.5">
                {Object.entries(CURATED_PHOTO_CATEGORIES).map(([key, item]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setEditingCategoryKey(key as CuratedPhotoCategory)}
                    className={cn(
                      'px-3 py-1 rounded-full text-xs font-semibold border transition-colors cursor-pointer',
                      editingCategoryKey === key
                        ? cn(primaryBtn, 'border-transparent')
                        : cn(subtleBg, borderCol, mutedText)
                    )}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                {(CURATED_PHOTO_CATEGORIES[editingCategoryKey]?.photos || []).map((photo) => (
                  <button
                    key={photo.id}
                    type="button"
                    onClick={() => {
                      updateActiveConcept((c) => ({ ...c, bgImageUrl: photo.url }), true);
                      toast.success(`Applied "${photo.title}".`);
                    }}
                    className={cn(
                      'p-2 rounded-2xl border text-left transition-all cursor-pointer',
                      activeConcept.bgImageUrl === photo.url
                        ? isDark
                          ? 'border-[#FF9B35] bg-[#FF9B35]/10'
                          : 'border-[#17191D] bg-[#F8F7F4] ring-1 ring-[#17191D]'
                        : cn(subtleBg, borderCol)
                    )}
                  >
                    <img
                      src={photo.url}
                      alt={photo.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-16 object-cover rounded-xl mb-1.5"
                    />
                    <div className="text-[11px] font-semibold truncate">{photo.title}</div>
                  </button>
                ))}
              </div>

              {/* Brand Kit gallery + Safe URL input */}
              <div className="flex items-center gap-2">
                <input
                  type="url"
                  value={customImageUrlInput}
                  onChange={(e) => setCustomImageUrlInput(e.target.value)}
                  placeholder="https://your-domain.com/ad-photo.jpg"
                  className={cn(
                    'flex-1 rounded-2xl border px-3 py-2 text-xs font-mono focus:outline-none focus:border-[#FF9B35]',
                    subtleBg,
                    borderCol
                  )}
                />
                <button
                  type="button"
                  onClick={() => {
                    const safe = sanitizeSafeImageUrl(customImageUrlInput);
                    if (!safe) {
                      toast.error('Enter a valid https:// or http:// image URL.');
                      return;
                    }
                    updateActiveConcept((c) => ({ ...c, bgImageUrl: safe }), true);
                    toast.success('Applied custom image URL.');
                  }}
                  className={cn('px-3.5 py-2 rounded-full border text-xs font-bold cursor-pointer', subtleBg, borderCol)}
                >
                  Apply URL
                </button>
              </div>
            </div>

            {/* Editable Copy Fields */}
            <div className={cn('space-y-3 pt-4 border-t', borderCol)}>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className={cn('text-[11px] font-semibold block mb-1', mutedText)}>
                    Eyebrow Tag
                  </label>
                  <input
                    type="text"
                    value={activeConcept.eyebrow}
                    onChange={(e) => updateActiveConcept((c) => ({ ...c, eyebrow: e.target.value }))}
                    className={cn('w-full rounded-2xl border px-3 py-2 text-xs font-semibold focus:outline-none focus:border-[#FF9B35]', subtleBg, borderCol)}
                  />
                </div>
                <div>
                  <label className={cn('text-[11px] font-semibold block mb-1', mutedText)}>
                    Offer / Trust Badge
                  </label>
                  <input
                    type="text"
                    value={activeConcept.badgeText}
                    onChange={(e) => updateActiveConcept((c) => ({ ...c, badgeText: e.target.value }))}
                    className={cn('w-full rounded-2xl border px-3 py-2 text-xs font-semibold focus:outline-none focus:border-[#FF9B35]', subtleBg, borderCol)}
                  />
                </div>
              </div>

              <div>
                <label className={cn('text-[11px] font-semibold block mb-1', mutedText)}>
                  Primary Headline Hook
                </label>
                <input
                  type="text"
                  value={activeConcept.headline}
                  onChange={(e) => updateActiveConcept((c) => ({ ...c, headline: e.target.value }))}
                  className={cn('w-full rounded-2xl border px-3 py-2 text-xs font-bold focus:outline-none focus:border-[#FF9B35]', subtleBg, borderCol)}
                />
              </div>

              <div>
                <label className={cn('text-[11px] font-semibold block mb-1', mutedText)}>
                  Subheadline Value Statement
                </label>
                <textarea
                  rows={2}
                  value={activeConcept.subheadline}
                  onChange={(e) => updateActiveConcept((c) => ({ ...c, subheadline: e.target.value }))}
                  className={cn('w-full rounded-2xl border p-2.5 text-xs leading-relaxed focus:outline-none focus:border-[#FF9B35]', subtleBg, borderCol)}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className={cn('text-[11px] font-semibold block mb-1', mutedText)}>
                    CTA Button Label
                  </label>
                  <input
                    type="text"
                    value={activeConcept.ctaText}
                    onChange={(e) => updateActiveConcept((c) => ({ ...c, ctaText: e.target.value }))}
                    className={cn('w-full rounded-2xl border px-3 py-2 text-xs font-bold focus:outline-none focus:border-[#FF9B35]', subtleBg, borderCol)}
                  />
                </div>
                <div>
                  <label className={cn('text-[11px] font-semibold block mb-1', mutedText)}>
                    Key Proof Bullets (comma separated)
                  </label>
                  <input
                    type="text"
                    value={(activeConcept.proofPoints || []).join(', ')}
                    onChange={(e) =>
                      updateActiveConcept((c) => ({
                        ...c,
                        proofPoints: e.target.value
                          .split(',')
                          .map((s) => s.trim())
                          .filter(Boolean)
                          .slice(0, 3),
                      }))
                    }
                    className={cn('w-full rounded-2xl border px-3 py-2 text-xs focus:outline-none focus:border-[#FF9B35]', subtleBg, borderCol)}
                  />
                </div>
              </div>
            </div>

            <div className={cn('flex items-center justify-end gap-2 pt-3 border-t', borderCol)}>
              <button
                type="button"
                onClick={() => setShowCustomizerModal(false)}
                className={cn('px-5 py-2 rounded-full text-xs font-bold cursor-pointer', primaryBtn)}
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* START FROM SCRATCH FORMAT SELECTION MODAL */}
      <CanvasFormatModal
        isOpen={showScratchFormatModal}
        isDark={isDark}
        onClose={() => setShowScratchFormatModal(false)}
        onCreateCanvas={handleOpenScratchCanvas}
      />
    </div>
  );
};

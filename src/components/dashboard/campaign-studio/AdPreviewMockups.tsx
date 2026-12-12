import React, { useEffect, useMemo, useState } from 'react';
import {
  Bookmark,
  ExternalLink,
  Heart,
  Info,
  MessageCircle,
  MoreHorizontal,
  Repeat2,
  Send,
  Share2,
  ThumbsUp
} from 'lucide-react';
import {
  CampaignAdCreativeItem,
  CampaignBusinessInfo,
  PlatformAdCopyVariation
} from '../../../types/campaign';
import { cn } from '../../../lib/utils';
import { PlatformIcon } from './PlatformLogos';

type PreviewFormatId =
  | 'facebook_feed'
  | 'instagram_feed'
  | 'instagram_stories'
  | 'instagram_reels'
  | 'x_promoted';

interface AdPreviewMockupsProps {
  businessInfo: CampaignBusinessInfo;
  adCopies: PlatformAdCopyVariation[];
  adCreatives: CampaignAdCreativeItem[];
  platforms: ('facebook' | 'instagram' | 'x')[];
  isDark: boolean;
  onUpdateCopy: (copyId: string, updates: Partial<PlatformAdCopyVariation>) => void;
  onUpdateCreative: (creativeId: string, updates: Partial<CampaignAdCreativeItem>) => void;
}

const PREVIEW_TABS: { id: PreviewFormatId; platform: 'facebook' | 'instagram' | 'x'; label: string }[] = [
  { id: 'facebook_feed', platform: 'facebook', label: 'Facebook Feed' },
  { id: 'instagram_feed', platform: 'instagram', label: 'Instagram Feed' },
  { id: 'instagram_stories', platform: 'instagram', label: 'Instagram Stories' },
  { id: 'instagram_reels', platform: 'instagram', label: 'Instagram Reels' },
  { id: 'x_promoted', platform: 'x', label: 'X (Twitter) Post' }
];

export const AdPreviewMockups: React.FC<AdPreviewMockupsProps> = ({
  businessInfo,
  adCopies,
  adCreatives,
  platforms,
  isDark,
  onUpdateCopy,
  onUpdateCreative
}) => {
  const availableTabs = useMemo(
    () => PREVIEW_TABS.filter((t) => platforms.includes(t.platform)),
    [platforms]
  );

  const [activeTab, setActiveTab] = useState<PreviewFormatId>(
    availableTabs[0]?.id || 'facebook_feed'
  );

  useEffect(() => {
    if (availableTabs.length > 0 && !availableTabs.some((t) => t.id === activeTab)) {
      setActiveTab(availableTabs[0].id);
    }
  }, [availableTabs, activeTab]);

  const currentTabMeta = PREVIEW_TABS.find((t) => t.id === activeTab) || PREVIEW_TABS[0];

  const matchingCopies = adCopies.filter((c) => c.platform === currentTabMeta.platform);
  const matchingCreatives = adCreatives.filter((c) => c.platform === currentTabMeta.platform);

  const [selectedCopyId, setSelectedCopyId] = useState<string>('');
  const [selectedCreativeId, setSelectedCreativeId] = useState<string>('');

  const activeCopy =
    matchingCopies.find((c) => c.id === selectedCopyId) ||
    matchingCopies[0] ||
    adCopies[0];

  const activeCreative =
    matchingCreatives.find((c) => c.id === selectedCreativeId) ||
    (activeTab === 'instagram_stories' || activeTab === 'instagram_reels'
      ? matchingCreatives.find((c) => c.aspectRatio === '9:16')
      : undefined) ||
    matchingCreatives[0] ||
    adCreatives[0];

  const domainDisplay = useMemo(() => {
    try {
      if (!businessInfo.websiteUrl) return `${businessInfo.businessName.toLowerCase().replace(/[^a-z0-9]+/g, '')}.com`;
      const u = new URL(
        businessInfo.websiteUrl.startsWith('http')
          ? businessInfo.websiteUrl
          : `https://${businessInfo.websiteUrl}`
      );
      return u.hostname.replace(/^www\./, '').toUpperCase();
    } catch {
      return 'YOURWEBSITE.COM';
    }
  }, [businessInfo.websiteUrl, businessInfo.businessName]);

  const handleShort = useMemo(
    () =>
      `@${businessInfo.businessName.toLowerCase().replace(/[^a-z0-9]+/g, '') || 'yourbrand'}`,
    [businessInfo.businessName]
  );

  const mutedText = isDark ? 'text-zinc-400' : 'text-[#6B6E75]';
  const inputCls = cn(
    'w-full px-3.5 py-2 rounded-xl border text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#FF9B35]/30',
    isDark ? 'bg-zinc-950 border-zinc-800 text-zinc-100' : 'bg-[#F8F7F4] border-[#E8E4DC] text-[#17191D]'
  );

  const renderVisualOverlay = (tall = false) => {
    if (!activeCreative) {
      return (
        <div className="w-full h-full bg-zinc-900 text-white flex flex-col items-center justify-center p-6 text-center">
          <div className="text-sm font-bold">{activeCopy?.headline || businessInfo.businessName}</div>
          <div className="text-xs text-zinc-400 mt-1">Add a creative in Step 8 to preview image overlay</div>
        </div>
      );
    }

    const scrim = (activeCreative.scrimDarkness ?? 72) / 100;
    return (
      <div className="relative w-full h-full overflow-hidden select-none bg-[#090D16] text-white">
        {activeCreative.bgImage && (
          <img
            src={activeCreative.bgImage}
            alt={activeCreative.headline}
            className="absolute inset-0 w-full h-full object-cover"
          />
        )}
        <div
          className="absolute inset-0"
          style={{
            background: `linear-gradient(180deg, rgba(9,13,22,${Math.max(0.2, scrim * 0.5)}) 0%, rgba(9,13,22,${Math.min(0.94, scrim)}) 100%)`
          }}
        />
        <div
          className={cn(
            'relative z-10 h-full flex flex-col justify-between p-5',
            tall ? 'pt-14 pb-20' : 'p-5'
          )}
        >
          <div className="flex items-center justify-between gap-2">
            {activeCreative.includeBrandLogo && businessInfo.brandLogoUrl ? (
              <img
                src={businessInfo.brandLogoUrl}
                alt={businessInfo.businessName}
                className="h-7 max-w-[110px] object-contain rounded bg-white/90 px-1.5 py-0.5"
              />
            ) : (
              <span className="text-[10px] font-bold tracking-widest uppercase text-white/80">
                {activeCreative.eyebrow || businessInfo.businessName}
              </span>
            )}
            {activeCreative.badge && (
              <span
                className="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider"
                style={{ backgroundColor: activeCreative.palette.primary, color: '#FFFFFF' }}
              >
                {activeCreative.badge}
              </span>
            )}
          </div>

          <div className="space-y-2">
            <h4 className={cn('font-extrabold leading-tight tracking-tight', tall ? 'text-xl' : 'text-lg')}>
              {activeCreative.headline || activeCopy?.headline}
            </h4>
            {activeCreative.subheadline && (
              <p className="text-xs text-white/85 line-clamp-2">{activeCreative.subheadline}</p>
            )}
            <div className="pt-1">
              <span
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold shadow-sm"
                style={{ backgroundColor: activeCreative.palette.accent || '#FF9B35', color: '#111827' }}
              >
                {activeCreative.ctaText || activeCopy?.cta || businessInfo.primaryCta}
              </span>
            </div>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-5">
      {/* Placement Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {availableTabs.map((tab) => {
            const selected = tab.id === activeTab;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={cn(
                  'px-3.5 py-2 rounded-xl border text-xs font-bold flex items-center gap-2 transition cursor-pointer',
                  selected
                    ? isDark
                      ? 'bg-white text-[#17191D] border-white'
                      : 'bg-[#17191D] text-white border-[#17191D]'
                    : isDark
                    ? 'bg-zinc-950 border-zinc-800 text-zinc-300 hover:bg-zinc-800'
                    : 'bg-[#F8F7F4] border-[#E8E4DC] text-[#52545A] hover:bg-[#EFECE5]'
                )}
              >
                <PlatformIcon platform={tab.platform} className="w-4 h-4" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        <div className="text-[11px] font-semibold flex items-center gap-1.5 text-amber-600 dark:text-amber-400">
          <Info className="w-3.5 h-3.5" />
          <span>Illustrative Preview Mockup (Actual platform rendering may vary)</span>
        </div>
      </div>

      {/* Split Workspace: Mockup Canvas + Live Inline Editor */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Platform Mockup */}
        <div
          className={cn(
            'lg:col-span-7 rounded-2xl border p-5 sm:p-8 flex flex-col items-center justify-center min-h-[520px]',
            isDark ? 'bg-zinc-950 border-zinc-800' : 'bg-[#F2EFE9] border-[#E8E4DC]'
          )}
        >
          {/* FACEBOOK FEED MOCKUP */}
          {activeTab === 'facebook_feed' && (
            <div className="w-full max-w-[430px] rounded-2xl bg-white text-[#1C1E21] shadow-md border border-zinc-200 overflow-hidden">
              <div className="p-3.5 flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div
                    className="w-10 h-10 rounded-full flex items-center justify-center text-white font-bold text-sm overflow-hidden shrink-0"
                    style={{ backgroundColor: businessInfo.brandColors.primary }}
                  >
                    {businessInfo.brandLogoUrl ? (
                      <img src={businessInfo.brandLogoUrl} alt="" className="w-full h-full object-cover" />
                    ) : (
                      businessInfo.businessName.slice(0, 2).toUpperCase()
                    )}
                  </div>
                  <div>
                    <div className="text-sm font-bold leading-tight">{businessInfo.businessName}</div>
                    <div className="text-[11px] text-zinc-500">Sponsored · Illustrative Mockup</div>
                  </div>
                </div>
                <MoreHorizontal className="w-4 h-4 text-zinc-500" />
              </div>

              <div className="px-3.5 pb-3 text-[13px] leading-snug whitespace-pre-line">
                {activeCopy?.primaryText || businessInfo.offerValueProp}
              </div>

              <div className="w-full aspect-square">{renderVisualOverlay(false)}</div>

              <div className="px-3.5 py-2.5 bg-[#F0F2F5] flex items-center justify-between gap-3 border-t border-zinc-200">
                <div className="min-w-0">
                  <div className="text-[10px] uppercase tracking-wider text-zinc-500 truncate">
                    {domainDisplay}
                  </div>
                  <div className="text-sm font-bold truncate">
                    {activeCopy?.headline || activeCreative?.headline}
                  </div>
                  {activeCopy?.linkDescription && (
                    <div className="text-xs text-zinc-600 truncate">{activeCopy.linkDescription}</div>
                  )}
                </div>
                <span className="px-3.5 py-1.5 rounded-md bg-zinc-200 text-zinc-900 text-xs font-bold whitespace-nowrap shrink-0">
                  {activeCopy?.cta || businessInfo.primaryCta}
                </span>
              </div>

              <div className="px-4 py-2 border-t border-zinc-200 flex items-center justify-around text-xs font-semibold text-zinc-600">
                <span className="flex items-center gap-1.5"><ThumbsUp className="w-4 h-4" /> Like</span>
                <span className="flex items-center gap-1.5"><MessageCircle className="w-4 h-4" /> Comment</span>
                <span className="flex items-center gap-1.5"><Share2 className="w-4 h-4" /> Share</span>
              </div>
            </div>
          )}

          {/* INSTAGRAM FEED MOCKUP */}
          {activeTab === 'instagram_feed' && (
            <div className="w-full max-w-[400px] rounded-2xl bg-white text-[#111827] shadow-md border border-zinc-200 overflow-hidden">
              <div className="px-3.5 py-2.5 flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div
                    className="w-8 h-8 rounded-full p-[2px]"
                    style={{ background: 'linear-gradient(45deg, #F58529, #DD2A7B, #515BD4)' }}
                  >
                    <div className="w-full h-full rounded-full bg-white flex items-center justify-center overflow-hidden text-[10px] font-bold">
                      {businessInfo.brandLogoUrl ? (
                        <img src={businessInfo.brandLogoUrl} alt="" className="w-full h-full object-cover" />
                      ) : (
                        businessInfo.businessName.slice(0, 2).toUpperCase()
                      )}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs font-bold leading-tight">{handleShort.replace('@', '')}</div>
                    <div className="text-[10px] text-zinc-500">Sponsored</div>
                  </div>
                </div>
                <MoreHorizontal className="w-4 h-4 text-zinc-600" />
              </div>

              <div className="w-full aspect-[4/5]">{renderVisualOverlay(false)}</div>

              <div
                className="px-3.5 py-2.5 flex items-center justify-between text-xs font-bold text-white"
                style={{ backgroundColor: businessInfo.brandColors.primary || '#1877F2' }}
              >
                <span>{activeCopy?.cta || businessInfo.primaryCta}</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </div>

              <div className="p-3.5 space-y-2">
                <div className="flex items-center justify-between text-zinc-800">
                  <div className="flex items-center gap-3.5">
                    <Heart className="w-5 h-5" />
                    <MessageCircle className="w-5 h-5" />
                    <Send className="w-5 h-5" />
                  </div>
                  <Bookmark className="w-5 h-5" />
                </div>
                <div className="text-xs leading-relaxed">
                  <span className="font-bold mr-1.5">{handleShort.replace('@', '')}</span>
                  <span>{activeCopy?.primaryText || businessInfo.offerValueProp}</span>
                  {activeCopy?.hashtags?.length ? (
                    <div className="text-sky-700 mt-1">{activeCopy.hashtags.join(' ')}</div>
                  ) : null}
                </div>
              </div>
            </div>
          )}

          {/* INSTAGRAM STORIES / REELS MOCKUP */}
          {(activeTab === 'instagram_stories' || activeTab === 'instagram_reels') && (
            <div className="w-[300px] h-[534px] rounded-[28px] bg-black text-white shadow-xl border-4 border-zinc-800 overflow-hidden relative flex flex-col">
              {/* Progress Bar / Top Safe Header */}
              <div className="absolute top-2.5 left-3 right-3 z-20 space-y-2 pointer-events-none">
                {activeTab === 'instagram_stories' && (
                  <div className="h-0.5 w-full bg-white/30 rounded overflow-hidden">
                    <div className="h-full w-2/3 bg-white" />
                  </div>
                )}
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="w-7 h-7 rounded-full bg-white/20 backdrop-blur-xs flex items-center justify-center text-[10px] font-bold">
                      {businessInfo.businessName.slice(0, 2).toUpperCase()}
                    </div>
                    <div>
                      <div className="text-[11px] font-bold leading-tight">{handleShort.replace('@', '')}</div>
                      <div className="text-[9px] text-white/75">
                        {activeTab === 'instagram_reels' ? 'Reels · Sponsored' : 'Sponsored'}
                      </div>
                    </div>
                  </div>
                  <MoreHorizontal className="w-4 h-4 text-white/80" />
                </div>
              </div>

              <div className="flex-1 w-full h-full">{renderVisualOverlay(true)}</div>

              {/* Bottom Native CTA Bar */}
              <div className="absolute bottom-3 left-3 right-3 z-20 space-y-2">
                {activeTab === 'instagram_reels' && (
                  <p className="text-[11px] text-white/90 line-clamp-2 drop-shadow">
                    {activeCopy?.primaryText || businessInfo.offerValueProp}
                  </p>
                )}
                <div className="w-full py-2.5 px-4 rounded-xl bg-white text-zinc-950 text-xs font-extrabold text-center shadow-md">
                  {activeCopy?.cta || businessInfo.primaryCta} ↑
                </div>
              </div>
            </div>
          )}

          {/* X (TWITTER) PROMOTED POST MOCKUP */}
          {activeTab === 'x_promoted' && (
            <div className="w-full max-w-[460px] rounded-2xl bg-white text-[#0F1419] shadow-md border border-zinc-200 p-4 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div
                    className="w-10 h-10 rounded-full flex items-center justify-center text-white font-bold text-xs overflow-hidden shrink-0"
                    style={{ backgroundColor: businessInfo.brandColors.secondary || '#0F172A' }}
                  >
                    {businessInfo.brandLogoUrl ? (
                      <img src={businessInfo.brandLogoUrl} alt="" className="w-full h-full object-cover" />
                    ) : (
                      businessInfo.businessName.slice(0, 2).toUpperCase()
                    )}
                  </div>
                  <div>
                    <div className="text-sm font-bold leading-tight">{businessInfo.businessName}</div>
                    <div className="text-xs text-zinc-500">{handleShort}</div>
                  </div>
                </div>
                <span className="text-[11px] text-zinc-500 font-medium">Ad · Mockup</span>
              </div>

              <div className="text-[14px] leading-snug whitespace-pre-line">
                {activeCopy?.primaryText || businessInfo.offerValueProp}
                {activeCopy?.hashtags?.length ? (
                  <span className="text-sky-600 ml-1.5">{activeCopy.hashtags.join(' ')}</span>
                ) : null}
              </div>

              {/* X Website Card */}
              <div className="rounded-2xl border border-zinc-200 overflow-hidden">
                <div className="w-full aspect-[16/9]">{renderVisualOverlay(false)}</div>
                <div className="px-3.5 py-2.5 bg-zinc-50 border-t border-zinc-200 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-[11px] text-zinc-500 truncate">{domainDisplay}</div>
                    <div className="text-xs font-bold truncate">
                      {activeCopy?.headline || activeCreative?.headline}
                    </div>
                  </div>
                  <ExternalLink className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                </div>
              </div>

              <div className="pt-1 flex items-center justify-between text-xs text-zinc-500 max-w-xs">
                <span className="flex items-center gap-1"><MessageCircle className="w-4 h-4" /> Reply</span>
                <span className="flex items-center gap-1"><Repeat2 className="w-4 h-4" /> Repost</span>
                <span className="flex items-center gap-1"><Heart className="w-4 h-4" /> Like</span>
                <span className="flex items-center gap-1"><Share2 className="w-4 h-4" /> Share</span>
              </div>
            </div>
          )}
        </div>

        {/* Right: Live Inline Editor */}
        <div
          className={cn(
            'lg:col-span-5 rounded-2xl border p-5 space-y-4',
            isDark ? 'bg-zinc-900 border-zinc-800' : 'bg-white border-[#E8E4DC]'
          )}
        >
          <div>
            <h3 className="text-sm font-bold">Live Preview Controls</h3>
            <p className={cn('text-xs', mutedText)}>
              Swap variations or edit copy/visual headlines directly — changes sync instantly into your campaign.
            </p>
          </div>

          {matchingCopies.length > 0 && (
            <div>
              <label className="block text-xs font-semibold mb-1">Active Ad Copy Variation</label>
              <select
                className={inputCls}
                value={activeCopy?.id || ''}
                onChange={(e) => setSelectedCopyId(e.target.value)}
              >
                {matchingCopies.map((cp) => (
                  <option key={cp.id} value={cp.id}>
                    {cp.angleLabel} — {cp.headline.slice(0, 40)}
                  </option>
                ))}
              </select>
            </div>
          )}

          {matchingCreatives.length > 0 && (
            <div>
              <label className="block text-xs font-semibold mb-1">Active Visual Creative</label>
              <select
                className={inputCls}
                value={activeCreative?.id || ''}
                onChange={(e) => setSelectedCreativeId(e.target.value)}
              >
                {matchingCreatives.map((cr) => (
                  <option key={cr.id} value={cr.id}>
                    {cr.placement} — {cr.headline.slice(0, 36)}
                  </option>
                ))}
              </select>
            </div>
          )}

          {activeCopy && (
            <div className="space-y-3 pt-2 border-t border-[#E8E4DC] dark:border-zinc-800">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-semibold">Primary Ad Text</label>
                  {currentTabMeta.platform === 'x' && (
                    <span
                      className={cn(
                        'text-[11px] font-mono',
                        activeCopy.primaryText.length > 260 ? 'text-rose-500 font-bold' : mutedText
                      )}
                    >
                      {activeCopy.primaryText.length}/280 chars
                    </span>
                  )}
                </div>
                <textarea
                  rows={4}
                  className={inputCls}
                  value={activeCopy.primaryText}
                  onChange={(e) => onUpdateCopy(activeCopy.id, { primaryText: e.target.value })}
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-semibold mb-1">Link Headline</label>
                  <input
                    className={inputCls}
                    value={activeCopy.headline}
                    onChange={(e) => onUpdateCopy(activeCopy.id, { headline: e.target.value })}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">CTA Button</label>
                  <input
                    className={inputCls}
                    value={activeCopy.cta}
                    onChange={(e) => onUpdateCopy(activeCopy.id, { cta: e.target.value })}
                  />
                </div>
              </div>
            </div>
          )}

          {activeCreative && (
            <div className="space-y-3 pt-2 border-t border-[#E8E4DC] dark:border-zinc-800">
              <div>
                <label className="block text-xs font-semibold mb-1">Visual Card Headline</label>
                <input
                  className={inputCls}
                  value={activeCreative.headline}
                  onChange={(e) => onUpdateCreative(activeCreative.id, { headline: e.target.value })}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Visual Card Subheadline</label>
                <input
                  className={inputCls}
                  value={activeCreative.subheadline}
                  onChange={(e) => onUpdateCreative(activeCreative.id, { subheadline: e.target.value })}
                />
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

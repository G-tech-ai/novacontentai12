import React, { useMemo, useState } from 'react';
import { ArrowLeft, CheckCircle2, LayoutTemplate, Plus, Sparkles } from 'lucide-react';
import { AdPlatformId, CampaignTemplateDefinition } from '../../../types/campaign';
import { AD_STUDIO_OBJECTIVES, BUILTIN_CAMPAIGN_TEMPLATES } from '../../../data/campaignStudioTemplates';
import { cn } from '../../../lib/utils';
import { PlatformIcon } from './PlatformLogos';

interface CampaignTemplatesViewProps {
  customTemplates: CampaignTemplateDefinition[];
  isDark: boolean;
  onSelectTemplate: (template: CampaignTemplateDefinition) => void;
  onBack: () => void;
}

export const CampaignTemplatesView: React.FC<CampaignTemplatesViewProps> = ({
  customTemplates,
  isDark,
  onSelectTemplate,
  onBack
}) => {
  const [platformFilter, setPlatformFilter] = useState<'all' | AdPlatformId>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');

  const allTemplates = useMemo(
    () => [...customTemplates, ...BUILTIN_CAMPAIGN_TEMPLATES],
    [customTemplates]
  );

  const categories = useMemo(() => {
    const set = new Set<string>(allTemplates.map((t) => t.category));
    return ['all', ...Array.from(set)];
  }, [allTemplates]);

  const filtered = useMemo(() => {
    return allTemplates.filter((t) => {
      if (platformFilter !== 'all' && !t.recommendedPlatforms.includes(platformFilter)) return false;
      if (categoryFilter !== 'all' && t.category !== categoryFilter) return false;
      return true;
    });
  }, [allTemplates, platformFilter, categoryFilter]);

  const cardBg = isDark
    ? 'bg-zinc-900 border-zinc-800 text-zinc-100'
    : 'bg-white border-[#E8E4DC] text-[#17191D] shadow-xs';
  const mutedText = isDark ? 'text-zinc-400' : 'text-[#6B6E75]';

  return (
    <div className="space-y-6">
      <div className={cn('rounded-3xl border p-6 flex flex-col md:flex-row md:items-center justify-between gap-4', cardBg)}>
        <div className="flex items-start gap-3">
          <button
            type="button"
            onClick={onBack}
            className={cn(
              'p-2.5 rounded-xl border transition cursor-pointer shrink-0',
              isDark ? 'border-zinc-700 hover:bg-zinc-800' : 'border-[#E8E4DC] hover:bg-[#F8F7F4]'
            )}
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <div className="flex items-center gap-2">
              <LayoutTemplate className="w-5 h-5 text-[#FF9B35]" />
              <h2 className="text-xl font-extrabold tracking-tight">Campaign Templates Library</h2>
            </div>
            <p className={cn('text-xs sm:text-sm mt-1', mutedText)}>
              Start with 10 proven ad campaign blueprints pre-configured for Facebook, Instagram, and X — hydrated with your Brand DNA automatically.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={platformFilter}
            onChange={(e) => setPlatformFilter(e.target.value as any)}
            className={cn(
              'px-3 py-2 rounded-xl border text-xs font-medium',
              isDark ? 'bg-zinc-950 border-zinc-800 text-zinc-100' : 'bg-[#F8F7F4] border-[#E8E4DC] text-[#17191D]'
            )}
          >
            <option value="all">All Platforms</option>
            <option value="facebook">Facebook Ads</option>
            <option value="instagram">Instagram Ads</option>
            <option value="x">X (Twitter) Ads</option>
          </select>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className={cn(
              'px-3 py-2 rounded-xl border text-xs font-medium',
              isDark ? 'bg-zinc-950 border-zinc-800 text-zinc-100' : 'bg-[#F8F7F4] border-[#E8E4DC] text-[#17191D]'
            )}
          >
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat === 'all' ? 'All Categories' : cat}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {filtered.map((tpl) => {
          const objMeta = AD_STUDIO_OBJECTIVES.find((o) => o.id === tpl.objective);
          return (
            <div
              key={tpl.id}
              className={cn(
                'rounded-2xl border p-5 flex flex-col justify-between gap-4 transition',
                cardBg,
                isDark ? 'hover:border-zinc-700' : 'hover:border-[#D0C9BC]'
              )}
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={cn(
                      'text-[11px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-md',
                      tpl.isCustom
                        ? 'bg-amber-500/15 text-[#FF9B35]'
                        : isDark
                        ? 'bg-zinc-800 text-zinc-300'
                        : 'bg-[#F2EFE9] text-[#52545A]'
                    )}
                  >
                    {tpl.isCustom ? 'Saved Template' : tpl.category}
                  </span>
                  <div className="flex items-center gap-1.5">
                    {tpl.recommendedPlatforms.map((p) => (
                      <PlatformIcon key={p} platform={p} className="w-4 h-4" />
                    ))}
                  </div>
                </div>

                <div>
                  <h3 className="text-base font-bold">{tpl.name}</h3>
                  <p className={cn('text-xs mt-1 leading-relaxed', mutedText)}>{tpl.description}</p>
                </div>

                <div className={cn('p-3 rounded-xl border text-xs space-y-1.5', isDark ? 'bg-zinc-950 border-zinc-800' : 'bg-[#F8F7F4] border-[#E8E4DC]')}>
                  <div>
                    <span className="font-semibold">Objective:</span>{' '}
                    <span className={mutedText}>{objMeta?.label || tpl.objective}</span>
                  </div>
                  <div>
                    <span className="font-semibold">Suggested Window:</span>{' '}
                    <span className={mutedText}>{tpl.defaultDurationDays} Days</span>
                  </div>
                  <div>
                    <span className="font-semibold">Creative Tip:</span>{' '}
                    <span className={mutedText}>{tpl.creativeTip}</span>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => onSelectTemplate(tpl)}
                className="w-full py-2.5 px-4 rounded-xl bg-nc-gradient hover:opacity-95 text-white text-xs font-bold flex items-center justify-center gap-2 transition cursor-pointer shadow-xs"
              >
                <Sparkles className="w-3.5 h-3.5" />
                Use This Template
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
};

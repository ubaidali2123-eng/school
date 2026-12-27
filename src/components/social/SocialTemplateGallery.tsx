import React, { useMemo, useState } from 'react';
import { Search, Sparkles } from 'lucide-react';
import { FORMAT_PRESETS, SOCIAL_CATEGORIES } from '../../data/socialSeedData';
import {
  SchoolSettings,
  SocialBrandKit,
  SocialCategory,
  SocialDesignRecord,
  SocialFormatId,
  SocialTemplate,
} from '../../types/school';
import { SocialPosterPreview } from './SocialPosterPreview';

export const SocialTemplateGallery: React.FC<{
  templates: SocialTemplate[];
  settings: SchoolSettings;
  brandKit: SocialBrandKit;
  onSelectTemplate: (tpl: SocialTemplate) => void;
}> = ({ templates, settings, brandKit, onSelectTemplate }) => {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<'All' | SocialCategory>('All');
  const [format, setFormat] = useState<'All' | SocialFormatId>('All');
  const [language, setLanguage] = useState<'All' | 'English' | 'Urdu' | 'Bilingual'>('All');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return templates.filter((t) => {
      if (category !== 'All' && t.category !== category) return false;
      if (format !== 'All' && t.format !== format) return false;
      if (language !== 'All' && t.language !== language) return false;
      if (q) {
        const hay = `${t.name} ${t.headline} ${t.subheadline} ${t.category} ${t.language}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [templates, search, category, format, language]);

  const handleSpotlightMove = (e: React.MouseEvent<HTMLElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty('--x', `${e.clientX - rect.left}px`);
    e.currentTarget.style.setProperty('--y', `${e.clientY - rect.top}px`);
  };

  const toPreviewDesign = (tpl: SocialTemplate): SocialDesignRecord => ({
    id: tpl.id,
    title: tpl.name,
    prompt: tpl.name,
    folder: 'Templates',
    tags: [tpl.category.toLowerCase()],
    format: tpl.format,
    category: tpl.category,
    language: tpl.language,
    headline: tpl.headline,
    subheadline: tpl.subheadline,
    bodyText: tpl.bodyText,
    urduHeadline: tpl.urduHeadline,
    urduBody: tpl.urduBody,
    badgeText: tpl.badgeText,
    bgGradient: tpl.bgGradient,
    accentColor: tpl.accentColor,
    textColor: tpl.textColor,
    pattern: tpl.pattern,
    overlayOpacity: 0.2,
    includeLogo: true,
    includeContactStrip: false,
    includeQr: false,
    logoScale: 1,
    logoOffsetX: 0,
    logoOffsetY: 0,
    photoScale: 1,
    photoOffsetX: 0,
    photoOffsetY: 0,
    headlineSize: 24,
    bodySize: 12,
    caption: '',
    hashtags: [],
    whatsappText: '',
    status: 'Draft',
    createdAt: '',
    updatedAt: '',
  });

  return (
    <div className="space-y-5">
      <div className="bg-white rounded-[14px] border border-[#E3E8EE] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-[#0F1F3D]">
              School Template Gallery ({filtered.length} of {templates.length})
            </h2>
            <p className="text-xs text-[#64748B]">
              Click any template to open it in the Visual Editor with your live school branding.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-56">
              <Search className="w-3.5 h-3.5 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search templates..."
                className="w-full pl-8 pr-3 py-1.5 text-xs border border-[#CBD5E1] rounded-[10px] bg-white text-[#0F1F3D]"
              />
            </div>
            <select
              value={format}
              onChange={(e) => setFormat(e.target.value as 'All' | SocialFormatId)}
              className="px-2.5 py-1.5 text-xs border border-[#CBD5E1] rounded-[10px] bg-white text-[#0F1F3D]"
            >
              <option value="All">All Formats</option>
              {FORMAT_PRESETS.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.label} ({f.dimensionsLabel})
                </option>
              ))}
            </select>
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value as 'All' | 'English' | 'Urdu' | 'Bilingual')}
              className="px-2.5 py-1.5 text-xs border border-[#CBD5E1] rounded-[10px] bg-white text-[#0F1F3D]"
            >
              <option value="All">All Languages</option>
              <option value="English">English</option>
              <option value="Urdu">Urdu (اردو)</option>
              <option value="Bilingual">Bilingual</option>
            </select>
          </div>
        </div>

        {/* 10 Category Filter Tabs */}
        <div className="flex gap-1.5 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setCategory('All')}
            className={`px-3 py-1.5 rounded-[8px] text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
              category === 'All'
                ? 'bg-[#0F1F3D] text-white'
                : 'bg-[#F1F5F9] text-[#334155] hover:bg-[#E3E8EE]'
            }`}
          >
            All ({templates.length})
          </button>
          {SOCIAL_CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`px-3 py-1.5 rounded-[8px] text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                category === cat
                  ? 'bg-[#1D4ED8] text-white'
                  : 'bg-[#F1F5F9] text-[#334155] hover:bg-[#E3E8EE]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white rounded-[14px] border border-[#E3E8EE] py-16 px-6 text-center space-y-2">
          <Sparkles className="w-7 h-7 text-[#94A3B8] mx-auto" />
          <p className="text-sm font-semibold text-[#0F1F3D]">
            {templates.length === 0 ? 'No templates yet' : 'No matching templates'}
          </p>
          <p className="text-xs text-[#64748B] max-w-sm mx-auto">
            {templates.length === 0
              ? 'Start creating a post from the prompt composer above to build your campus library.'
              : 'Try adjusting your search query, category, format, or language filter.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-10 pb-8">
          {filtered.map((tpl) => {
            const fmt = FORMAT_PRESETS.find((f) => f.id === tpl.format);
            return (
              <div key={tpl.id} className="fan-card-shell rounded-[14px]">
                <button
                  type="button"
                  onMouseMove={handleSpotlightMove}
                  onClick={() => onSelectTemplate(tpl)}
                  className="spotlight-card w-full text-left bg-white rounded-[14px] border border-[#CBD5E1] p-3.5 shadow-2xs hover:border-[#2563EB] transition-colors flex flex-col gap-3"
                >
                  <SocialPosterPreview
                    design={toPreviewDesign(tpl)}
                    settings={settings}
                    brandKit={brandKit}
                    compact
                  />
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-[#EAF3FE] text-[#1D4ED8]">
                        {tpl.category}
                      </span>
                      <span className="text-[10px] font-semibold text-[#64748B]">
                        {tpl.language} · {fmt?.dimensionsLabel || tpl.size}
                      </span>
                    </div>
                    <p className="text-sm font-bold text-[#0F1F3D] truncate">{tpl.name}</p>
                    <p className="text-xs text-[#64748B] flex items-center gap-1 font-semibold">
                      <Sparkles className="w-3 h-3 text-[#059669]" /> Use in Visual Editor
                    </p>
                  </div>
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

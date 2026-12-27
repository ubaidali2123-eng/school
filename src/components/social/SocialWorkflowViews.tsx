import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  CalendarDays,
  CheckCircle2,
  Copy,
  Download,
  Film,
  ImagePlus,
  Layers,
  MessageSquare,
  Plus,
  Send,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  SchoolDatabase,
  SocialBrandKit,
  SocialCalendarEntry,
  SocialCarouselSlide,
  SocialCategory,
  SocialDesignRecord,
} from '../../types/school';
import { SOCIAL_GRADIENTS } from '../../data/socialSeedData';
import { SocialPosterPreview } from './SocialPosterPreview';
import {
  downloadCarouselZip,
  downloadDesignJpg,
  downloadDesignPdf,
  downloadDesignPng,
} from '../../utils/socialCanvasRenderer';

/* ============================================================================
   1. CAROUSEL MAKER (3-10 Slides + ZIP Export)
   ============================================================================ */
export const CarouselMakerView: React.FC<{
  design: SocialDesignRecord;
  db: SchoolDatabase;
  brandKit: SocialBrandKit;
  isApprover: boolean;
  onChangeDesign: (next: SocialDesignRecord) => void;
  onSaveDesign: (d: SocialDesignRecord) => void;
  onNotify: (msg: string) => void;
  onLog: (action: string, details: string) => void;
}> = ({ design, db, brandKit, isApprover, onChangeDesign, onSaveDesign, onNotify, onLog }) => {
  const [prompt, setPrompt] = useState(design.prompt || '5 reasons parents choose our campus');
  const [slideCount, setSlideCount] = useState(5);
  const [activeSlideIdx, setActiveSlideIdx] = useState(0);
  const [loading, setLoading] = useState(false);

  const slides: SocialCarouselSlide[] = design.slides?.length
    ? design.slides
    : [
        {
          id: 'csl-1',
          slideNumber: 1,
          title: design.headline || 'Campus Highlights',
          subtitle: 'Slide 1',
          body: design.bodyText,
          bgGradient: design.bgGradient,
          accentColor: design.accentColor,
          textColor: design.textColor,
        },
      ];

  const handleGenerateSlides = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/ai/social-studio', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'carousel',
          prompt,
          slideCount,
          schoolName: db.settings.schoolName,
          motto: db.settings.tagline,
          brandVoice: brandKit.brandVoice,
          language: design.language,
          model: db.socialAiConfig?.chatModel,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.slides) && data.slides.length >= 2) {
          const mapped: SocialCarouselSlide[] = data.slides.map((s: { title: string; subtitle: string; body: string }, i: number) => {
            const pal = SOCIAL_GRADIENTS[i % SOCIAL_GRADIENTS.length];
            return {
              id: `csl-${Date.now()}-${i}`,
              slideNumber: i + 1,
              title: s.title,
              subtitle: s.subtitle,
              body: s.body,
              bgGradient: pal.bg,
              accentColor: pal.accent,
              textColor: pal.text,
            };
          });
          onChangeDesign({
            ...design,
            format: 'carousel',
            prompt,
            slides: mapped,
            caption: data.caption || design.caption,
            hashtags: Array.isArray(data.hashtags) ? data.hashtags : design.hashtags,
          });
          setActiveSlideIdx(0);
          onNotify(`Generated ${mapped.length} carousel slides via AI.`);
          onLog('Carousel Generated', `Created ${mapped.length}-slide carousel for "${prompt}"`);
          setLoading(false);
          return;
        }
      }
    } catch {
      // fall through to local generator
    }

    const fallbackSlides: SocialCarouselSlide[] = Array.from({ length: slideCount }, (_, i) => {
      const pal = SOCIAL_GRADIENTS[i % SOCIAL_GRADIENTS.length];
      return {
        id: `csl-${Date.now()}-${i}`,
        slideNumber: i + 1,
        title: i === 0 ? prompt.slice(0, 42) : i === slideCount - 1 ? 'Visit Our Campus Today' : `Key Highlight #${i}`,
        subtitle: `Slide ${i + 1} of ${slideCount} · ${db.settings.schoolName}`,
        body:
          i === slideCount - 1
            ? `Admissions & inquiries open Monday–Saturday. Call ${brandKit.phone || db.settings.phone}.`
            : `${prompt} — point ${i + 1} crafted in our respectful school voice.`,
        bgGradient: pal.bg,
        accentColor: pal.accent,
        textColor: pal.text,
      };
    });
    onChangeDesign({ ...design, format: 'carousel', prompt, slides: fallbackSlides });
    setActiveSlideIdx(0);
    onNotify(`Created ${slideCount}-slide carousel deck ready to edit.`);
    onLog('Carousel Created', `Built ${slideCount}-slide carousel deck`);
    setLoading(false);
  };

  const updateSlide = (idx: number, patch: Partial<SocialCarouselSlide>) => {
    const next = slides.map((s, i) => (i === idx ? { ...s, ...patch } : s));
    onChangeDesign({ ...design, format: 'carousel', slides: next });
  };

  const moveSlide = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= slides.length) return;
    const copy = [...slides];
    const [item] = copy.splice(idx, 1);
    copy.splice(target, 0, item);
    onChangeDesign({
      ...design,
      slides: copy.map((s, i) => ({ ...s, slideNumber: i + 1 })),
    });
    setActiveSlideIdx(target);
  };

  const addSlide = () => {
    if (slides.length >= 10) return;
    const pal = SOCIAL_GRADIENTS[slides.length % SOCIAL_GRADIENTS.length];
    const next: SocialCarouselSlide[] = [
      ...slides,
      {
        id: `csl-${Date.now()}`,
        slideNumber: slides.length + 1,
        title: `Slide ${slides.length + 1} Headline`,
        subtitle: `Point ${slides.length + 1}`,
        body: 'Add concise campus highlights or parent takeaway here.',
        bgGradient: pal.bg,
        accentColor: pal.accent,
        textColor: pal.text,
      },
    ];
    onChangeDesign({ ...design, format: 'carousel', slides: next });
    setActiveSlideIdx(next.length - 1);
  };

  const removeSlide = (idx: number) => {
    if (slides.length <= 3) return;
    const next = slides.filter((_, i) => i !== idx).map((s, i) => ({ ...s, slideNumber: i + 1 }));
    onChangeDesign({ ...design, slides: next });
    setActiveSlideIdx(Math.max(0, idx - 1));
  };

  const canDownload = design.status === 'Approved' || design.status === 'Posted';
  const cur = slides[activeSlideIdx] || slides[0];

  return (
    <div className="space-y-5">
      <div className="bg-white rounded-[14px] border border-[#E3E8EE] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-[#0F1F3D] flex items-center gap-2">
              <Layers className="w-4 h-4 text-[#1D4ED8]" /> Carousel Maker (3–10 Slides)
            </h2>
            <p className="text-xs text-[#64748B]">Generate multi-slide decks from 1 prompt, reorder slides, and download all PNGs as ZIP.</p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onSaveDesign({ ...design, format: 'carousel', slides })}
              className="px-3 py-1.5 rounded-[8px] text-xs font-semibold border border-[#CBD5E1] text-[#0F1F3D] hover:bg-[#F8FAFC]"
            >
              Save Carousel
            </button>
            <button
              type="button"
              disabled={!canDownload}
              onClick={async () => {
                await downloadCarouselZip({ ...design, format: 'carousel', slides }, db.settings, brandKit);
                onLog('Carousel Downloaded', `Exported ${slides.length} slides ZIP for "${design.title}"`);
                onNotify('Downloaded all carousel PNGs as ZIP.');
              }}
              className="px-3.5 py-1.5 rounded-[8px] text-xs font-semibold bg-[#059669] text-white disabled:opacity-40 inline-flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" />
              {canDownload ? 'Download All PNGs (ZIP)' : 'Needs Principal Approval'}
            </button>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <input
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="Describe your carousel topic (e.g. 5 reasons to join our campus)..."
            className="flex-1 min-w-[240px] px-3 py-2 text-xs border border-[#CBD5E1] rounded-[10px]"
          />
          <select
            value={slideCount}
            onChange={(e) => setSlideCount(Number(e.target.value))}
            className="px-3 py-2 text-xs border border-[#CBD5E1] rounded-[10px] bg-white"
          >
            {[3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
              <option key={n} value={n}>{n} Slides</option>
            ))}
          </select>
          <button
            type="button"
            disabled={loading}
            onClick={handleGenerateSlides}
            className="px-4 py-2 rounded-[10px] text-xs font-semibold bg-[#1D4ED8] text-white inline-flex items-center gap-1.5"
          >
            <Sparkles className="w-3.5 h-3.5" />
            {loading ? 'Generating...' : 'Generate Slides'}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-5 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[#0F1F3D]">Slides ({slides.length}/10)</span>
            <button
              type="button"
              onClick={addSlide}
              disabled={slides.length >= 10}
              className="text-xs font-semibold text-[#1D4ED8] hover:underline disabled:opacity-40 inline-flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" /> Add Slide
            </button>
          </div>
          {slides.map((sl, idx) => (
            <div
              key={sl.id}
              onClick={() => setActiveSlideIdx(idx)}
              className={`p-3 rounded-[10px] border cursor-pointer transition-colors ${
                activeSlideIdx === idx ? 'border-[#1D4ED8] bg-[#EAF3FE]' : 'border-[#E3E8EE] bg-white hover:bg-[#F8FAFC]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-bold text-[#0F1F3D] truncate">
                  {idx + 1}. {sl.title}
                </p>
                <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                  <button type="button" onClick={() => moveSlide(idx, -1)} className="p-1 rounded hover:bg-white">
                    <ArrowUp className="w-3 h-3" />
                  </button>
                  <button type="button" onClick={() => moveSlide(idx, 1)} className="p-1 rounded hover:bg-white">
                    <ArrowDown className="w-3 h-3" />
                  </button>
                  {slides.length > 3 && (
                    <button type="button" onClick={() => removeSlide(idx)} className="p-1 rounded text-[#D4574B] hover:bg-white">
                      <Trash2 className="w-3 h-3" />
                    </button>
                  )}
                </div>
              </div>
              <p className="text-[11px] text-[#64748B] truncate mt-0.5">{sl.body}</p>
            </div>
          ))}
        </div>

        <div className="lg:col-span-7 grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
          <div>
            <p className="text-xs font-bold text-[#0F1F3D] mb-2">Slide {activeSlideIdx + 1} Live Preview</p>
            <SocialPosterPreview
              design={{ ...design, format: 'carousel', slides }}
              settings={db.settings}
              brandKit={brandKit}
              slideIndex={activeSlideIdx}
            />
          </div>
          {cur && (
            <div className="bg-white rounded-[12px] border border-[#E3E8EE] p-4 space-y-3">
              <p className="text-xs font-bold text-[#0F1F3D]">Edit Slide {activeSlideIdx + 1}</p>
              <div>
                <label className="block text-[11px] font-semibold text-[#334155] mb-1">Slide Title</label>
                <input
                  value={cur.title}
                  onChange={(e) => updateSlide(activeSlideIdx, { title: e.target.value })}
                  className="w-full px-3 py-1.5 text-xs border border-[#CBD5E1] rounded-[8px]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#334155] mb-1">Subtitle</label>
                <input
                  value={cur.subtitle}
                  onChange={(e) => updateSlide(activeSlideIdx, { subtitle: e.target.value })}
                  className="w-full px-3 py-1.5 text-xs border border-[#CBD5E1] rounded-[8px]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#334155] mb-1">Body Copy</label>
                <textarea
                  rows={3}
                  value={cur.body}
                  onChange={(e) => updateSlide(activeSlideIdx, { body: e.target.value })}
                  className="w-full px-3 py-1.5 text-xs border border-[#CBD5E1] rounded-[8px]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#334155] mb-1">Slide Background</label>
                <div className="flex flex-wrap gap-1.5">
                  {SOCIAL_GRADIENTS.map((g) => (
                    <button
                      key={g.label}
                      type="button"
                      title={g.label}
                      onClick={() =>
                        updateSlide(activeSlideIdx, {
                          bgGradient: g.bg,
                          accentColor: g.accent,
                          textColor: g.text,
                        })
                      }
                      className="w-6 h-6 rounded-full border border-[#CBD5E1]"
                      style={{ background: g.bg }}
                    />
                  ))}
                </div>
              </div>
              {isApprover && !canDownload && (
                <button
                  type="button"
                  onClick={() =>
                    onSaveDesign({
                      ...design,
                      format: 'carousel',
                      slides,
                      status: 'Approved',
                      approvedBy: 'Principal / Admin',
                      approvedAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
                    })
                  }
                  className="w-full py-2 rounded-[8px] text-xs font-semibold bg-[#059669] text-white"
                >
                  Approve Carousel to Unlock ZIP Download
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
   2. EVENT PHOTO COLLAGE (1-8 Photos + Grid Layouts)
   ============================================================================ */
export const EventCollageView: React.FC<{
  design: SocialDesignRecord;
  db: SchoolDatabase;
  brandKit: SocialBrandKit;
  onChangeDesign: (next: SocialDesignRecord) => void;
  onSaveDesign: (d: SocialDesignRecord) => void;
  onNotify: (msg: string) => void;
  onLog: (action: string, details: string) => void;
}> = ({ design, db, brandKit, onChangeDesign, onSaveDesign, onNotify, onLog }) => {
  const photos = design.photoUrls || [];
  const canDownload = design.status === 'Approved' || design.status === 'Posted';

  const handleUploadPhotos = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []).slice(0, Math.max(0, 8 - photos.length));
    e.target.value = '';
    files.forEach((f) => {
      if (!f.type.startsWith('image/')) return;
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          onChangeDesign({
            ...design,
            photoUrls: [...(design.photoUrls || []), reader.result as string].slice(0, 8),
          });
        }
      };
      reader.readAsDataURL(f);
    });
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      <div className="lg:col-span-5 bg-white rounded-[14px] border border-[#E3E8EE] p-4 space-y-4">
        <div>
          <h2 className="text-base font-bold text-[#0F1F3D]">Event Photo Collage (1–8 Photos)</h2>
          <p className="text-xs text-[#64748B]">Upload campus event photos, pick a clean grid layout, and export with school branding.</p>
        </div>

        <label className="w-full py-2.5 px-3 rounded-[10px] border border-dashed border-[#1D4ED8] bg-[#EAF3FE]/60 text-xs font-semibold text-[#1D4ED8] cursor-pointer flex items-center justify-center gap-2">
          <ImagePlus className="w-4 h-4" />
          Upload Event Photos ({photos.length}/8)
          <input type="file" multiple accept="image/*" onChange={handleUploadPhotos} className="hidden" />
        </label>

        {photos.length > 0 && (
          <div className="grid grid-cols-4 gap-2">
            {photos.map((src, i) => (
              <div key={i} className="relative rounded-[8px] overflow-hidden border border-[#CBD5E1] h-16">
                <img src={src} alt="" className="w-full h-full object-cover" />
                <button
                  type="button"
                  onClick={() => onChangeDesign({ ...design, photoUrls: photos.filter((_, idx) => idx !== i) })}
                  className="absolute top-0.5 right-0.5 w-5 h-5 rounded-full bg-[#D4574B] text-white text-[10px] flex items-center justify-center"
                >
                  ×
                </button>
              </div>
            ))}
          </div>
        )}

        <div>
          <label className="block text-xs font-semibold text-[#0F1F3D] mb-1">Grid Layout</label>
          <div className="grid grid-cols-2 gap-2">
            {[
              { id: '2-col', label: '2×2 Classic Grid' },
              { id: '3-grid', label: '3-Column Strip' },
              { id: 'hero-top', label: 'Hero + Thumbnails' },
              { id: '4-grid', label: 'Balanced Mosaic' },
            ].map((lay) => (
              <button
                key={lay.id}
                type="button"
                onClick={() =>
                  onChangeDesign({
                    ...design,
                    collageLayout: lay.id as SocialDesignRecord['collageLayout'],
                  })
                }
                className={`px-3 py-2 rounded-[8px] text-xs font-semibold border ${
                  (design.collageLayout || '2-col') === lay.id
                    ? 'border-[#1D4ED8] bg-[#EAF3FE] text-[#1D4ED8]'
                    : 'border-[#E3E8EE] text-[#334155]'
                }`}
              >
                {lay.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#0F1F3D] mb-1">Event Caption Headline</label>
          <input
            value={design.headline}
            onChange={(e) => onChangeDesign({ ...design, headline: e.target.value })}
            className="w-full px-3 py-2 text-xs border border-[#CBD5E1] rounded-[8px]"
          />
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => onSaveDesign(design)}
            className="px-3.5 py-2 rounded-[8px] text-xs font-semibold bg-[#0F1F3D] text-white"
          >
            Save Collage
          </button>
          <button
            type="button"
            disabled={!canDownload}
            onClick={async () => {
              await downloadDesignPng(design, db.settings, brandKit);
              onLog('Collage Downloaded', `Downloaded PNG collage "${design.title}"`);
              onNotify('Collage PNG downloaded.');
            }}
            className="px-3.5 py-2 rounded-[8px] text-xs font-semibold bg-[#059669] text-white disabled:opacity-40 inline-flex items-center gap-1"
          >
            <Download className="w-3.5 h-3.5" /> PNG
          </button>
          <button
            type="button"
            disabled={!canDownload}
            onClick={async () => {
              await downloadDesignJpg(design, db.settings, brandKit);
              onNotify('Collage JPG downloaded.');
            }}
            className="px-3 py-2 rounded-[8px] text-xs font-semibold border border-[#CBD5E1] text-[#0F1F3D] disabled:opacity-40"
          >
            JPG
          </button>
          <button
            type="button"
            disabled={!canDownload}
            onClick={async () => {
              await downloadDesignPdf(design, db.settings, brandKit);
              onNotify('Collage PDF downloaded.');
            }}
            className="px-3 py-2 rounded-[8px] text-xs font-semibold border border-[#CBD5E1] text-[#0F1F3D] disabled:opacity-40"
          >
            PDF
          </button>
        </div>
      </div>

      <div className="lg:col-span-7 flex justify-center">
        <div className="w-full max-w-lg">
          <SocialPosterPreview design={design} settings={db.settings} brandKit={brandKit} />
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
   3. CAMPAIGN PACK + REEL & VIDEO HELPER
   ============================================================================ */
export const CampaignAndReelView: React.FC<{
  db: SchoolDatabase;
  brandKit: SocialBrandKit;
  baseDesign: SocialDesignRecord;
  onSaveMultiple: (designs: SocialDesignRecord[]) => void;
  onNotify: (msg: string) => void;
  onLog: (action: string, details: string) => void;
}> = ({ db, brandKit, baseDesign, onSaveMultiple, onNotify, onLog }) => {
  const [prompt, setPrompt] = useState('Admissions Open 2026-27 with STEM labs & scholarships');
  const [loadingPack, setLoadingPack] = useState(false);
  const [loadingReel, setLoadingReel] = useState(false);
  const [packItems, setPackItems] = useState<SocialDesignRecord[]>([]);
  const [whatsappCopy, setWhatsappCopy] = useState('');
  const [reelData, setReelData] = useState<{
    hookTitle: string;
    musicMood: string;
    scenes: { sceneNo: number; duration: string; visualShot: string; onScreenText: string; voiceover: string }[];
    whatsappStatuses: string[];
  } | null>(null);

  const buildPack = async () => {
    setLoadingPack(true);
    let ig = { headline: prompt.slice(0, 40), subheadline: db.settings.schoolName, body: prompt };
    let st = { headline: prompt.slice(0, 38), subheadline: 'Swipe Up / Visit Campus', body: prompt };
    let fb = { headline: prompt.slice(0, 44), subheadline: db.settings.tagline, body: prompt };
    let bn = { headline: prompt.slice(0, 40), subheadline: 'Session 2026-27', body: `Call ${brandKit.phone || db.settings.phone}` };
    let wa = `*${db.settings.schoolName}*\n${prompt}\nVisit office 8:30 AM – 1:30 PM or call ${brandKit.phone || db.settings.phone}.`;
    let cap = `${prompt} — Learn more at ${db.settings.schoolName}. ${brandKit.defaultHashtags}`;

    try {
      const res = await fetch('/api/ai/social-studio', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'campaign',
          prompt,
          schoolName: db.settings.schoolName,
          brandVoice: brandKit.brandVoice,
          model: db.socialAiConfig?.chatModel,
        }),
      });
      if (res.ok) {
        const d = await res.json();
        if (d.igPost) ig = d.igPost;
        if (d.igStory) st = d.igStory;
        if (d.fbPost) fb = d.fbPost;
        if (d.banner) bn = d.banner;
        if (d.whatsappBroadcast) wa = d.whatsappBroadcast;
        if (d.caption) cap = d.caption;
      }
    } catch {
      // local defaults remain
    }

    const now = new Date().toISOString().slice(0, 16).replace('T', ' ');
    const mk = (suffix: string, fmt: SocialDesignRecord['format'], copy: typeof ig, palIdx: number): SocialDesignRecord => ({
      ...baseDesign,
      id: `sd-pack-${Date.now()}-${suffix}`,
      title: `${prompt.slice(0, 26)} (${suffix})`,
      prompt,
      folder: 'Admissions',
      tags: ['campaign-pack', suffix.toLowerCase()],
      format: fmt,
      headline: copy.headline,
      subheadline: copy.subheadline,
      bodyText: copy.body,
      bgGradient: SOCIAL_GRADIENTS[palIdx].bg,
      accentColor: SOCIAL_GRADIENTS[palIdx].accent,
      textColor: SOCIAL_GRADIENTS[palIdx].text,
      caption: cap,
      whatsappText: wa,
      status: 'Draft',
      createdAt: now,
      updatedAt: now,
    });

    const created = [
      mk('IG-Post', 'ig-post', ig, 0),
      mk('Story-Status', 'ig-story', st, 1),
      mk('FB-Post', 'fb-post', fb, 2),
      mk('Banner-3x1', 'banner-3x1', bn, 4),
    ];
    setPackItems(created);
    setWhatsappCopy(wa);
    onLog('Campaign Pack Generated', `Generated 4 matching formats + WhatsApp text for "${prompt}"`);
    onNotify('Campaign Pack ready across 4 formats + WhatsApp text.');
    setLoadingPack(false);
  };

  const buildReel = async () => {
    setLoadingReel(true);
    try {
      const res = await fetch('/api/ai/social-studio', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'reel',
          prompt,
          schoolName: db.settings.schoolName,
          brandVoice: brandKit.brandVoice,
          model: db.socialAiConfig?.chatModel,
        }),
      });
      if (res.ok) {
        const d = await res.json();
        if (Array.isArray(d.scenes)) {
          setReelData(d);
          onLog('Reel Script Generated', `Created 5-scene video script for "${prompt}"`);
          setLoadingReel(false);
          return;
        }
      }
    } catch {
      // fallback
    }
    setReelData({
      hookTitle: `${db.settings.schoolName} — ${prompt.slice(0, 42)}`,
      musicMood: 'Uplifting acoustic & soft piano instrumental (clean, family-friendly)',
      scenes: [
        { sceneNo: 1, duration: '0–3s', visualShot: 'Morning campus gate & smiling students entering with ID cards', onScreenText: 'Safe Campus Starts Here', voiceover: `Welcome to ${db.settings.schoolName}, where every morning begins with warmth and safety.` },
        { sceneNo: 2, duration: '3–7s', visualShot: 'Teacher guiding science experiment in lab', onScreenText: 'Hands-On STEM Labs', voiceover: 'From practical science to coding labs, curiosity leads every lesson.' },
        { sceneNo: 3, duration: '7–11s', visualShot: 'Urdu & English reading circle in library', onScreenText: 'Values & Fluency', voiceover: 'We nurture strong academic skills alongside respect, adab, and confidence.' },
        { sceneNo: 4, duration: '11–15s', visualShot: 'Quick close-up of QR Gate Scan alert on parent phone', onScreenText: 'Instant Parent Alerts', voiceover: 'Parents stay connected daily with instant arrival notifications and homework digests.' },
        { sceneNo: 5, duration: '15–20s', visualShot: 'School logo + admissions office contact strip', onScreenText: `Enroll 2026–27 · ${brandKit.phone || db.settings.phone}`, voiceover: `Visit our campus office this week to reserve your child’s seat.` },
      ],
      whatsappStatuses: [
        `Admissions Open 2026–27 at ${db.settings.schoolName}! Safe QR Gate Scan, STEM Labs & caring faculty. Call ${brandKit.phone || db.settings.phone}.`,
        `Visit our Campus Tour Monday–Saturday, 8:30 AM – 1:30 PM. Playgroup to Matriculation.`,
        `Quality education rooted in character and discipline. Seats filling fast for ${db.settings.academicSessionLabel}!`,
      ],
    });
    setLoadingReel(false);
  };

  return (
    <div className="space-y-6">
      {/* Campaign Pack */}
      <div className="bg-white rounded-[14px] border border-[#E3E8EE] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-[#0F1F3D]">One-Prompt Campaign Pack</h2>
            <p className="text-xs text-[#64748B]">Create matching Instagram Post, Story/Status, Facebook Post, 3:1 Banner &amp; WhatsApp broadcast from 1 prompt.</p>
          </div>
          {packItems.length > 0 && (
            <button
              type="button"
              onClick={() => {
                onSaveMultiple(packItems);
                onNotify(`Saved all ${packItems.length} campaign designs to Saved Designs.`);
              }}
              className="px-3.5 py-2 rounded-[8px] text-xs font-semibold bg-[#059669] text-white"
            >
              Save All {packItems.length} Designs
            </button>
          )}
        </div>

        <div className="flex flex-wrap gap-2">
          <input
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            className="flex-1 min-w-[260px] px-3 py-2 text-xs border border-[#CBD5E1] rounded-[10px]"
            placeholder="Campaign topic..."
          />
          <button
            type="button"
            disabled={loadingPack}
            onClick={buildPack}
            className="px-4 py-2 rounded-[10px] text-xs font-semibold bg-[#1D4ED8] text-white inline-flex items-center gap-1.5"
          >
            <Sparkles className="w-3.5 h-3.5" />
            {loadingPack ? 'Building Pack...' : 'Generate Campaign Pack'}
          </button>
          <button
            type="button"
            disabled={loadingReel}
            onClick={buildReel}
            className="px-4 py-2 rounded-[10px] text-xs font-semibold bg-[#0F1F3D] text-white inline-flex items-center gap-1.5"
          >
            <Film className="w-3.5 h-3.5" />
            {loadingReel ? 'Writing Script...' : 'Generate 5-Scene Reel Script'}
          </button>
        </div>

        {packItems.length > 0 && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {packItems.map((item) => (
                <div key={item.id} className="space-y-2">
                  <SocialPosterPreview design={item} settings={db.settings} brandKit={brandKit} compact />
                  <p className="text-xs font-bold text-[#0F1F3D] truncate">{item.title}</p>
                </div>
              ))}
            </div>
            {whatsappCopy && (
              <div className="p-3.5 rounded-[10px] border border-[#CBD5E1] bg-[#F8FAFC] flex items-center justify-between gap-3">
                <p className="text-xs text-[#0F1F3D] whitespace-pre-wrap">{whatsappCopy}</p>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(whatsappCopy);
                    onNotify('WhatsApp broadcast copy copied.');
                  }}
                  className="px-3 py-1.5 rounded-[8px] text-xs font-semibold bg-[#059669] text-white shrink-0 inline-flex items-center gap-1"
                >
                  <Copy className="w-3 h-3" /> Copy WhatsApp
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Reel & Video Helper */}
      {reelData && (
        <div className="bg-white rounded-[14px] border border-[#E3E8EE] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-[#0F1F3D]">{reelData.hookTitle}</h3>
              <p className="text-xs text-[#64748B]">Recommended Audio Mood: {reelData.musicMood}</p>
            </div>
            <button
              type="button"
              onClick={() => {
                const txt = reelData.scenes
                  .map((s) => `Scene ${s.sceneNo} (${s.duration})\nShot: ${s.visualShot}\nText: ${s.onScreenText}\nVoice: ${s.voiceover}`)
                  .join('\n\n');
                navigator.clipboard?.writeText(txt);
                onNotify('5-scene Reel script copied.');
              }}
              className="px-3 py-1.5 rounded-[8px] text-xs font-semibold border border-[#CBD5E1] text-[#0F1F3D] inline-flex items-center gap-1"
            >
              <Copy className="w-3.5 h-3.5" /> Copy Full Script
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-[#F1F5F9] text-left text-[#334155]">
                  <th className="py-2 px-3">Scene</th>
                  <th className="py-2 px-3">Time</th>
                  <th className="py-2 px-3">Visual Shot</th>
                  <th className="py-2 px-3">On-Screen Text</th>
                  <th className="py-2 px-3">Voiceover / Caption</th>
                </tr>
              </thead>
              <tbody>
                {reelData.scenes.map((sc) => (
                  <tr key={sc.sceneNo} className="border-t border-[#E3E8EE]">
                    <td className="py-2 px-3 font-bold text-[#0F1F3D]">#{sc.sceneNo}</td>
                    <td className="py-2 px-3 tabular-nums text-[#64748B] whitespace-nowrap">{sc.duration}</td>
                    <td className="py-2 px-3 text-[#0F1F3D]">{sc.visualShot}</td>
                    <td className="py-2 px-3 font-semibold text-[#1D4ED8]">{sc.onScreenText}</td>
                    <td className="py-2 px-3 text-[#334155]">{sc.voiceover}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="space-y-1.5">
            <p className="text-xs font-bold text-[#0F1F3D]">WhatsApp Status Text Ideas</p>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
              {reelData.whatsappStatuses.map((ws, i) => (
                <div key={i} className="p-3 rounded-[10px] border border-[#E3E8EE] bg-[#F8FAFC] text-xs text-[#334155] flex flex-col justify-between gap-2">
                  <p>{ws}</p>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(ws);
                      onNotify('WhatsApp Status text copied.');
                    }}
                    className="self-start text-[11px] font-semibold text-[#1D4ED8] hover:underline"
                  >
                    Copy Text
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

/* ============================================================================
   4. CONTENT CALENDAR (Pakistani Special Days + Editable Dates)
   ============================================================================ */
export const SocialCalendarView: React.FC<{
  entries: SocialCalendarEntry[];
  onUpdateEntries: (next: SocialCalendarEntry[]) => void;
  onCreatePostFromEntry: (entry: SocialCalendarEntry) => void;
}> = ({ entries, onUpdateEntries, onCreatePostFromEntry }) => {
  const [newTitle, setNewTitle] = useState('');
  const [newDate, setNewDate] = useState('2026-12-28');
  const [newCategory, setNewCategory] = useState<SocialCategory>('Events');

  const sorted = [...entries].sort((a, b) => a.date.localeCompare(b.date));

  const addEntry = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    onUpdateEntries([
      ...entries,
      {
        id: `cal-${Date.now()}`,
        date: newDate,
        title: newTitle.trim(),
        kind: 'Planned Post',
        category: newCategory,
        defaultPrompt: `${newTitle.trim()} announcement post for parents and students`,
        editable: true,
      },
    ]);
    setNewTitle('');
  };

  return (
    <div className="space-y-4">
      <form onSubmit={addEntry} className="bg-white rounded-[14px] border border-[#E3E8EE] p-4 flex flex-wrap items-center gap-2.5">
        <CalendarDays className="w-4 h-4 text-[#1D4ED8]" />
        <input
          value={newTitle}
          onChange={(e) => setNewTitle(e.target.value)}
          placeholder="Add planned campus post or lunar date..."
          className="flex-1 min-w-[200px] px-3 py-1.5 text-xs border border-[#CBD5E1] rounded-[8px]"
        />
        <input
          type="date"
          value={newDate}
          onChange={(e) => setNewDate(e.target.value)}
          className="px-3 py-1.5 text-xs border border-[#CBD5E1] rounded-[8px]"
        />
        <select
          value={newCategory}
          onChange={(e) => setNewCategory(e.target.value as SocialCategory)}
          className="px-3 py-1.5 text-xs border border-[#CBD5E1] rounded-[8px] bg-white"
        >
          <option value="Events">Events</option>
          <option value="Admissions">Admissions</option>
          <option value="Notices & Holidays">Notices &amp; Holidays</option>
          <option value="Wishes">Wishes</option>
          <option value="Special Days">Special Days</option>
        </select>
        <button type="submit" className="px-3.5 py-1.5 rounded-[8px] text-xs font-semibold bg-[#0F1F3D] text-white">
          Add to Calendar
        </button>
      </form>

      <div className="bg-white rounded-[14px] border border-[#E3E8EE] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="bg-[#F1F5F9] text-left text-[#334155]">
                <th className="py-2.5 px-4">Date (Editable)</th>
                <th className="py-2.5 px-4">Occasion / Event</th>
                <th className="py-2.5 px-4">Type</th>
                <th className="py-2.5 px-4">Category</th>
                <th className="py-2.5 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {sorted.map((item) => (
                <tr key={item.id} className="border-t border-[#E3E8EE] hover:bg-[#F8FAFC]">
                  <td className="py-2.5 px-4">
                    <input
                      type="date"
                      value={item.date}
                      onChange={(e) =>
                        onUpdateEntries(
                          entries.map((x) => (x.id === item.id ? { ...x, date: e.target.value } : x))
                        )
                      }
                      className="px-2 py-1 text-xs border border-[#CBD5E1] rounded-[6px] tabular-nums"
                    />
                  </td>
                  <td className="py-2.5 px-4 font-bold text-[#0F1F3D]">{item.title}</td>
                  <td className="py-2.5 px-4">
                    <span className="px-2 py-0.5 rounded bg-[#EAF3FE] text-[#1D4ED8] font-semibold">
                      {item.kind}
                    </span>
                  </td>
                  <td className="py-2.5 px-4 text-[#64748B]">{item.category}</td>
                  <td className="py-2.5 px-4 text-right">
                    <button
                      type="button"
                      onClick={() => onCreatePostFromEntry(item)}
                      className="px-3 py-1.5 rounded-[8px] text-xs font-semibold bg-[#1D4ED8] text-white hover:opacity-90 inline-flex items-center gap-1"
                    >
                      <Sparkles className="w-3 h-3" /> Create Post
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
   5. PRINCIPAL APPROVAL QUEUE & POST TRACKER (Numbers Table Only)
   ============================================================================ */
export const ApprovalAndTrackerView: React.FC<{
  designs: SocialDesignRecord[];
  isApprover: boolean;
  approverName: string;
  onUpdateDesign: (next: SocialDesignRecord) => void;
  onOpenDesign: (d: SocialDesignRecord) => void;
  onLog: (action: string, details: string) => void;
  onNotify: (msg: string) => void;
}> = ({ designs, isApprover, approverName, onUpdateDesign, onOpenDesign, onLog, onNotify }) => {
  const [filter, setFilter] = useState<'All' | 'Pending Approval' | 'Approved' | 'Posted' | 'Draft'>('All');
  const [commentById, setCommentById] = useState<Record<string, string>>({});

  const visible = designs.filter((d) => (filter === 'All' ? true : d.status === filter));
  const counts = {
    pending: designs.filter((d) => d.status === 'Pending Approval').length,
    approved: designs.filter((d) => d.status === 'Approved').length,
    posted: designs.filter((d) => d.status === 'Posted').length,
  };

  return (
    <div className="space-y-5">
      {/* Numeric KPI Strip (Zero Graphs) */}
      <div className="grid grid-cols-3 gap-4">
        <div className="bg-white rounded-[12px] border border-[#E3E8EE] p-4">
          <p className="text-2xl font-bold tabular-nums text-[#D97706]">{counts.pending}</p>
          <p className="text-xs font-semibold text-[#64748B] mt-0.5">Pending Principal Approval</p>
        </div>
        <div className="bg-white rounded-[12px] border border-[#E3E8EE] p-4">
          <p className="text-2xl font-bold tabular-nums text-[#059669]">{counts.approved}</p>
          <p className="text-xs font-semibold text-[#64748B] mt-0.5">Approved &amp; Downloadable</p>
        </div>
        <div className="bg-white rounded-[12px] border border-[#E3E8EE] p-4">
          <p className="text-2xl font-bold tabular-nums text-[#1D4ED8]">{counts.posted}</p>
          <p className="text-xs font-semibold text-[#64748B] mt-0.5">Marked as Posted</p>
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {(['All', 'Pending Approval', 'Approved', 'Posted', 'Draft'] as const).map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => setFilter(st)}
            className={`px-3 py-1.5 rounded-[8px] text-xs font-semibold ${
              filter === st ? 'bg-[#0F1F3D] text-white' : 'bg-white border border-[#E3E8EE] text-[#334155]'
            }`}
          >
            {st}
          </button>
        ))}
      </div>

      <div className="bg-white rounded-[14px] border border-[#E3E8EE] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="bg-[#F1F5F9] text-left text-[#334155]">
                <th className="py-2.5 px-3">Design Title</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-3">Principal Review / Comment</th>
                <th className="py-2.5 px-3">Posted Link &amp; Date</th>
                <th className="py-2.5 px-3">Likes / Comments / Shares</th>
                <th className="py-2.5 px-3 text-right">Workflow Actions</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((d) => (
                <tr key={d.id} className="border-t border-[#E3E8EE] align-top">
                  <td className="py-3 px-3">
                    <button
                      type="button"
                      onClick={() => onOpenDesign(d)}
                      className="font-bold text-[#1D4ED8] hover:underline text-left"
                    >
                      {d.title}
                    </button>
                    <p className="text-[11px] text-[#64748B]">{d.folder} · {d.format}</p>
                  </td>
                  <td className="py-3 px-3">
                    <span
                      className={`inline-block px-2 py-0.5 rounded font-semibold ${
                        d.status === 'Posted'
                          ? 'bg-[#EAF3FE] text-[#1D4ED8]'
                          : d.status === 'Approved'
                          ? 'bg-[#DCFCE7] text-[#15803D]'
                          : d.status === 'Pending Approval'
                          ? 'bg-[#FEF3C7] text-[#B45309]'
                          : 'bg-[#F1F5F9] text-[#4B5875]'
                      }`}
                    >
                      {d.status}
                    </span>
                  </td>
                  <td className="py-3 px-3 min-w-[200px]">
                    {d.principalComment && (
                      <p className="text-[11px] text-[#334155] mb-1">“{d.principalComment}”</p>
                    )}
                    {isApprover && (
                      <input
                        value={commentById[d.id] ?? ''}
                        onChange={(e) => setCommentById((p) => ({ ...p, [d.id]: e.target.value }))}
                        placeholder="Add review note..."
                        className="w-full px-2 py-1 text-[11px] border border-[#CBD5E1] rounded-[6px]"
                      />
                    )}
                  </td>
                  <td className="py-3 px-3 space-y-1 min-w-[180px]">
                    <input
                      value={d.postLink || ''}
                      onChange={(e) => onUpdateDesign({ ...d, postLink: e.target.value })}
                      placeholder="https://instagram.com/..."
                      className="w-full px-2 py-1 text-[11px] border border-[#CBD5E1] rounded-[6px]"
                    />
                    <input
                      type="date"
                      value={d.postedDate || ''}
                      onChange={(e) => onUpdateDesign({ ...d, postedDate: e.target.value })}
                      className="w-full px-2 py-1 text-[11px] border border-[#CBD5E1] rounded-[6px] tabular-nums"
                    />
                  </td>
                  <td className="py-3 px-3">
                    <div className="flex items-center gap-1 tabular-nums">
                      <input
                        type="number"
                        min={0}
                        title="Likes"
                        value={d.engagement?.likes ?? 0}
                        onChange={(e) =>
                          onUpdateDesign({
                            ...d,
                            engagement: {
                              likes: Number(e.target.value),
                              comments: d.engagement?.comments ?? 0,
                              shares: d.engagement?.shares ?? 0,
                            },
                          })
                        }
                        className="w-14 px-1.5 py-1 text-[11px] border border-[#CBD5E1] rounded-[6px]"
                      />
                      <input
                        type="number"
                        min={0}
                        title="Comments"
                        value={d.engagement?.comments ?? 0}
                        onChange={(e) =>
                          onUpdateDesign({
                            ...d,
                            engagement: {
                              likes: d.engagement?.likes ?? 0,
                              comments: Number(e.target.value),
                              shares: d.engagement?.shares ?? 0,
                            },
                          })
                        }
                        className="w-14 px-1.5 py-1 text-[11px] border border-[#CBD5E1] rounded-[6px]"
                      />
                      <input
                        type="number"
                        min={0}
                        title="Shares"
                        value={d.engagement?.shares ?? 0}
                        onChange={(e) =>
                          onUpdateDesign({
                            ...d,
                            engagement: {
                              likes: d.engagement?.likes ?? 0,
                              comments: d.engagement?.comments ?? 0,
                              shares: Number(e.target.value),
                            },
                          })
                        }
                        className="w-14 px-1.5 py-1 text-[11px] border border-[#CBD5E1] rounded-[6px]"
                      />
                    </div>
                  </td>
                  <td className="py-3 px-3 text-right space-y-1 whitespace-nowrap">
                    {d.status === 'Draft' && (
                      <button
                        type="button"
                        onClick={() => {
                          onUpdateDesign({ ...d, status: 'Pending Approval' });
                          onNotify(`Submitted "${d.title}" for Principal Approval.`);
                        }}
                        className="px-2.5 py-1 rounded text-[11px] font-semibold bg-[#D97706] text-white inline-flex items-center gap-1"
                      >
                        <Send className="w-3 h-3" /> Send Approval
                      </button>
                    )}
                    {isApprover && d.status !== 'Approved' && d.status !== 'Posted' && (
                      <div className="flex justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            const next: SocialDesignRecord = {
                              ...d,
                              status: 'Approved',
                              approvedBy: approverName,
                              approvedAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
                              principalComment: commentById[d.id] || d.principalComment || 'Approved for download & posting.',
                            };
                            onUpdateDesign(next);
                            onLog('Social Post Approved', `Approved "${d.title}"`);
                            onNotify(`Approved "${d.title}". Downloads unlocked.`);
                          }}
                          className="px-2.5 py-1 rounded text-[11px] font-semibold bg-[#059669] text-white inline-flex items-center gap-1"
                        >
                          <CheckCircle2 className="w-3 h-3" /> Approve
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onUpdateDesign({
                              ...d,
                              status: 'Draft',
                              principalComment: commentById[d.id] || 'Please adjust details and resubmit.',
                            });
                            onNotify('Returned to Draft with review comment.');
                          }}
                          className="px-2 py-1 rounded text-[11px] font-semibold border border-[#CBD5E1] text-[#334155] inline-flex items-center gap-1"
                        >
                          <MessageSquare className="w-3 h-3" /> Request Changes
                        </button>
                      </div>
                    )}
                    {d.status === 'Approved' && (
                      <button
                        type="button"
                        onClick={() => {
                          onUpdateDesign({
                            ...d,
                            status: 'Posted',
                            postedDate: d.postedDate || new Date().toISOString().slice(0, 10),
                          });
                          onLog('Social Post Marked Posted', `Marked "${d.title}" as Posted`);
                          onNotify(`Marked "${d.title}" as Posted.`);
                        }}
                        className="px-2.5 py-1 rounded text-[11px] font-semibold bg-[#1D4ED8] text-white"
                      >
                        Mark as Posted
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

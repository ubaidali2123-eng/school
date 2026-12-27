import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUp,
  Bookmark,
  BookOpen,
  CheckCircle2,
  Copy,
  Database,
  Download,
  Edit3,
  FileText,
  History,
  Image as ImageIcon,
  Languages,
  Redo2,
  Save,
  Search,
  Send,
  Settings,
  ShieldCheck,
  Sparkles,
  SquarePen,
  Undo2,
} from 'lucide-react';
import { useSchool } from '../../context/SchoolContext';
import {
  SocialAiConfig,
  SocialBrandKit,
  SocialCategory,
  SocialDesignRecord,
  SocialFormatId,
  SocialHistoryItem,
  SocialPatternId,
  SocialTemplate,
} from '../../types/school';
import {
  DEFAULT_AI_CONFIG,
  DEFAULT_BRAND_KIT,
  FORMAT_PRESETS,
  SOCIAL_CATEGORIES,
  SOCIAL_FOLDERS,
  SOCIAL_GRADIENTS,
  SOCIAL_PATTERNS,
} from '../../data/socialSeedData';
import {
  downloadDesignJpg,
  downloadDesignPdf,
  downloadDesignPng,
  generateSmartLocalVariations,
  runPostPreFlightCheck,
} from '../../utils/socialCanvasRenderer';
import { SocialPosterPreview } from '../../components/social/SocialPosterPreview';
import { SocialTemplateGallery } from '../../components/social/SocialTemplateGallery';
import { DataFillPayload, SocialDataFillModal } from '../../components/social/SocialDataFillModal';
import {
  ApprovalAndTrackerView,
  CampaignAndReelView,
  CarouselMakerView,
  EventCollageView,
  SocialCalendarView,
} from '../../components/social/SocialWorkflowViews';
import { SocialSettingsPanel } from '../../components/social/SocialSettingsPanel';
import {
  SocialHistoryView,
  SocialSavedDesignsView,
} from '../../components/social/SocialLibraryViews';
import { SocialStudioChatbot } from '../../components/social/SocialStudioChatbot';
import { SocialKnowledgeBaseView } from '../../components/social/SocialKnowledgeBaseView';

export type SocialSection =
  | 'create'
  | 'templates'
  | 'carousel'
  | 'collage'
  | 'campaign'
  | 'calendar'
  | 'history'
  | 'saved'
  | 'approvals'
  | 'knowledge-base'
  | 'settings';

const PROMPT_SUGGESTIONS: {
  title: string;
  urduTitle: string;
  sub: string;
  prompt: string;
  category: SocialCategory;
  format: SocialFormatId;
}[] = [
  {
    title: 'Admission announcement',
    urduTitle: 'داخلہ اعلان',
    sub: 'Playgroup to Matric · STEM & QR safety',
    prompt: 'Admissions Open 2026-27 for Playgroup to Matriculation with STEM labs and QR gate safety',
    category: 'Admissions',
    format: 'ig-post',
  },
  {
    title: 'Independence Day post',
    urduTitle: 'یومِ آزادی پوسٹ',
    sub: '14th August · Bilingual Urdu & English',
    prompt: '14th August Independence Day flag hoisting invitation at 8:30 AM in Urdu and English',
    category: 'Special Days',
    format: 'ig-post',
  },
  {
    title: 'Annual function invite',
    urduTitle: 'سالانہ تقریب دعوت نامہ',
    sub: 'Prize distribution & student showcases',
    prompt: 'Annual Prize Distribution & Function invitation welcoming parents and position holders',
    category: 'Events',
    format: 'fb-post',
  },
  {
    title: 'Examination notice',
    urduTitle: 'امتحانی اطلاع',
    sub: 'Mid-Term datesheet & arrival timings',
    prompt: 'Winter Mid-Term Examination notice with 8:15 AM reporting instructions',
    category: 'Notices & Holidays',
    format: 'print-a4',
  },
];

export const SocialMediaPage: React.FC<{
  activeSection?: SocialSection;
  onNavigateSection?: (section: SocialSection) => void;
}> = ({ activeSection = 'create', onNavigateSection }) => {
  const {
    db,
    setDb,
    session,
    logActivity,
    uiLanguage,
    pendingSearchFilter,
    setPendingSearchFilter,
  } = useSchool();
  const isUrdu = uiLanguage === 'ur';

  const brandKit: SocialBrandKit = db.socialBrandKit || DEFAULT_BRAND_KIT;
  const aiConfig: SocialAiConfig = db.socialAiConfig || DEFAULT_AI_CONFIG;
  const savedDesigns = db.socialSavedDesigns || [];
  const historyList = db.socialHistory || [];
  const calendarEntries = db.socialCalendar || [];

  const [localSection, setLocalSection] = useState<SocialSection>(activeSection);
  const [settingsTab, setSettingsTab] = useState<'api' | 'branding'>('api');
  const [railSearch, setRailSearch] = useState('');

  useEffect(() => {
    setLocalSection(activeSection);
  }, [activeSection]);

  const currentSection = localSection;

  const isApprover =
    session?.subRoleLabel === 'Principal' || session?.subRoleLabel === 'Admin';

  const goSection = (sec: SocialSection, nextSettingsTab?: 'api' | 'branding') => {
    if (nextSettingsTab) setSettingsTab(nextSettingsTab);
    setLocalSection(sec);
    if (onNavigateSection && sec === 'create') {
      // keep route synchronized gracefully if needed
    }
  };

  const handleSpotlightMove = (e: React.MouseEvent<HTMLElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty('--x', `${e.clientX - rect.left}px`);
    e.currentTarget.style.setProperty('--y', `${e.clientY - rect.top}px`);
  };

  const makeBlankDesign = (): SocialDesignRecord => {
    const now = new Date().toISOString().slice(0, 16).replace('T', ' ');
    return {
      id: `sd-${Date.now()}`,
      title: 'New Campus Social Post',
      prompt: '',
      folder: 'Templates',
      tags: ['campus'],
      format: 'ig-post',
      category: 'Admissions',
      language: 'English',
      headline: 'Admissions Open 2026–2027',
      subheadline: `${db.settings.schoolName} · Quality Education`,
      bodyText:
        'Enroll your child in a nurturing campus built on academic excellence, character, and modern STEM learning.',
      urduHeadline: 'داخلے جاری ہیں ٢٠٢٦-٢٠٢٧',
      urduBody: 'معیاری تعلیم اور بہترین اخلاقی تربیت کا ضامن تعلیمی ادارہ۔',
      badgeText: 'CAMPUS UPDATE',
      bgGradient: SOCIAL_GRADIENTS[0].bg,
      accentColor: SOCIAL_GRADIENTS[0].accent,
      textColor: SOCIAL_GRADIENTS[0].text,
      pattern: 'geometric-grid',
      overlayOpacity: 0.25,
      includeLogo: true,
      includeContactStrip: true,
      includeQr: false,
      qrUrl: `https://${brandKit.website || 'almizancrescent.edu.pk'}`,
      logoScale: 1,
      logoOffsetX: 0,
      logoOffsetY: 0,
      photoScale: 1,
      photoOffsetX: 0,
      photoOffsetY: 0,
      headlineSize: 28,
      bodySize: 13,
      caption: `Discover excellence at ${db.settings.schoolName}. Visit our admissions office today!`,
      hashtags: ['#Education', '#Admissions2026', '#STEMLearning', '#QualitySchooling'],
      whatsappText: `*${db.settings.schoolName}:* Admissions Open 2026–2027. Call ${brandKit.phone || db.settings.phone}.`,
      status: 'Draft',
      createdAt: now,
      updatedAt: now,
    };
  };

  const [design, setDesign] = useState<SocialDesignRecord>(
    () => savedDesigns[0] || makeBlankDesign()
  );
  const [undoStack, setUndoStack] = useState<SocialDesignRecord[]>([]);
  const [redoStack, setRedoStack] = useState<SocialDesignRecord[]>([]);
  const [promptInput, setPromptInput] = useState('');
  const [savedSearchHint, setSavedSearchHint] = useState('');
  const [variations, setVariations] = useState<
    ReturnType<typeof generateSmartLocalVariations>
  >([]);
  const [activeVarIdx, setActiveVarIdx] = useState(0);
  const [generating, setGenerating] = useState(false);
  const [translatingUrdu, setTranslatingUrdu] = useState(false);
  const [dataModalOpen, setDataModalOpen] = useState(false);
  const [chatbotOpen, setChatbotOpen] = useState(false);
  const [chatbotInitialPrompt, setChatbotInitialPrompt] = useState('');
  const [kbDocsCount, setKbDocsCount] = useState<number>(0);
  const [toast, setToast] = useState('');
  const [editingTagInput, setEditingTagInput] = useState('');

  // Consume deep-link search hint from Global Search (Ctrl+K)
  useEffect(() => {
    if (currentSection === 'saved' && pendingSearchFilter?.queryHint) {
      setSavedSearchHint(pendingSearchFilter.queryHint);
      setPendingSearchFilter(null);
    }
  }, [currentSection, pendingSearchFilter, setPendingSearchFilter]);

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3500);
  };

  const updateDesignWithHistory = (next: SocialDesignRecord) => {
    setUndoStack((prev) => [...prev.slice(-19), design]);
    setRedoStack([]);
    setDesign({
      ...next,
      updatedAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
    });
  };

  const handleUndo = () => {
    if (undoStack.length === 0) return;
    const prev = undoStack[undoStack.length - 1];
    setRedoStack((r) => [design, ...r]);
    setUndoStack((u) => u.slice(0, -1));
    setDesign(prev);
  };

  const handleRedo = () => {
    if (redoStack.length === 0) return;
    const next = redoStack[0];
    setUndoStack((u) => [...u, design]);
    setRedoStack((r) => r.slice(1));
    setDesign(next);
  };

  const persistDesign = (target: SocialDesignRecord, silent = false) => {
    const stamped = {
      ...target,
      updatedAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
    };
    setDesign(stamped);
    setDb((prev) => {
      const list = prev.socialSavedDesigns || [];
      const exists = list.some((d) => d.id === stamped.id);
      return {
        ...prev,
        socialSavedDesigns: exists
          ? list.map((d) => (d.id === stamped.id ? stamped : d))
          : [stamped, ...list],
      };
    });
    if (!silent) {
      logActivity('Social Design Saved', `Saved "${stamped.title}" (${stamped.status})`);
      notify(`Saved "${stamped.title}" to ${stamped.folder}.`);
    }
  };

  const deleteSavedDesign = (id: string, title: string) => {
    setDb((prev) => ({
      ...prev,
      socialSavedDesigns: (prev.socialSavedDesigns || []).filter((d) => d.id !== id),
    }));
    logActivity('Social Design Deleted', `Deleted "${title}"`);
    notify(`Deleted "${title}".`);
  };

  const duplicateSavedDesign = (item: SocialDesignRecord) => {
    const now = new Date().toISOString().slice(0, 16).replace('T', ' ');
    const copy: SocialDesignRecord = {
      ...item,
      id: `sd-${Date.now()}`,
      title: `${item.title} (Copy)`,
      status: 'Draft',
      approvedBy: undefined,
      approvedAt: undefined,
      createdAt: now,
      updatedAt: now,
    };
    setDb((prev) => ({
      ...prev,
      socialSavedDesigns: [copy, ...(prev.socialSavedDesigns || [])],
    }));
    setDesign(copy);
    logActivity('Social Design Duplicated', `Duplicated "${item.title}"`);
    notify(`Created editable copy of "${item.title}".`);
  };

  const handleGenerate = async (
    overridePrompt?: string,
    toneShift?: 'More formal' | 'More festive',
    overrideCategory?: SocialCategory,
    overrideFormat?: SocialFormatId
  ) => {
    const p = (overridePrompt ?? promptInput).trim();
    if (!p) {
      notify('Enter a post prompt or click a suggestion below.');
      return;
    }
    const targetCategory = overrideCategory || design.category;
    const targetFormat = overrideFormat || design.format;
    setGenerating(true);

    const localVars = generateSmartLocalVariations(
      p,
      { format: targetFormat, category: targetCategory, language: design.language, toneShift },
      db.settings,
      brandKit
    );

    let chosenVars = localVars;
    let caption = `${p} — Learn more at ${db.settings.schoolName}.`;
    let hashtags = brandKit.defaultHashtags.split(/\s+/).filter(Boolean);
    let whatsappText = `*${db.settings.schoolName}*\n${p}\nContact: ${brandKit.phone || db.settings.phone}`;

    if (aiConfig.provider === 'Gemini Server Proxy') {
      try {
        const res = await fetch('/api/ai/social-studio', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            mode: 'variations',
            prompt: p,
            schoolName: db.settings.schoolName,
            motto: db.settings.tagline,
            brandVoice: brandKit.brandVoice,
            format: targetFormat,
            category: targetCategory,
            language: design.language,
            toneShift,
            model: aiConfig.chatModel,
          }),
        });
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data.variations) && data.variations.length >= 1) {
            chosenVars = data.variations
              .slice(0, 3)
              .map((v: Partial<(typeof localVars)[0]>, idx: number) => ({
                ...localVars[idx % localVars.length],
                ...v,
                bgGradient: SOCIAL_GRADIENTS[idx % SOCIAL_GRADIENTS.length].bg,
                accentColor: SOCIAL_GRADIENTS[idx % SOCIAL_GRADIENTS.length].accent,
                textColor: SOCIAL_GRADIENTS[idx % SOCIAL_GRADIENTS.length].text,
              }));
          }
          if (data.caption) caption = data.caption;
          if (Array.isArray(data.hashtags) && data.hashtags.length > 0) hashtags = data.hashtags;
          if (data.whatsappText) whatsappText = data.whatsappText;
        }
      } catch {
        // local variations fallback already populated
      }
    }

    setVariations(chosenVars);
    setActiveVarIdx(0);

    const first = chosenVars[0];
    const now = new Date().toISOString().slice(0, 16).replace('T', ' ');
    const created: SocialDesignRecord = {
      ...design,
      id: `sd-${Date.now()}`,
      title: first.headline.slice(0, 46),
      prompt: p,
      format: targetFormat,
      category: targetCategory,
      badgeText: first.badgeText,
      headline: first.headline,
      subheadline: first.subheadline,
      bodyText: first.bodyText,
      urduHeadline: first.urduHeadline,
      urduBody: first.urduBody,
      bgGradient: first.bgGradient,
      accentColor: first.accentColor,
      textColor: first.textColor,
      pattern: first.pattern,
      caption,
      hashtags,
      whatsappText,
      status: 'Draft',
      variationLabel: first.variationLabel,
      createdAt: now,
      updatedAt: now,
    };

    updateDesignWithHistory(created);
    setDb((prev) => ({
      ...prev,
      socialHistory: [
        {
          id: `sh-${Date.now()}`,
          prompt: p,
          format: targetFormat,
          title: created.title,
          createdAt: now,
          designId: created.id,
        },
        ...(prev.socialHistory || []),
      ].slice(0, 40),
    }));
    logActivity('Social Post Created', `Generated 3 variations for "${p.slice(0, 60)}"`);
    notify('Generated 3 distinct design variations. Pick one or customize below.');
    setGenerating(false);
  };

  const handleTranslateUrdu = async () => {
    setTranslatingUrdu(true);
    let urduHeadline = design.urduHeadline || 'اہم تعلیمی اعلان';
    let urduBody = design.urduBody || `${design.headline} — ${db.settings.schoolName}`;
    try {
      const res = await fetch('/api/ai/social-studio', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'translate-urdu',
          headline: design.headline,
          bodyText: design.bodyText,
          model: aiConfig.chatModel,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.urduHeadline) urduHeadline = data.urduHeadline;
        if (data.urduBody) urduBody = data.urduBody;
      }
    } catch {
      // keep fallback
    }
    updateDesignWithHistory({
      ...design,
      language: 'Bilingual',
      urduHeadline,
      urduBody,
    });
    setTranslatingUrdu(false);
    notify('Bilingual Urdu Nastaliq text updated.');
  };

  const handleTemplateSelect = (tpl: SocialTemplate) => {
    const now = new Date().toISOString().slice(0, 16).replace('T', ' ');
    const next: SocialDesignRecord = {
      ...makeBlankDesign(),
      id: `sd-${Date.now()}`,
      title: tpl.name,
      prompt: tpl.name,
      folder:
        tpl.category === 'Admissions'
          ? 'Admissions'
          : tpl.category === 'Events'
          ? 'Events'
          : tpl.category === 'Results & Toppers'
          ? 'Results'
          : tpl.category === 'Special Days'
          ? 'Special Days'
          : 'Templates',
      tags: [tpl.category.toLowerCase(), tpl.language.toLowerCase()],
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
      createdAt: now,
      updatedAt: now,
    };
    updateDesignWithHistory(next);
    goSection('create');
    notify(`Loaded template "${tpl.name}" into editor.`);
  };

  const handleApplyDataFill = (payload: DataFillPayload) => {
    const next: SocialDesignRecord = {
      ...design,
      id: `sd-${Date.now()}`,
      title: payload.title,
      folder: payload.folder,
      tags: payload.tags,
      category: payload.category,
      badgeText: payload.badgeText,
      headline: payload.headline,
      subheadline: payload.subheadline,
      bodyText: payload.bodyText,
      urduHeadline: payload.urduHeadline,
      urduBody: payload.urduBody,
      photoUrl: payload.photoUrl,
      studentIds: payload.studentIds,
      caption: payload.caption,
      whatsappText: payload.whatsappText,
      status: 'Draft',
    };
    updateDesignWithHistory(next);
    setDataModalOpen(false);
    goSection('create');
    notify(`Auto-filled "${payload.title}" from live school data.`);
  };

  const handleBulkToppers = (payloads: DataFillPayload[]) => {
    const now = new Date().toISOString().slice(0, 16).replace('T', ' ');
    const created: SocialDesignRecord[] = payloads.map((p, idx) => ({
      ...makeBlankDesign(),
      id: `sd-bulk-${Date.now()}-${idx}`,
      title: p.title,
      folder: 'Results',
      tags: p.tags,
      category: p.category,
      badgeText: p.badgeText,
      headline: p.headline,
      subheadline: p.subheadline,
      bodyText: p.bodyText,
      urduHeadline: p.urduHeadline,
      urduBody: p.urduBody,
      photoUrl: p.photoUrl,
      studentIds: p.studentIds,
      caption: p.caption,
      whatsappText: p.whatsappText,
      bgGradient: SOCIAL_GRADIENTS[idx % SOCIAL_GRADIENTS.length].bg,
      accentColor: SOCIAL_GRADIENTS[idx % SOCIAL_GRADIENTS.length].accent,
      textColor: SOCIAL_GRADIENTS[idx % SOCIAL_GRADIENTS.length].text,
      status: 'Draft',
      createdAt: now,
      updatedAt: now,
    }));
    setDb((prev) => ({
      ...prev,
      socialSavedDesigns: [...created, ...(prev.socialSavedDesigns || [])],
    }));
    if (created[0]) setDesign(created[0]);
    logActivity(
      'Bulk Toppers Cards Created',
      `Created ${created.length} consented topper spotlight cards`
    );
    setDataModalOpen(false);
    goSection('saved');
    notify(`Created ${created.length} consented topper cards in Saved Designs.`);
  };

  const handleOpenHistoryItem = (item: SocialHistoryItem) => {
    setPromptInput(item.prompt);
    const match = savedDesigns.find((d) => d.id === item.designId);
    if (match) setDesign(match);
    goSection('create');
  };

  const handleDeleteHistoryItem = (id: string) => {
    setDb((prev) => ({
      ...prev,
      socialHistory: (prev.socialHistory || []).filter((h) => h.id !== id),
    }));
    notify('Removed history entry.');
  };

  const startFreshPost = () => {
    setDesign(makeBlankDesign());
    setPromptInput('');
    setVariations([]);
    goSection('create');
  };

  const popularTemplates = useMemo(() => db.socialTemplates.slice(0, 4), [db.socialTemplates]);
  const preFlightChecks = useMemo(() => runPostPreFlightCheck(design, db), [design, db]);
  const hasConsentBlocker = preFlightChecks.some((c) => c.id === 'consent' && c.status === 'fail');
  const canDownload =
    (design.status === 'Approved' || design.status === 'Posted') && !hasConsentBlocker;

  const filteredRecent = useMemo(() => {
    const q = railSearch.trim().toLowerCase();
    if (!q) return historyList.slice(0, 12);
    return historyList.filter((item) =>
      `${item.title} ${item.prompt} ${item.format}`.toLowerCase().includes(q)
    );
  }, [historyList, railSearch]);

  const schoolInitial = (db.settings.schoolName || 'S').trim().charAt(0).toUpperCase();

  const sectionHeaderLabel =
    currentSection === 'history'
      ? isUrdu ? 'میری پوسٹس' : 'My Posts'
      : currentSection === 'saved'
      ? isUrdu ? 'پسندیدہ' : 'Favourites'
      : currentSection === 'settings'
      ? isUrdu ? 'سیٹنگز' : 'Settings'
      : currentSection === 'templates'
      ? isUrdu ? 'ٹیمپلیٹس' : 'Templates'
      : currentSection === 'carousel'
      ? isUrdu ? 'کیراسل میکر' : 'Carousel Maker'
      : currentSection === 'collage'
      ? isUrdu ? 'ایونٹ کولاج' : 'Event Collage'
      : currentSection === 'campaign'
      ? isUrdu ? 'مہم اور ریلز' : 'Campaign & Reels'
      : currentSection === 'calendar'
      ? isUrdu ? 'مواد کیلنڈر' : 'Content Calendar'
      : currentSection === 'approvals'
      ? isUrdu ? 'منظوریاں اور ٹریکر' : 'Approvals & Tracker'
      : currentSection === 'knowledge-base'
      ? isUrdu ? 'اسکول نالج بیس' : 'Knowledge Base'
      : isUrdu ? 'سوشل میڈیا پوسٹس' : 'Social Media Posts';

  return (
    <div className="flex flex-col lg:flex-row min-h-[calc(100vh-4rem)] bg-[#F8FAFC]">
      {/* INNER LEFT STUDIO RAIL (matching laptop mockup & photo) */}
      <aside className="w-full lg:w-[244px] shrink-0 bg-white border-b lg:border-b-0 lg:border-r border-[#E3E8EE] flex flex-col">
        <div className="p-3.5 space-y-2.5 flex-1">
          <button
            type="button"
            onClick={startFreshPost}
            className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-[10px] text-[13px] font-medium transition-colors text-left ${
              currentSection === 'create'
                ? 'bg-[#EAF3FE] text-[#0F1F3D] font-semibold'
                : 'text-[#334155] hover:bg-[#F1F5F9]'
            }`}
          >
            <SquarePen className="w-4 h-4 shrink-0 text-[#1D4ED8]" />
            <span className={isUrdu ? 'font-urdu text-[14px]' : ''}>
              {isUrdu ? 'نئی پوسٹ بنائیں' : 'Create Post'}
            </span>
          </button>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={railSearch}
              onChange={(e) => setRailSearch(e.target.value)}
              placeholder={isUrdu ? 'پوسٹ تلاش کریں' : 'Search Post'}
              className="w-full pl-8 pr-3 py-1.5 text-xs border border-[#E3E8EE] rounded-[8px] bg-[#F8FAFC] text-[#0F1F3D] placeholder:text-[#94A3B8] focus:bg-white focus:border-[#1D4ED8] focus:outline-none"
            />
          </div>

          <div className="space-y-0.5 pt-1">
            <button
              type="button"
              onClick={() => goSection('history')}
              className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-[10px] text-[13px] transition-colors text-left ${
                currentSection === 'history'
                  ? 'bg-[#EAF3FE] text-[#0F1F3D] font-semibold'
                  : 'text-[#4B5875] hover:bg-[#F1F5F9] font-medium'
              }`}
            >
              <span className="flex items-center gap-2.5 truncate">
                <History className="w-4 h-4 shrink-0" />
                <span className={isUrdu ? 'font-urdu text-[14px]' : ''}>
                  {isUrdu ? 'میری پوسٹس' : 'My Posts'}
                </span>
              </span>
              {historyList.length > 0 && (
                <span className="text-[11px] font-semibold tabular-nums text-[#64748B]">
                  {historyList.length}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => goSection('saved')}
              className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-[10px] text-[13px] transition-colors text-left ${
                currentSection === 'saved'
                  ? 'bg-[#EAF3FE] text-[#0F1F3D] font-semibold'
                  : 'text-[#4B5875] hover:bg-[#F1F5F9] font-medium'
              }`}
            >
              <span className="flex items-center gap-2.5 truncate">
                <Bookmark className="w-4 h-4 shrink-0" />
                <span className={isUrdu ? 'font-urdu text-[14px]' : ''}>
                  {isUrdu ? 'پسندیدہ' : 'Favourites'}
                </span>
              </span>
              {savedDesigns.length > 0 && (
                <span className="text-[11px] font-semibold tabular-nums text-[#64748B]">
                  {savedDesigns.length}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => goSection('knowledge-base')}
              className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-[10px] text-[13px] transition-colors text-left ${
                currentSection === 'knowledge-base'
                  ? 'bg-[#EAF3FE] text-[#0F1F3D] font-semibold'
                  : 'text-[#4B5875] hover:bg-[#F1F5F9] font-medium'
              }`}
            >
              <span className="flex items-center gap-2.5 truncate">
                <BookOpen className="w-4 h-4 shrink-0 text-[#1D4ED8]" />
                <span className={isUrdu ? 'font-urdu text-[14px]' : ''}>
                  {isUrdu ? 'نالج بیس' : 'Knowledge Base'}
                </span>
              </span>
              {kbDocsCount > 0 && (
                <span className="text-[11px] font-semibold tabular-nums text-[#1D4ED8]">
                  {kbDocsCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => goSection('settings', 'api')}
              className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-[10px] text-[13px] transition-colors text-left ${
                currentSection === 'settings'
                  ? 'bg-[#EAF3FE] text-[#0F1F3D] font-semibold'
                  : 'text-[#4B5875] hover:bg-[#F1F5F9] font-medium'
              }`}
            >
              <Settings className="w-4 h-4 shrink-0" />
              <span className={isUrdu ? 'font-urdu text-[14px]' : ''}>
                {isUrdu ? 'سیٹنگز' : 'Settings'}
              </span>
            </button>
          </div>

          <div className="pt-3 mt-2 border-t border-[#E3E8EE]">
            {filteredRecent.length === 0 ? (
              <p className={`px-2 py-3 text-[12px] leading-relaxed text-[#64748B] ${isUrdu ? 'font-urdu text-[13px]' : ''}`}>
                {railSearch.trim()
                  ? isUrdu ? 'کوئی پوسٹ نہیں ملی۔' : 'No matching posts found.'
                  : isUrdu ? 'آپ کی حالیہ پوسٹ گفتگو یہاں ظاہر ہوگی۔' : 'Your recent post conversations will appear here.'}
              </p>
            ) : (
              <div className="space-y-1 max-h-[280px] overflow-y-auto">
                {filteredRecent.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleOpenHistoryItem(item)}
                    className="w-full text-left px-2.5 py-2 rounded-[8px] hover:bg-[#F1F5F9] transition-colors"
                  >
                    <p className="text-[12px] font-medium text-[#0F1F3D] truncate">
                      {item.title}
                    </p>
                    <p className="text-[11px] text-[#64748B] truncate mt-0.5">
                      {item.prompt}
                    </p>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* School Branding Footer */}
        <button
          type="button"
          onClick={() => goSection('settings', 'branding')}
          className="px-3.5 py-3 border-t border-[#E3E8EE] flex items-center gap-2.5 hover:bg-[#F8FAFC] transition-colors text-left"
        >
          {db.settings.logoUrl ? (
            <img
              src={db.settings.logoUrl}
              alt={db.settings.schoolName}
              className="w-8 h-8 rounded-full border border-[#E3E8EE] object-contain bg-white shrink-0 p-0.5"
              referrerPolicy="no-referrer"
            />
          ) : (
            <span className="w-8 h-8 rounded-full bg-[#EAF3FE] text-[#1D4ED8] text-xs font-bold flex items-center justify-center shrink-0">
              {schoolInitial}
            </span>
          )}
          <div className="min-w-0">
            <p className="text-[12px] font-semibold text-[#0F1F3D] truncate">
              {db.settings.schoolName}
            </p>
            <p className={`text-[11px] text-[#64748B] truncate ${isUrdu ? 'font-urdu text-[12px]' : ''}`}>
              {brandKit.brandingSaved
                ? brandKit.featuredTagline || brandKit.address || (isUrdu ? 'اسکول برانڈنگ فعال ہے' : 'Brand identity active')
                : isUrdu ? 'لوگو اور رنگ شامل کریں' : 'Add logo & colors'}
            </p>
          </div>
        </button>
      </aside>

      {/* RIGHT MAIN STUDIO CANVAS */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Studio Header Bar */}
        <div className="px-5 sm:px-7 py-3.5 bg-white border-b border-[#E3E8EE] flex flex-wrap items-center justify-between gap-3">
          <h2 className={`text-[16px] font-bold text-[#0F1F3D] ${isUrdu ? 'font-urdu text-[18px]' : ''}`}>
            {sectionHeaderLabel}
          </h2>
          <div className="flex flex-wrap items-center gap-2.5">
            <p className="text-[11px] font-medium text-[#64748B] truncate">
              {aiConfig.chatModel} · {aiConfig.imageModel}
            </p>
            <button
              type="button"
              onClick={() => setChatbotOpen(true)}
              className="px-3 py-1.5 rounded-full bg-[#0F1F3D] text-white text-xs font-semibold hover:bg-[#1E3A5F] inline-flex items-center gap-1.5 transition-colors shadow-sm"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#FBBF24]" />
              {isUrdu ? 'اے آئی اسسٹنٹ' : 'AI Studio Assistant'}
            </button>
          </div>
        </div>

        <div className="flex-1 p-5 sm:p-7 space-y-5 max-w-[1160px] w-full mx-auto">
          {/* Toast Notification */}
          {toast && (
            <div className="rounded-[12px] border border-[#86EFAC] bg-[#DCFCE7] px-4 py-2.5 text-xs font-semibold text-[#15803D] flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{toast}</span>
            </div>
          )}

          {/* CREATE POST */}
          {currentSection === 'create' && (
            <div className="space-y-6">
              {/* Centered Prompt Hero matching mockup */}
              <div className="pt-2 space-y-5">
                <div className="text-center space-y-1">
                  <h1
                    className={`text-2xl sm:text-[28px] font-bold tracking-tight text-[#0F1F3D] ${
                      isUrdu ? 'font-urdu text-3xl' : ''
                    }`}
                  >
                    {isUrdu ? 'آج میں کیا بنانے میں آپ کی مدد کروں؟' : 'How can I help you create today?'}
                  </h1>
                </div>

                {/* Rounded Prompt Composer */}
                <div className="bg-white rounded-[16px] border border-[#CBD5E1] focus-within:border-[#2563EB] p-4 space-y-3 transition-all shadow-2xs">
                  <textarea
                    rows={2}
                    value={promptInput}
                    onChange={(e) => setPromptInput(e.target.value)}
                    onKeyDown={(e) => {
                      if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
                        e.preventDefault();
                        handleGenerate();
                      }
                    }}
                    placeholder={
                      isUrdu
                        ? 'جس سوشل میڈیا پوسٹ کو بنانا ہے اس کی تفصیل لکھیں...'
                        : 'Describe the social media post you want to create...'
                    }
                    className="w-full px-1 py-1 text-sm bg-transparent border-0 text-[#0F1F3D] placeholder:text-[#64748B] resize-none focus:outline-none focus:ring-0"
                  />

                  <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2 border-t border-[#E3E8EE]/70">
                    <div className="flex flex-wrap items-center gap-2">
                      <label className="px-3 py-1.5 rounded-[8px] text-xs font-medium border border-[#CBD5E1] text-[#334155] hover:bg-[#F8FAFC] cursor-pointer inline-flex items-center gap-1.5">
                        <ImageIcon className="w-3.5 h-3.5 text-[#1D4ED8]" />
                        {isUrdu ? 'تصویر' : 'Image'}
                        <input
                          type="file"
                          accept="image/*"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            e.target.value = '';
                            if (!f) return;
                            const r = new FileReader();
                            r.onload = () => {
                              if (typeof r.result === 'string') {
                                updateDesignWithHistory({ ...design, bgImageUrl: r.result as string });
                              }
                            };
                            r.readAsDataURL(f);
                          }}
                          className="hidden"
                        />
                      </label>

                      <label className="px-3 py-1.5 rounded-[8px] text-xs font-medium border border-[#CBD5E1] text-[#334155] hover:bg-[#F8FAFC] cursor-pointer inline-flex items-center gap-1.5">
                        <input
                          type="checkbox"
                          checked={design.includeLogo}
                          onChange={(e) =>
                            updateDesignWithHistory({ ...design, includeLogo: e.target.checked })
                          }
                        />
                        {isUrdu ? 'لوگو' : 'Logo'}
                      </label>

                      <select
                        value={design.format}
                        onChange={(e) =>
                          updateDesignWithHistory({
                            ...design,
                            format: e.target.value as SocialFormatId,
                          })
                        }
                        className="px-2.5 py-1.5 text-xs font-medium border border-[#CBD5E1] rounded-[8px] bg-white text-[#334155]"
                      >
                        {FORMAT_PRESETS.map((f) => (
                          <option key={f.id} value={f.id}>
                            {f.label} ({f.dimensionsLabel})
                          </option>
                        ))}
                      </select>

                      <select
                        value={design.language}
                        onChange={(e) =>
                          updateDesignWithHistory({
                            ...design,
                            language: e.target.value as SocialDesignRecord['language'],
                          })
                        }
                        className="px-2.5 py-1.5 text-xs font-medium border border-[#CBD5E1] rounded-[8px] bg-white text-[#334155]"
                      >
                        <option value="English">English</option>
                        <option value="Urdu">Urdu (اردو)</option>
                        <option value="Bilingual">Bilingual (EN + UR)</option>
                      </select>

                      <button
                        type="button"
                        onClick={() => setDataModalOpen(true)}
                        className="px-3 py-1.5 rounded-[8px] text-xs font-semibold border border-[#86EFAC] bg-[#F0FDF4] text-[#15803D] hover:bg-[#DCFCE7] inline-flex items-center gap-1.5 whitespace-nowrap"
                      >
                        <Database className="w-3.5 h-3.5" />
                        {isUrdu ? 'ڈیٹا سے بھریں' : 'Fill from Data'}
                      </button>
                    </div>

                    <button
                      type="button"
                      disabled={generating}
                      onClick={() => handleGenerate()}
                      title={isUrdu ? 'پوسٹ بنائیں' : 'Generate 3 variations'}
                      aria-label={isUrdu ? 'پوسٹ بنائیں' : 'Generate 3 variations'}
                      className="w-9 h-9 rounded-full bg-[#0F1F3D] text-white hover:bg-[#1E3A5F] disabled:opacity-50 inline-flex items-center justify-center transition-colors shrink-0"
                    >
                      {generating ? (
                        <Sparkles className="w-4 h-4 animate-pulse" />
                      ) : (
                        <ArrowUp className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>

                {/* Today's Suggestions with cursor-following spotlight hover glow */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className={`text-xs font-bold text-[#0F1F3D] ${isUrdu ? 'font-urdu text-sm' : ''}`}>
                        {isUrdu ? 'آج کی تجاویز' : "Today's suggestions"}
                      </p>
                      <p className="text-[11px] text-[#64748B]">
                        {isUrdu ? 'اسکول کیلنڈر اور آنے والی تقریبات کی بنیاد پر' : 'Based on school calendar and upcoming events'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => goSection('calendar')}
                      className="text-xs font-semibold text-[#1D4ED8] hover:underline"
                    >
                      {isUrdu ? 'کیلنڈر دیکھیں' : 'View calendar'}
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    {PROMPT_SUGGESTIONS.map((s) => (
                      <button
                        key={s.title}
                        type="button"
                        onMouseMove={handleSpotlightMove}
                        onClick={() => {
                          setPromptInput(s.prompt);
                          handleGenerate(s.prompt, undefined, s.category, s.format);
                        }}
                        className="spotlight-card text-left p-3.5 rounded-[12px] border border-[#E3E8EE] bg-white hover:border-[#38BDF8] transition-colors shadow-2xs"
                      >
                        <p
                          className={`text-xs font-bold text-[#0F1F3D] ${
                            isUrdu ? 'font-urdu text-sm' : ''
                          }`}
                        >
                          {isUrdu ? s.urduTitle : s.title}
                        </p>
                        <p className="text-[11px] text-[#64748B] mt-1 leading-relaxed">{s.sub}</p>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Popular Templates (clean empty state when empty) */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className={`text-xs font-bold text-[#0F1F3D] ${isUrdu ? 'font-urdu text-sm' : ''}`}>
                        {isUrdu ? 'مقبول ٹیمپلیٹس' : 'Popular templates'}
                      </p>
                      <p className="text-[11px] text-[#64748B]">
                        {isUrdu ? 'تدوین کے لیے تیار ڈیزائنز' : 'Ready-to-edit designs used frequently'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => goSection('templates')}
                      className="text-xs font-semibold text-[#1D4ED8] hover:underline"
                    >
                      {isUrdu
                        ? `سب دیکھیں (${db.socialTemplates.length})`
                        : `Browse all (${db.socialTemplates.length})`}
                    </button>
                  </div>

                  {popularTemplates.length === 0 ? (
                    <div className="rounded-[12px] border border-dashed border-[#CBD5E1] bg-white/80 py-8 px-4 text-center">
                      <p className={`text-xs font-semibold text-[#4B5875] ${isUrdu ? 'font-urdu text-sm' : ''}`}>
                        {isUrdu ? 'ابھی کوئی ٹیمپلیٹ شامل نہیں ہے' : 'No templates saved yet'}
                      </p>
                      <p className="text-[11px] text-[#64748B] mt-0.5">
                        {isUrdu
                          ? 'اوپر دیے گئے باکس سے نئی پوسٹ بنائیں۔'
                          : 'Use the prompt box above or click any suggestion to start creating.'}
                      </p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                      {popularTemplates.map((tpl) => (
                        <div
                          key={tpl.id}
                          onMouseMove={handleSpotlightMove}
                          className="spotlight-card rounded-[12px] border border-[#E3E8EE] hover:border-[#38BDF8] overflow-hidden bg-white flex flex-col transition-colors"
                        >
                          <div
                            className="h-20 p-3 flex flex-col justify-end text-white"
                            style={{ background: tpl.bgGradient }}
                          >
                            <p className="text-[11px] font-bold leading-tight line-clamp-2">
                              {tpl.headline}
                            </p>
                          </div>
                          <div className="px-3 py-2 flex items-center justify-between gap-2">
                            <span className="text-[11px] font-semibold text-[#0F1F3D] truncate">
                              {tpl.name}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleTemplateSelect(tpl)}
                              className="text-[11px] font-semibold text-[#1D4ED8] hover:underline inline-flex items-center gap-1 shrink-0"
                            >
                              <Edit3 className="w-3 h-3" /> {isUrdu ? 'تدوین' : 'Edit'}
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

          {/* 3 Variations Strip */}
          {variations.length > 0 && (
            <div className="bg-white rounded-[14px] border border-[#E3E8EE] p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-bold text-[#0F1F3D]">Variations:</span>
                {variations.map((v, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      setActiveVarIdx(idx);
                      updateDesignWithHistory({
                        ...design,
                        badgeText: v.badgeText,
                        headline: v.headline,
                        subheadline: v.subheadline,
                        bodyText: v.bodyText,
                        urduHeadline: v.urduHeadline,
                        urduBody: v.urduBody,
                        bgGradient: v.bgGradient,
                        accentColor: v.accentColor,
                        textColor: v.textColor,
                        pattern: v.pattern,
                        variationLabel: v.variationLabel,
                      });
                    }}
                    className={`px-3 py-1.5 rounded-[8px] text-xs font-semibold border ${
                      activeVarIdx === idx
                        ? 'bg-[#0F1F3D] text-white border-[#0F1F3D]'
                        : 'bg-[#F8FAFC] text-[#334155] border-[#CBD5E1]'
                    }`}
                  >
                    {idx + 1}. {v.variationLabel}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleGenerate(design.prompt || promptInput, 'More formal')}
                  className="px-3 py-1.5 rounded-[8px] text-xs font-semibold border border-[#CBD5E1] text-[#0F1F3D] hover:bg-[#F8FAFC]"
                >
                  More formal
                </button>
                <button
                  type="button"
                  onClick={() => handleGenerate(design.prompt || promptInput, 'More festive')}
                  className="px-3 py-1.5 rounded-[8px] text-xs font-semibold border border-[#CBD5E1] text-[#0F1F3D] hover:bg-[#F8FAFC]"
                >
                  More festive
                </button>
              </div>
            </div>
          )}

          {/* Live Editor: Preview + Controls */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Preview Column */}
            <div className="lg:col-span-6 space-y-4">
              <div className="bg-white rounded-[14px] border border-[#E3E8EE] p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#0F1F3D]">
                    Live Poster Preview ·{' '}
                    {FORMAT_PRESETS.find((f) => f.id === design.format)?.dimensionsLabel}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={handleUndo}
                      disabled={undoStack.length === 0}
                      title="Undo"
                      className="p-1.5 rounded-[8px] border border-[#CBD5E1] text-[#0F1F3D] disabled:opacity-35"
                    >
                      <Undo2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={handleRedo}
                      disabled={redoStack.length === 0}
                      title="Redo"
                      className="p-1.5 rounded-[8px] border border-[#CBD5E1] text-[#0F1F3D] disabled:opacity-35"
                    >
                      <Redo2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => persistDesign(design)}
                      className="px-3 py-1.5 rounded-[8px] text-xs font-semibold bg-[#0F1F3D] text-white inline-flex items-center gap-1"
                    >
                      <Save className="w-3.5 h-3.5" /> {isUrdu ? 'محفوظ کریں' : 'Save'}
                    </button>
                  </div>
                </div>

                <SocialPosterPreview
                  design={design}
                  settings={db.settings}
                  brandKit={brandKit}
                />

                {/* Approval Status + Download Bar */}
                <div className="pt-2 border-t border-[#E3E8EE] space-y-2.5">
                  {!canDownload && (
                    <div className="p-2.5 rounded-[8px] bg-[#FEF3C7] border border-[#FCD34D] text-[11px] text-[#92400E] flex flex-wrap items-center justify-between gap-2">
                      <span>
                        {hasConsentBlocker
                          ? 'Blocked: Featured student lacks verified parentConsent.'
                          : `Status: ${design.status}. Principal approval unlocks PNG/JPG/PDF downloads.`}
                      </span>
                      <div className="flex items-center gap-1.5">
                        {design.status === 'Draft' && (
                          <button
                            type="button"
                            onClick={() => {
                              const next = { ...design, status: 'Pending Approval' as const };
                              persistDesign(next, true);
                              notify('Submitted for Principal Approval.');
                            }}
                            className="px-2.5 py-1 rounded bg-[#D97706] text-white font-semibold inline-flex items-center gap-1"
                          >
                            <Send className="w-3 h-3" /> Send for Approval
                          </button>
                        )}
                        {isApprover && !hasConsentBlocker && (
                          <button
                            type="button"
                            onClick={() => {
                              const next: SocialDesignRecord = {
                                ...design,
                                status: 'Approved',
                                approvedBy: session?.displayName || 'Principal',
                                approvedAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
                              };
                              persistDesign(next, true);
                              logActivity('Social Post Approved', `Approved "${next.title}"`);
                              notify('Approved! Downloads unlocked.');
                            }}
                            className="px-2.5 py-1 rounded bg-[#059669] text-white font-semibold inline-flex items-center gap-1"
                          >
                            <CheckCircle2 className="w-3 h-3" /> Approve Now
                          </button>
                        )}
                      </div>
                    </div>
                  )}

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={!canDownload}
                      onClick={async () => {
                        await downloadDesignPng(design, db.settings, brandKit);
                        logActivity('Social Post Downloaded', `Downloaded PNG of "${design.title}"`);
                        notify('Downloaded PNG.');
                      }}
                      className="flex-1 py-2 px-3 rounded-[8px] text-xs font-semibold bg-[#059669] text-white disabled:opacity-40 inline-flex items-center justify-center gap-1.5"
                    >
                      <Download className="w-3.5 h-3.5" /> PNG
                    </button>
                    <button
                      type="button"
                      disabled={!canDownload}
                      onClick={async () => {
                        await downloadDesignJpg(design, db.settings, brandKit);
                        logActivity('Social Post Downloaded', `Downloaded JPG of "${design.title}"`);
                        notify('Downloaded JPG.');
                      }}
                      className="flex-1 py-2 px-3 rounded-[8px] text-xs font-semibold border border-[#CBD5E1] text-[#0F1F3D] disabled:opacity-40 inline-flex items-center justify-center gap-1.5"
                    >
                      <Download className="w-3.5 h-3.5" /> JPG
                    </button>
                    <button
                      type="button"
                      disabled={!canDownload}
                      onClick={async () => {
                        await downloadDesignPdf(design, db.settings, brandKit);
                        logActivity('Social Post Downloaded', `Downloaded PDF of "${design.title}"`);
                        notify('Downloaded PDF.');
                      }}
                      className="flex-1 py-2 px-3 rounded-[8px] text-xs font-semibold border border-[#CBD5E1] text-[#0F1F3D] disabled:opacity-40 inline-flex items-center justify-center gap-1.5"
                    >
                      <FileText className="w-3.5 h-3.5" /> PDF
                    </button>
                  </div>
                </div>
              </div>

              {/* Caption & WhatsApp Copy */}
              <div className="bg-white rounded-[14px] border border-[#E3E8EE] p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xs font-bold text-[#0F1F3D]">
                    Caption, Hashtags &amp; WhatsApp Copy
                  </h3>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(
                          `${design.caption}\n\n${design.hashtags.join(' ')}`
                        );
                        notify('Caption & hashtags copied.');
                      }}
                      className="px-2.5 py-1 rounded-[6px] text-[11px] font-semibold bg-[#EAF3FE] text-[#1D4ED8] inline-flex items-center gap-1"
                    >
                      <Copy className="w-3 h-3" /> Caption
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(design.whatsappText);
                        notify('WhatsApp message copied.');
                      }}
                      className="px-2.5 py-1 rounded-[6px] text-[11px] font-semibold bg-[#DCFCE7] text-[#15803D] inline-flex items-center gap-1"
                    >
                      <Copy className="w-3 h-3" /> WhatsApp
                    </button>
                  </div>
                </div>
                <textarea
                  rows={3}
                  value={design.caption}
                  onChange={(e) =>
                    updateDesignWithHistory({ ...design, caption: e.target.value })
                  }
                  className="w-full px-3 py-2 text-xs border border-[#CBD5E1] rounded-[8px]"
                  placeholder="Instagram / Facebook caption..."
                />
                <textarea
                  rows={2}
                  value={design.whatsappText}
                  onChange={(e) =>
                    updateDesignWithHistory({ ...design, whatsappText: e.target.value })
                  }
                  className="w-full px-3 py-2 text-xs border border-[#CBD5E1] rounded-[8px]"
                  placeholder="WhatsApp broadcast message..."
                />
              </div>

              {/* Pre-Flight Post Checker */}
              <div className="bg-white rounded-[14px] border border-[#E3E8EE] p-4 space-y-2">
                <h3 className="text-xs font-bold text-[#0F1F3D] flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-[#059669]" /> Pre-Flight Post Checker
                </h3>
                <div className="space-y-1.5">
                  {preFlightChecks.map((chk) => (
                    <div key={chk.id} className="flex items-start gap-2 text-[11px]">
                      {chk.status === 'pass' ? (
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#059669] shrink-0 mt-0.5" />
                      ) : (
                        <AlertTriangle
                          className={`w-3.5 h-3.5 shrink-0 mt-0.5 ${
                            chk.status === 'fail' ? 'text-[#D4574B]' : 'text-[#D97706]'
                          }`}
                        />
                      )}
                      <div>
                        <span className="font-semibold text-[#0F1F3D]">{chk.label}: </span>
                        <span className="text-[#64748B]">{chk.detail}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Editor Controls Column */}
            <div className="lg:col-span-6 bg-white rounded-[14px] border border-[#E3E8EE] p-4 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="block font-semibold text-[#0F1F3D] mb-1">Design Title</label>
                  <input
                    value={design.title}
                    onChange={(e) =>
                      updateDesignWithHistory({ ...design, title: e.target.value })
                    }
                    className="w-full px-3 py-1.5 border border-[#CBD5E1] rounded-[8px]"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#0F1F3D] mb-1">
                    Folder &amp; Category
                  </label>
                  <div className="flex gap-1.5">
                    <select
                      value={design.folder}
                      onChange={(e) =>
                        updateDesignWithHistory({ ...design, folder: e.target.value })
                      }
                      className="w-1/2 px-2 py-1.5 border border-[#CBD5E1] rounded-[8px] bg-white"
                    >
                      {SOCIAL_FOLDERS.filter((f) => f !== 'All Designs').map((f) => (
                        <option key={f} value={f}>
                          {f}
                        </option>
                      ))}
                    </select>
                    <select
                      value={design.category}
                      onChange={(e) =>
                        updateDesignWithHistory({
                          ...design,
                          category: e.target.value as SocialCategory,
                        })
                      }
                      className="w-1/2 px-2 py-1.5 border border-[#CBD5E1] rounded-[8px] bg-white"
                    >
                      {SOCIAL_CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              <div className="space-y-2.5 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="block font-semibold text-[#0F1F3D] mb-1">Badge Label</label>
                    <input
                      value={design.badgeText || ''}
                      onChange={(e) =>
                        updateDesignWithHistory({ ...design, badgeText: e.target.value })
                      }
                      className="w-full px-3 py-1.5 border border-[#CBD5E1] rounded-[8px]"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-[#0F1F3D] mb-1">
                      Headline Size ({design.headlineSize}px)
                    </label>
                    <input
                      type="range"
                      min={18}
                      max={36}
                      value={design.headlineSize}
                      onChange={(e) =>
                        updateDesignWithHistory({
                          ...design,
                          headlineSize: Number(e.target.value),
                        })
                      }
                      className="w-full"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-semibold text-[#0F1F3D] mb-1">Headline</label>
                  <input
                    value={design.headline}
                    onChange={(e) =>
                      updateDesignWithHistory({ ...design, headline: e.target.value })
                    }
                    className="w-full px-3 py-1.5 border border-[#CBD5E1] rounded-[8px]"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#0F1F3D] mb-1">Subheadline</label>
                  <input
                    value={design.subheadline}
                    onChange={(e) =>
                      updateDesignWithHistory({ ...design, subheadline: e.target.value })
                    }
                    className="w-full px-3 py-1.5 border border-[#CBD5E1] rounded-[8px]"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#0F1F3D] mb-1">Message Body</label>
                  <textarea
                    rows={2}
                    value={design.bodyText}
                    onChange={(e) =>
                      updateDesignWithHistory({ ...design, bodyText: e.target.value })
                    }
                    className="w-full px-3 py-1.5 border border-[#CBD5E1] rounded-[8px]"
                  />
                </div>
              </div>

              {/* Bilingual Urdu Section */}
              <div className="p-3 rounded-[10px] border border-[#E3E8EE] bg-[#F8FAFC] space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-[#0F1F3D] flex items-center gap-1.5">
                    <Languages className="w-3.5 h-3.5 text-[#059669]" /> Bilingual Urdu (Nastaliq RTL)
                  </span>
                  <button
                    type="button"
                    disabled={translatingUrdu}
                    onClick={handleTranslateUrdu}
                    className="px-2.5 py-1 rounded-[6px] text-[11px] font-semibold bg-[#1D4ED8] text-white"
                  >
                    {translatingUrdu ? 'Translating...' : 'Translate to Urdu'}
                  </button>
                </div>
                <input
                  dir="rtl"
                  value={design.urduHeadline || ''}
                  onChange={(e) =>
                    updateDesignWithHistory({ ...design, urduHeadline: e.target.value })
                  }
                  placeholder="اردو سرخی..."
                  className="w-full px-3 py-1.5 border border-[#CBD5E1] rounded-[8px] font-urdu bg-white"
                />
                <input
                  dir="rtl"
                  value={design.urduBody || ''}
                  onChange={(e) =>
                    updateDesignWithHistory({ ...design, urduBody: e.target.value })
                  }
                  placeholder="اردو پیغام..."
                  className="w-full px-3 py-1.5 border border-[#CBD5E1] rounded-[8px] font-urdu bg-white"
                />
              </div>

              {/* Theme Palette & Pattern */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="block font-semibold text-[#0F1F3D] mb-1">Theme Palette</label>
                  <div className="flex flex-wrap gap-1.5">
                    {SOCIAL_GRADIENTS.map((g) => (
                      <button
                        key={g.label}
                        type="button"
                        title={g.label}
                        onClick={() =>
                          updateDesignWithHistory({
                            ...design,
                            bgGradient: g.bg,
                            accentColor: g.accent,
                            textColor: g.text,
                          })
                        }
                        className={`w-7 h-7 rounded-full border-2 ${
                          design.bgGradient === g.bg
                            ? 'border-[#0F1F3D] scale-110'
                            : 'border-white shadow-xs'
                        }`}
                        style={{ background: g.bg }}
                      />
                    ))}
                  </div>
                </div>
                <div>
                  <label className="block font-semibold text-[#0F1F3D] mb-1">
                    Pattern Overlay
                  </label>
                  <select
                    value={design.pattern}
                    onChange={(e) =>
                      updateDesignWithHistory({
                        ...design,
                        pattern: e.target.value as SocialPatternId,
                      })
                    }
                    className="w-full px-2.5 py-1.5 border border-[#CBD5E1] rounded-[8px] bg-white"
                  >
                    {SOCIAL_PATTERNS.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Image, Logo & Tag Tools */}
              <div className="p-3 rounded-[10px] border border-[#E3E8EE] space-y-2.5 text-xs">
                <div className="flex flex-wrap items-center gap-3">
                  <label className="flex items-center gap-1.5 font-semibold text-[#0F1F3D] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={design.includeContactStrip}
                      onChange={(e) =>
                        updateDesignWithHistory({
                          ...design,
                          includeContactStrip: e.target.checked,
                        })
                      }
                    />
                    Contact Strip
                  </label>
                  <label className="flex items-center gap-1.5 font-semibold text-[#0F1F3D] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={design.includeQr}
                      onChange={(e) =>
                        updateDesignWithHistory({ ...design, includeQr: e.target.checked })
                      }
                    />
                    QR Code
                  </label>
                  {design.bgImageUrl && (
                    <button
                      type="button"
                      onClick={() =>
                        updateDesignWithHistory({ ...design, bgImageUrl: undefined })
                      }
                      className="text-[11px] font-semibold text-[#D4574B] hover:underline"
                    >
                      Remove Background Image
                    </button>
                  )}
                  {design.photoUrl && (
                    <button
                      type="button"
                      onClick={() =>
                        updateDesignWithHistory({
                          ...design,
                          photoUrl: undefined,
                          studentIds: [],
                        })
                      }
                      className="text-[11px] font-semibold text-[#D4574B] hover:underline"
                    >
                      Remove Portrait
                    </button>
                  )}
                </div>

                {design.bgImageUrl && (
                  <div>
                    <label className="block font-semibold text-[#334155]">
                      Background Dimming Overlay ({Math.round(design.overlayOpacity * 100)}%)
                    </label>
                    <input
                      type="range"
                      min={0}
                      max={0.85}
                      step={0.05}
                      value={design.overlayOpacity}
                      onChange={(e) =>
                        updateDesignWithHistory({
                          ...design,
                          overlayOpacity: Number(e.target.value),
                        })
                      }
                      className="w-full"
                    />
                  </div>
                )}

                <div className="grid grid-cols-2 gap-3 pt-1">
                  <div>
                    <label className="block font-semibold text-[#334155] mb-1">
                      Logo Scale ({design.logoScale.toFixed(1)}x)
                    </label>
                    <input
                      type="range"
                      min={0.7}
                      max={1.5}
                      step={0.1}
                      value={design.logoScale}
                      onChange={(e) =>
                        updateDesignWithHistory({
                          ...design,
                          logoScale: Number(e.target.value),
                        })
                      }
                      className="w-full"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-[#334155] mb-1">
                      Logo Nudge X / Y
                    </label>
                    <div className="flex gap-1">
                      <button
                        type="button"
                        onClick={() =>
                          updateDesignWithHistory({
                            ...design,
                            logoOffsetX: design.logoOffsetX - 6,
                          })
                        }
                        className="px-2 py-1 border rounded"
                      >
                        ←
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          updateDesignWithHistory({
                            ...design,
                            logoOffsetX: design.logoOffsetX + 6,
                          })
                        }
                        className="px-2 py-1 border rounded"
                      >
                        →
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          updateDesignWithHistory({
                            ...design,
                            logoOffsetY: design.logoOffsetY - 6,
                          })
                        }
                        className="px-2 py-1 border rounded"
                      >
                        ↑
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          updateDesignWithHistory({
                            ...design,
                            logoOffsetY: design.logoOffsetY + 6,
                          })
                        }
                        className="px-2 py-1 border rounded"
                      >
                        ↓
                      </button>
                    </div>
                  </div>
                </div>

                {/* Tags */}
                <div className="pt-1 flex flex-wrap items-center gap-1.5">
                  {design.tags.map((tg) => (
                    <span
                      key={tg}
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-[#334155]"
                    >
                      #{tg}
                      <button
                        type="button"
                        onClick={() =>
                          updateDesignWithHistory({
                            ...design,
                            tags: design.tags.filter((x) => x !== tg),
                          })
                        }
                        className="text-[#64748B] hover:text-[#DC2626]"
                      >
                        ×
                      </button>
                    </span>
                  ))}
                  <input
                    value={editingTagInput}
                    onChange={(e) => setEditingTagInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && editingTagInput.trim()) {
                        e.preventDefault();
                        updateDesignWithHistory({
                          ...design,
                          tags: [...design.tags, editingTagInput.trim().toLowerCase()],
                        });
                        setEditingTagInput('');
                      }
                    }}
                    placeholder="+ tag (Enter)"
                    className="px-2 py-0.5 text-[11px] border border-[#CBD5E1] rounded w-24"
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {currentSection === 'templates' && (
        <SocialTemplateGallery
          templates={db.socialTemplates}
          settings={db.settings}
          brandKit={brandKit}
          onSelectTemplate={handleTemplateSelect}
        />
      )}

      {currentSection === 'carousel' && (
        <CarouselMakerView
          design={design}
          db={db}
          brandKit={brandKit}
          isApprover={isApprover}
          onChangeDesign={setDesign}
          onSaveDesign={(d) => persistDesign(d)}
          onNotify={notify}
          onLog={logActivity}
        />
      )}

      {currentSection === 'collage' && (
        <EventCollageView
          design={design}
          db={db}
          brandKit={brandKit}
          onChangeDesign={setDesign}
          onSaveDesign={(d) => persistDesign(d)}
          onNotify={notify}
          onLog={logActivity}
        />
      )}

      {currentSection === 'campaign' && (
        <CampaignAndReelView
          db={db}
          brandKit={brandKit}
          baseDesign={design}
          onSaveMultiple={(items) => {
            setDb((prev) => ({
              ...prev,
              socialSavedDesigns: [...items, ...(prev.socialSavedDesigns || [])],
            }));
            logActivity('Campaign Pack Saved', `Saved ${items.length} campaign designs`);
          }}
          onNotify={notify}
          onLog={logActivity}
        />
      )}

      {currentSection === 'calendar' && (
        <SocialCalendarView
          entries={calendarEntries}
          onUpdateEntries={(next) => setDb((prev) => ({ ...prev, socialCalendar: next }))}
          onCreatePostFromEntry={(entry) => {
            setPromptInput(entry.defaultPrompt);
            goSection('create');
            handleGenerate(entry.defaultPrompt, undefined, entry.category, 'ig-post');
          }}
        />
      )}

      {currentSection === 'history' && (
        <SocialHistoryView
          history={historyList}
          savedDesigns={savedDesigns}
          isUrdu={isUrdu}
          onStartNew={startFreshPost}
          onOpenFromHistory={handleOpenHistoryItem}
          onDeleteHistoryItem={handleDeleteHistoryItem}
        />
      )}

      {currentSection === 'saved' && (
        <SocialSavedDesignsView
          key={savedSearchHint}
          designs={savedDesigns}
          isUrdu={isUrdu}
          isApprover={isApprover}
          initialSearch={savedSearchHint}
          onStartNew={startFreshPost}
          onOpenDesign={(d) => {
            setDesign(d);
            goSection(d.format === 'carousel' ? 'carousel' : 'create');
          }}
          onDuplicate={duplicateSavedDesign}
          onDelete={deleteSavedDesign}
          onSubmitApproval={(d) => {
            persistDesign({ ...d, status: 'Pending Approval' }, true);
            notify(`Submitted "${d.title}" for approval.`);
          }}
          onApprove={(d) => {
            persistDesign(
              {
                ...d,
                status: 'Approved',
                approvedBy: session?.displayName || 'Principal',
                approvedAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
              },
              true
            );
            logActivity('Social Post Approved', `Approved "${d.title}"`);
            notify(`Approved "${d.title}".`);
          }}
        />
      )}

      {currentSection === 'approvals' && (
        <ApprovalAndTrackerView
          designs={savedDesigns}
          isApprover={isApprover}
          approverName={session?.displayName || 'Principal'}
          onUpdateDesign={(next) => persistDesign(next, true)}
          onOpenDesign={(d) => {
            setDesign(d);
            goSection(d.format === 'carousel' ? 'carousel' : 'create');
          }}
          onLog={logActivity}
          onNotify={notify}
        />
      )}

      {currentSection === 'settings' && (
        <SocialSettingsPanel
          db={db}
          brandKit={brandKit}
          aiConfig={aiConfig}
          isUrdu={isUrdu}
          isAdmin={session?.portal === 'admin'}
          initialTab={settingsTab}
          onSaveBrandKit={(nextKit, nextLogo, nextSchoolName) => {
            setDb((prev) => ({
              ...prev,
              socialBrandKit: { ...nextKit, brandingSaved: true },
              settings: {
                ...prev.settings,
                logoUrl: nextLogo || prev.settings.logoUrl,
                schoolName: nextSchoolName || prev.settings.schoolName,
                phone: nextKit.phone || prev.settings.phone,
                address: nextKit.address || prev.settings.address,
                tagline: nextKit.featuredTagline || prev.settings.tagline,
              },
            }));
            logActivity('Social Brand Kit Updated', 'Updated social branding & voice settings');
          }}
          onSaveAiConfig={(nextAi) => {
            setDb((prev) => ({ ...prev, socialAiConfig: nextAi }));
            logActivity('Social AI Config Updated', `Model: ${nextAi.chatModel}`);
          }}
          onImportFromPortal={() => {
            setDb((prev) => ({
              ...prev,
              socialBrandKit: {
                ...(prev.socialBrandKit || DEFAULT_BRAND_KIT),
                phone: prev.settings.phone,
                address: prev.settings.address,
              },
            }));
          }}
          onNotify={notify}
        />
      )}

      {currentSection === 'knowledge-base' && (
        <SocialKnowledgeBaseView
          isAdmin={session?.portal === 'admin'}
          portalRole={session?.portal || 'admin'}
          uploaderName={session?.displayName || 'Admin'}
          schoolName={db.settings.schoolName}
          isUrdu={isUrdu}
          onNotify={notify}
          onDocsCountChange={setKbDocsCount}
          onOpenChatbotWithPrompt={(prompt) => {
            setChatbotInitialPrompt(prompt);
            setChatbotOpen(true);
          }}
        />
      )}

      {dataModalOpen && (
        <SocialDataFillModal
          db={db}
          onClose={() => setDataModalOpen(false)}
          onApplyPayload={handleApplyDataFill}
          onBulkCreateToppers={handleBulkToppers}
        />
      )}

      <SocialStudioChatbot
        open={chatbotOpen}
        onClose={() => setChatbotOpen(false)}
        currentDesign={design}
        brandKit={brandKit}
        initialPrompt={chatbotInitialPrompt}
        onConsumeInitialPrompt={() => setChatbotInitialPrompt('')}
        onOpenKnowledgeBase={() => goSection('knowledge-base')}
        onApplyPostAction={(patch) => {
          updateDesignWithHistory({
            ...design,
            ...patch,
            updatedAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
          });
          goSection('create');
          logActivity('Social Post Updated via RAG AI', patch.headline || 'Applied RAG draft to canvas');
          notify('Applied RAG post draft to the Post Editor.');
        }}
        onSavePostAction={(patch) => {
          const now = new Date().toISOString().slice(0, 16).replace('T', ' ');
          const savedItem: SocialDesignRecord = {
            ...design,
            ...patch,
            id: `sd-${Date.now()}`,
            title: patch.headline || design.title,
            createdAt: now,
            updatedAt: now,
          };
          persistDesign(savedItem, true);
          logActivity('Social Post Saved via RAG AI', `Saved "${savedItem.title}" to Favourites`);
          notify(`Saved "${savedItem.title}" to Favourites.`);
        }}
        onGenerateImageAction={(patch, imagePrompt) => {
          updateDesignWithHistory({
            ...design,
            ...patch,
            updatedAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
          });
          setPromptInput(imagePrompt);
          goSection('create');
          setChatbotOpen(false);
          void handleGenerate(imagePrompt, undefined, patch.category || design.category, patch.format || design.format);
          notify('Transferred to Post Editor and generating artwork...');
        }}
        onDownloadImageAction={async (patch) => {
          const merged: SocialDesignRecord = {
            ...design,
            ...patch,
            updatedAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
          };
          await downloadDesignPng(merged, db.settings, brandKit);
          notify('Downloaded poster PNG image.');
        }}
      />
        </div>
      </div>
    </div>
  );
};

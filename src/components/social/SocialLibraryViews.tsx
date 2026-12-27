import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Copy,
  ExternalLink,
  History,
  LayoutGrid,
  List,
  Plus,
  Search,
  Send,
  Trash2,
  Bookmark,
} from 'lucide-react';
import { FORMAT_PRESETS, SOCIAL_FOLDERS } from '../../data/socialSeedData';
import {
  SocialDesignRecord,
  SocialFormatId,
  SocialHistoryItem,
} from '../../types/school';

const formatLabel = (id: SocialFormatId) =>
  FORMAT_PRESETS.find((f) => f.id === id)?.label || id;

export const SocialHistoryView: React.FC<{
  history: SocialHistoryItem[];
  savedDesigns: SocialDesignRecord[];
  isUrdu: boolean;
  onStartNew: () => void;
  onOpenFromHistory: (item: SocialHistoryItem) => void;
  onDeleteHistoryItem: (id: string) => void;
}> = ({
  history,
  savedDesigns,
  isUrdu,
  onStartNew,
  onOpenFromHistory,
  onDeleteHistoryItem,
}) => {
  const [query, setQuery] = useState('');
  const [formatFilter, setFormatFilter] = useState<'All' | SocialFormatId>('All');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return history.filter((item) => {
      if (formatFilter !== 'All' && item.format !== formatFilter) return false;
      if (q) {
        const hay = `${item.title} ${item.prompt} ${item.format} ${item.createdAt}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [history, query, formatFilter]);

  const uniqueFormats = useMemo(
    () => new Set(history.map((h) => h.format)).size,
    [history]
  );
  const linkedCount = useMemo(
    () =>
      history.filter((h) => h.designId && savedDesigns.some((d) => d.id === h.designId)).length,
    [history, savedDesigns]
  );

  return (
    <div className="space-y-5">
      {/* Summary numbers (no charts) */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-[12px] border border-[#E3E8EE] px-5 py-4">
          <p className={`text-xs font-medium text-[#64748B] ${isUrdu ? 'font-urdu text-sm' : ''}`}>
            {isUrdu ? 'کل تیار شدہ پوسٹس' : 'Total Generated'}
          </p>
          <p className="text-2xl font-bold text-[#0F1F3D] tabular-nums mt-1">{history.length}</p>
        </div>
        <div className="bg-white rounded-[12px] border border-[#E3E8EE] px-5 py-4">
          <p className={`text-xs font-medium text-[#64748B] ${isUrdu ? 'font-urdu text-sm' : ''}`}>
            {isUrdu ? 'استعمال شدہ فارمیٹس' : 'Formats Used'}
          </p>
          <p className="text-2xl font-bold text-[#0F1F3D] tabular-nums mt-1">{uniqueFormats}</p>
        </div>
        <div className="bg-white rounded-[12px] border border-[#E3E8EE] px-5 py-4">
          <p className={`text-xs font-medium text-[#64748B] ${isUrdu ? 'font-urdu text-sm' : ''}`}>
            {isUrdu ? 'محفوظ ڈیزائنز سے منسلک' : 'Linked to Saved'}
          </p>
          <p className="text-2xl font-bold text-[#0F1F3D] tabular-nums mt-1">{linkedCount}</p>
        </div>
      </div>

      {/* Header + Search + Format Filter */}
      <div className="bg-white rounded-[14px] border border-[#E3E8EE] overflow-hidden">
        <div className="p-5 border-b border-[#E3E8EE] flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className={`text-base font-bold text-[#0F1F3D] ${isUrdu ? 'font-urdu text-lg' : ''}`}>
              {isUrdu ? 'تیار شدہ تاریخ' : 'Generated history'}
            </h2>
            <p className={`text-xs text-[#64748B] mt-0.5 ${isUrdu ? 'font-urdu text-sm' : ''}`}>
              {isUrdu
                ? 'ہر تیار کردہ پوسٹ اس کی اصل ہدایت اور فارمیٹ کے ساتھ محفوظ ہے۔'
                : 'Every generated post linked back to its original prompt and format.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative w-60 max-w-full">
              <Search className="w-3.5 h-3.5 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={isUrdu ? 'پرامپٹ تلاش کریں...' : 'Search prompts...'}
                className="w-full pl-8 pr-3 py-2 text-xs border border-[#CBD5E1] rounded-[8px] bg-[#F8FAFC] text-[#0F1F3D] focus:outline-none focus:border-[#1D4ED8]"
              />
            </div>
            <select
              value={formatFilter}
              onChange={(e) => setFormatFilter(e.target.value as 'All' | SocialFormatId)}
              className="px-3 py-2 text-xs border border-[#CBD5E1] rounded-[8px] bg-white text-[#0F1F3D]"
            >
              <option value="All">{isUrdu ? 'تمام فارمیٹس' : 'All formats'}</option>
              {FORMAT_PRESETS.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="py-16 px-6 text-center space-y-3">
            <History className="w-8 h-8 text-[#94A3B8] mx-auto" />
            <h3 className={`text-sm font-semibold text-[#0F1F3D] ${isUrdu ? 'font-urdu text-base' : ''}`}>
              {history.length === 0
                ? isUrdu
                  ? 'ابھی تک کوئی پوسٹ تیار نہیں ہوئی'
                  : 'No generated posts yet'
                : isUrdu
                ? 'کوئی نتیجہ نہیں ملا'
                : 'No matching prompts found'}
            </h3>
            <p className={`text-xs text-[#64748B] max-w-sm mx-auto ${isUrdu ? 'font-urdu text-sm' : ''}`}>
              {history.length === 0
                ? isUrdu
                  ? 'نئی پوسٹ بنائیں اور اعلان، تقریب یا مہم کی تفصیل درج کریں۔'
                  : 'Start a new post and describe the announcement, event, or campaign you need.'
                : isUrdu
                ? 'اپنی تلاش یا فارمیٹ فلٹر تبدیل کریں۔'
                : 'Try adjusting your search query or format filter.'}
            </p>
            <div className="pt-1">
              <button
                type="button"
                onClick={onStartNew}
                className="px-4 py-2 rounded-[8px] text-xs font-semibold bg-[#0F1F3D] text-white hover:opacity-95 inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                {isUrdu ? 'نئی پوسٹ شروع کریں' : 'Start a new post'}
              </button>
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F8FAFC] border-b border-[#E3E8EE] text-[#4B5875]">
                <tr>
                  <th className="py-3 px-4 font-semibold">{isUrdu ? 'عنوان' : 'Post Title'}</th>
                  <th className="py-3 px-4 font-semibold">{isUrdu ? 'پرامپٹ' : 'Original Prompt'}</th>
                  <th className="py-3 px-4 font-semibold">{isUrdu ? 'فارمیٹ' : 'Format'}</th>
                  <th className="py-3 px-4 font-semibold whitespace-nowrap">{isUrdu ? 'تاریخ' : 'Generated At'}</th>
                  <th className="py-3 px-4 font-semibold text-right">{isUrdu ? 'عمل' : 'Actions'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E3E8EE]">
                {filtered.map((item) => (
                  <tr key={item.id} className="hover:bg-[#F8FAFC] transition-colors">
                    <td className="py-3 px-4 font-semibold text-[#0F1F3D] whitespace-nowrap">
                      {item.title}
                    </td>
                    <td className="py-3 px-4 text-[#4B5875] max-w-md truncate" title={item.prompt}>
                      {item.prompt}
                    </td>
                    <td className="py-3 px-4 text-[#334155] whitespace-nowrap">
                      {formatLabel(item.format)}
                    </td>
                    <td className="py-3 px-4 text-[#64748B] tabular-nums whitespace-nowrap">
                      {item.createdAt}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onOpenFromHistory(item)}
                          className="px-2.5 py-1.5 rounded-[6px] text-xs font-semibold border border-[#CBD5E1] text-[#0F1F3D] hover:bg-[#EAF3FE] hover:border-[#1D4ED8] inline-flex items-center gap-1"
                        >
                          <ExternalLink className="w-3 h-3" />
                          {isUrdu ? 'کھولیں' : 'Open'}
                        </button>
                        <button
                          type="button"
                          title={isUrdu ? 'حذف کریں' : 'Delete entry'}
                          onClick={() => onDeleteHistoryItem(item.id)}
                          className="p-1.5 rounded-[6px] text-[#64748B] hover:text-[#DC2626] hover:bg-[#FEF2F2]"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

export const SocialSavedDesignsView: React.FC<{
  designs: SocialDesignRecord[];
  isUrdu: boolean;
  isApprover: boolean;
  initialSearch?: string;
  onStartNew: () => void;
  onOpenDesign: (d: SocialDesignRecord) => void;
  onDuplicate: (d: SocialDesignRecord) => void;
  onDelete: (id: string, title: string) => void;
  onSubmitApproval: (d: SocialDesignRecord) => void;
  onApprove: (d: SocialDesignRecord) => void;
}> = ({
  designs,
  isUrdu,
  isApprover,
  initialSearch = '',
  onStartNew,
  onOpenDesign,
  onDuplicate,
  onDelete,
  onSubmitApproval,
  onApprove,
}) => {
  const [query, setQuery] = useState(initialSearch);
  const [folder, setFolder] = useState<string>('All Designs');
  const [formatFilter, setFormatFilter] = useState<'All' | SocialFormatId>('All');
  const [statusFilter, setStatusFilter] = useState<'All' | SocialDesignRecord['status']>('All');
  const [viewMode, setViewMode] = useState<'table' | 'grid'>('table');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return designs.filter((d) => {
      if (folder !== 'All Designs' && d.folder !== folder) return false;
      if (formatFilter !== 'All' && d.format !== formatFilter) return false;
      if (statusFilter !== 'All' && d.status !== statusFilter) return false;
      if (q) {
        const hay = `${d.title} ${d.prompt} ${d.folder} ${d.category} ${d.status} ${d.tags.join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [designs, query, folder, formatFilter, statusFilter]);

  const draftCount = designs.filter((d) => d.status === 'Draft').length;
  const pendingCount = designs.filter((d) => d.status === 'Pending Approval').length;
  const approvedCount = designs.filter(
    (d) => d.status === 'Approved' || d.status === 'Posted' || d.status === 'Scheduled'
  ).length;

  const statusTextClass = (s: SocialDesignRecord['status']) => {
    if (s === 'Approved' || s === 'Posted') return 'text-[#15803D] font-semibold';
    if (s === 'Pending Approval') return 'text-[#B45309] font-semibold';
    if (s === 'Scheduled') return 'text-[#1D4ED8] font-semibold';
    return 'text-[#4B5875] font-medium';
  };

  return (
    <div className="space-y-5">
      {/* Summary numbers (no charts) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-[12px] border border-[#E3E8EE] px-5 py-4">
          <p className={`text-xs font-medium text-[#64748B] ${isUrdu ? 'font-urdu text-sm' : ''}`}>
            {isUrdu ? 'کل محفوظ ڈیزائنز' : 'Total Saved'}
          </p>
          <p className="text-2xl font-bold text-[#0F1F3D] tabular-nums mt-1">{designs.length}</p>
        </div>
        <div className="bg-white rounded-[12px] border border-[#E3E8EE] px-5 py-4">
          <p className={`text-xs font-medium text-[#64748B] ${isUrdu ? 'font-urdu text-sm' : ''}`}>
            {isUrdu ? 'مسودے' : 'Drafts'}
          </p>
          <p className="text-2xl font-bold text-[#0F1F3D] tabular-nums mt-1">{draftCount}</p>
        </div>
        <div className="bg-white rounded-[12px] border border-[#E3E8EE] px-5 py-4">
          <p className={`text-xs font-medium text-[#64748B] ${isUrdu ? 'font-urdu text-sm' : ''}`}>
            {isUrdu ? 'منظوری کے منتظر' : 'Pending Approval'}
          </p>
          <p className="text-2xl font-bold text-[#B45309] tabular-nums mt-1">{pendingCount}</p>
        </div>
        <div className="bg-white rounded-[12px] border border-[#E3E8EE] px-5 py-4">
          <p className={`text-xs font-medium text-[#64748B] ${isUrdu ? 'font-urdu text-sm' : ''}`}>
            {isUrdu ? 'منظور شدہ / شائع' : 'Approved / Posted'}
          </p>
          <p className="text-2xl font-bold text-[#15803D] tabular-nums mt-1">{approvedCount}</p>
        </div>
      </div>

      {/* Filter Header + Content */}
      <div className="bg-white rounded-[14px] border border-[#E3E8EE] overflow-hidden">
        <div className="p-5 border-b border-[#E3E8EE] flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className={`text-base font-bold text-[#0F1F3D] ${isUrdu ? 'font-urdu text-lg' : ''}`}>
              {isUrdu ? 'محفوظ ڈیزائنز' : 'Saved designs'}
            </h2>
            <p className={`text-xs text-[#64748B] mt-0.5 ${isUrdu ? 'font-urdu text-sm' : ''}`}>
              {isUrdu
                ? 'پسندیدہ سوشل میڈیا پوسٹس جو ڈاؤن لوڈ، تدوین یا دوبارہ استعمال کے لیے تیار ہیں۔'
                : 'Saved social media posts kept ready to download, edit, or reuse.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-52 max-w-full">
              <Search className="w-3.5 h-3.5 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={isUrdu ? 'ڈیزائن تلاش کریں...' : 'Search designs...'}
                className="w-full pl-8 pr-3 py-2 text-xs border border-[#CBD5E1] rounded-[8px] bg-[#F8FAFC] text-[#0F1F3D] focus:outline-none focus:border-[#1D4ED8]"
              />
            </div>
            <select
              value={folder}
              onChange={(e) => setFolder(e.target.value)}
              className="px-2.5 py-2 text-xs border border-[#CBD5E1] rounded-[8px] bg-white text-[#0F1F3D]"
            >
              {SOCIAL_FOLDERS.map((f) => (
                <option key={f} value={f}>{f}</option>
              ))}
            </select>
            <select
              value={formatFilter}
              onChange={(e) => setFormatFilter(e.target.value as 'All' | SocialFormatId)}
              className="px-2.5 py-2 text-xs border border-[#CBD5E1] rounded-[8px] bg-white text-[#0F1F3D]"
            >
              <option value="All">{isUrdu ? 'تمام فارمیٹس' : 'All formats'}</option>
              {FORMAT_PRESETS.map((f) => (
                <option key={f.id} value={f.id}>{f.label}</option>
              ))}
            </select>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'All' | SocialDesignRecord['status'])}
              className="px-2.5 py-2 text-xs border border-[#CBD5E1] rounded-[8px] bg-white text-[#0F1F3D]"
            >
              <option value="All">{isUrdu ? 'تمام اسٹیٹس' : 'All statuses'}</option>
              <option value="Draft">Draft</option>
              <option value="Pending Approval">Pending Approval</option>
              <option value="Approved">Approved</option>
              <option value="Scheduled">Scheduled</option>
              <option value="Posted">Posted</option>
            </select>
            <div className="inline-flex rounded-[8px] border border-[#CBD5E1] p-0.5 bg-[#F8FAFC]">
              <button
                type="button"
                onClick={() => setViewMode('table')}
                title="Table view"
                className={`p-1.5 rounded-[6px] ${viewMode === 'table' ? 'bg-white text-[#0F1F3D] shadow-xs' : 'text-[#64748B]'}`}
              >
                <List className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                title="Grid view"
                className={`p-1.5 rounded-[6px] ${viewMode === 'grid' ? 'bg-white text-[#0F1F3D] shadow-xs' : 'text-[#64748B]'}`}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="py-16 px-6 text-center space-y-3">
            <Bookmark className="w-8 h-8 text-[#94A3B8] mx-auto" />
            <h3 className={`text-sm font-semibold text-[#0F1F3D] ${isUrdu ? 'font-urdu text-base' : ''}`}>
              {designs.length === 0
                ? isUrdu
                  ? 'ابھی تک کوئی ڈیزائن محفوظ نہیں'
                  : 'No saved designs yet'
                : isUrdu
                ? 'کوئی ڈیزائن نہیں ملا'
                : 'No matching designs'}
            </h3>
            <p className={`text-xs text-[#64748B] max-w-sm mx-auto ${isUrdu ? 'font-urdu text-sm' : ''}`}>
              {designs.length === 0
                ? isUrdu
                  ? 'کسی بھی تیار کردہ پوسٹ کو محفوظ کریں تاکہ یہاں آسانی سے مل سکے۔'
                  : 'Bookmark or save any generated post from the studio to keep it handy here.'
                : isUrdu
                ? 'اپنی تلاش یا فلٹرز تبدیل کر کے دوبارہ کوشش کریں۔'
                : 'Try adjusting your search query, folder, format, or status filter.'}
            </p>
            <div className="pt-1">
              <button
                type="button"
                onClick={onStartNew}
                className="px-4 py-2 rounded-[8px] text-xs font-semibold bg-[#0F1F3D] text-white hover:opacity-95 inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                {isUrdu ? 'نئی پوسٹ شروع کریں' : 'Start a new post'}
              </button>
            </div>
          </div>
        ) : viewMode === 'table' ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F8FAFC] border-b border-[#E3E8EE] text-[#4B5875]">
                <tr>
                  <th className="py-3 px-4 font-semibold">{isUrdu ? 'ڈیزائن' : 'Design'}</th>
                  <th className="py-3 px-4 font-semibold">{isUrdu ? 'فولڈر اور قسم' : 'Folder / Category'}</th>
                  <th className="py-3 px-4 font-semibold">{isUrdu ? 'فارمیٹ' : 'Format'}</th>
                  <th className="py-3 px-4 font-semibold">{isUrdu ? 'اسٹیٹس' : 'Status'}</th>
                  <th className="py-3 px-4 font-semibold whitespace-nowrap">{isUrdu ? 'اپ ڈیٹ' : 'Updated'}</th>
                  <th className="py-3 px-4 font-semibold text-right">{isUrdu ? 'عمل' : 'Actions'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E3E8EE]">
                {filtered.map((d) => (
                  <tr key={d.id} className="hover:bg-[#F8FAFC] transition-colors">
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className="w-10 h-10 rounded-[6px] border border-[#E3E8EE] shrink-0"
                          style={{ background: d.bgGradient }}
                          aria-hidden="true"
                        />
                        <div className="min-w-0">
                          <p className="font-semibold text-[#0F1F3D] truncate max-w-[220px]">{d.title}</p>
                          <p className="text-[11px] text-[#64748B] truncate max-w-[220px]">
                            {d.language} · {d.headline}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-[#4B5875] whitespace-nowrap">
                      {d.folder} · {d.category}
                    </td>
                    <td className="py-3 px-4 text-[#334155] whitespace-nowrap">
                      {formatLabel(d.format)}
                    </td>
                    <td className={`py-3 px-4 whitespace-nowrap ${statusTextClass(d.status)}`}>
                      {d.status}
                    </td>
                    <td className="py-3 px-4 text-[#64748B] tabular-nums whitespace-nowrap">
                      {d.updatedAt}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onOpenDesign(d)}
                          className="px-2.5 py-1.5 rounded-[6px] text-xs font-semibold border border-[#CBD5E1] text-[#0F1F3D] hover:bg-[#EAF3FE] hover:border-[#1D4ED8]"
                        >
                          {isUrdu ? 'تدوین' : 'Edit'}
                        </button>
                        {d.status === 'Draft' && (
                          <button
                            type="button"
                            title="Submit for Approval"
                            onClick={() => onSubmitApproval(d)}
                            className="p-1.5 rounded-[6px] text-[#B45309] hover:bg-[#FEF3C7]"
                          >
                            <Send className="w-3.5 h-3.5" />
                          </button>
                        )}
                        {isApprover && d.status === 'Pending Approval' && (
                          <button
                            type="button"
                            title="Approve"
                            onClick={() => onApprove(d)}
                            className="p-1.5 rounded-[6px] text-[#15803D] hover:bg-[#DCFCE7]"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                        <button
                          type="button"
                          title="Duplicate"
                          onClick={() => onDuplicate(d)}
                          className="p-1.5 rounded-[6px] text-[#4B5875] hover:bg-[#F1F5F9]"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          title="Delete"
                          onClick={() => onDelete(d.id, d.title)}
                          className="p-1.5 rounded-[6px] text-[#64748B] hover:text-[#DC2626] hover:bg-[#FEF2F2]"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {filtered.map((d) => (
              <div
                key={d.id}
                className="rounded-[12px] border border-[#E3E8EE] overflow-hidden bg-white flex flex-col"
              >
                <div
                  className="h-28 p-4 flex flex-col justify-end text-white"
                  style={{ background: d.bgGradient }}
                >
                  <p className="text-sm font-bold leading-snug line-clamp-2 drop-shadow-xs">{d.headline}</p>
                </div>
                <div className="p-3.5 space-y-2 flex-1 flex flex-col justify-between">
                  <div>
                    <p className="text-xs font-bold text-[#0F1F3D] truncate">{d.title}</p>
                    <p className="text-[11px] text-[#64748B] mt-0.5">
                      {d.folder} · {formatLabel(d.format)} · <span className={statusTextClass(d.status)}>{d.status}</span>
                    </p>
                  </div>
                  <div className="flex items-center justify-between pt-2 border-t border-[#E3E8EE]">
                    <button
                      type="button"
                      onClick={() => onOpenDesign(d)}
                      className="text-xs font-semibold text-[#1D4ED8] hover:underline"
                    >
                      {isUrdu ? 'ایڈیٹر میں کھولیں' : 'Open in Editor'}
                    </button>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onDuplicate(d)}
                        title="Duplicate"
                        className="p-1.5 rounded-[6px] text-[#4B5875] hover:bg-[#F1F5F9]"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDelete(d.id, d.title)}
                        title="Delete"
                        className="p-1.5 rounded-[6px] text-[#64748B] hover:text-[#DC2626] hover:bg-[#FEF2F2]"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

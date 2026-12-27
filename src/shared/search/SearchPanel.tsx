import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Award,
  Bell,
  BookOpen,
  Boxes,
  Calendar,
  CalendarClock,
  CheckSquare,
  Clock,
  CornerDownLeft,
  FileCheck2,
  FileText,
  GraduationCap,
  History,
  LayoutGrid,
  Megaphone,
  RotateCcw,
  ScanLine,
  Search,
  Sparkles,
  Trash2,
  UserPlus,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { useSchool } from '../../context/SchoolContext';
import { PersonAvatar } from '../../components/Avatar';
import {
  buildSearchIndex,
  getSpellingSuggestions,
  hasUrduScript,
  parsePrefixQuery,
  searchIndexedItems,
} from './indexer';
import {
  buildRoleScopedAiSnapshot,
  containsSensitiveIdentifier,
  getSearchScope,
  isSensitivePayrollSearch,
} from './permissions';
import { getRoleQuickActions, parseNaturalLanguageShortcut } from './quickActions';
import {
  QuickActionItem,
  RecentPageEntry,
  SearchFilterCategory,
  SearchIndexItem,
  SearchNavigationTarget,
} from './types';

interface SearchPanelProps {
  open: boolean;
  onClose: () => void;
  onNavigateTarget: (target: SearchNavigationTarget, openInNewTab?: boolean) => void;
}

const RECENT_SEARCH_LIMIT = 8;
const RECENT_PAGES_LIMIT = 5;

function loadStorageList<T>(key: string): T[] {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

function saveStorageList<T>(key: string, list: T[]) {
  try {
    localStorage.setItem(key, JSON.stringify(list));
  } catch {
    // ignore quota errors
  }
}

function renderHighlightedText(text: string, tokens: string[]) {
  if (!tokens.length) return text;
  const cleanTokens = tokens
    .filter((t) => t.length >= 2)
    .map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  if (!cleanTokens.length) return text;

  const regex = new RegExp(`(${cleanTokens.join('|')})`, 'gi');
  const parts = text.split(regex);
  return parts.map((part, idx) => {
    const isHit = cleanTokens.some((tok) => new RegExp(`^${tok}$`, 'i').test(part));
    if (isHit) {
      return (
        <mark
          key={idx}
          className="bg-[#DBEAFE] text-[#0F1F3D] font-bold rounded-[3px] px-0.5"
        >
          {part}
        </mark>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

function KindIcon({ item }: { item: SearchIndexItem }) {
  if (item.kind === 'Student' || item.kind === 'Teacher') {
    return (
      <PersonAvatar
        name={item.avatarName || item.title}
        photoUrl={item.avatarUrl}
        size="xs"
      />
    );
  }
  const cls = 'w-4 h-4 shrink-0 text-[#1D4ED8]';
  switch (item.kind) {
    case 'Page':
      return <LayoutGrid className={cls} />;
    case 'Class':
      return <BookOpen className={cls} />;
    case 'Fee':
      return <Wallet className={cls} />;
    case 'Exam':
      return <FileCheck2 className={cls} />;
    case 'Notice':
      return <Bell className={cls} />;
    case 'Meeting':
      return <Calendar className={cls} />;
    case 'Certificate':
    case 'Template':
      return <Award className={cls} />;
    case 'Inventory':
      return <Boxes className={cls} />;
    case 'Payroll':
      return <Wallet className={cls} />;
    case 'Social':
      return <Megaphone className={cls} />;
    case 'Timetable':
      return <CalendarClock className={cls} />;
    default:
      return <FileText className={cls} />;
  }
}

function QuickActionIcon({ name }: { name: QuickActionItem['iconName'] }) {
  const cls = 'w-4 h-4 shrink-0 text-[#1D4ED8]';
  switch (name) {
    case 'user-plus':
      return <UserPlus className={cls} />;
    case 'graduation-cap':
      return <GraduationCap className={cls} />;
    case 'check-square':
      return <CheckSquare className={cls} />;
    case 'wallet':
      return <Wallet className={cls} />;
    case 'bell':
      return <Bell className={cls} />;
    case 'sparkles':
      return <Sparkles className={cls} />;
    case 'calendar':
      return <Calendar className={cls} />;
    case 'scan':
      return <ScanLine className={cls} />;
    case 'alert':
      return <AlertTriangle className={cls} />;
    default:
      return <FileText className={cls} />;
  }
}

export function useGlobalSearchShortcut(onOpen: () => void) {
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        onOpen();
        return;
      }
      if (e.key === '/' && !e.ctrlKey && !e.metaKey && !e.altKey) {
        const target = e.target as HTMLElement | null;
        const tag = target?.tagName?.toLowerCase();
        const editable =
          tag === 'input' ||
          tag === 'textarea' ||
          tag === 'select' ||
          Boolean(target?.isContentEditable);
        if (!editable) {
          e.preventDefault();
          onOpen();
        }
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [onOpen]);
}

export function openSearchTargetInNewTab(target: SearchNavigationTarget) {
  const url = new URL(window.location.href);
  if (target.adminRoute) url.searchParams.set('adminRoute', target.adminRoute);
  if (target.teacherTab) url.searchParams.set('teacherTab', target.teacherTab);
  if (target.studentTab) url.searchParams.set('studentTab', target.studentTab);
  const a = document.createElement('a');
  a.href = url.toString();
  a.target = '_blank';
  a.rel = 'noopener noreferrer';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

export const GlobalSearchTrigger: React.FC<{
  onOpen: () => void;
}> = ({ onOpen }) => {
  return (
    <>
      {/* Desktop / Tablet Input-style Trigger */}
      <button
        type="button"
        onClick={onOpen}
        aria-label="Open global search (Ctrl+K)"
        className="hidden md:flex items-center justify-between gap-2 w-64 lg:w-72 pl-3 pr-2.5 py-2 rounded-[12px] border text-left transition-all bg-white hover:border-[#94A3B8] hover:shadow-xs"
        style={{
          borderColor: 'var(--border-control)',
          color: 'var(--text-secondary)',
        }}
      >
        <span className="flex items-center gap-2 min-w-0">
          <Search className="w-4 h-4 shrink-0 text-[#4B5875]" />
          <span className="text-sm truncate">Search pages, students, staff...</span>
        </span>
      </button>

      {/* Mobile Icon Trigger */}
      <button
        type="button"
        onClick={onOpen}
        aria-label="Search"
        className="md:hidden p-2 rounded-[10px] border nav-item-hover transition-colors"
        style={{
          borderColor: 'var(--border-control)',
          backgroundColor: 'var(--bg-surface)',
          color: 'var(--text-main)',
        }}
      >
        <Search className="w-4 h-4" />
      </button>
    </>
  );
};

export const SearchPanel: React.FC<SearchPanelProps> = ({
  open,
  onClose,
  onNavigateTarget,
}) => {
  const { db, session, hasPermission, logActivity } = useSchool();
  const scope = useMemo(() => getSearchScope(db, session, hasPermission), [db, session, hasPermission]);

  const recentSearchKey = `campuscore_search_recent_${scope.portal}_${scope.userId}`;
  const recentPagesKey = `campuscore_search_pages_${scope.portal}_${scope.userId}`;

  const [rawInput, setRawInput] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState<SearchFilterCategory>('All');
  const [activeIndex, setActiveIndex] = useState(0);
  const [recentSearches, setRecentSearches] = useState<string[]>(() => loadStorageList(recentSearchKey));
  const [recentPages, setRecentPages] = useState<RecentPageEntry[]>(() => loadStorageList(recentPagesKey));
  const [expandedGroup, setExpandedGroup] = useState<SearchFilterCategory | null>(null);

  // Inline AI Assistant fallback state
  const [aiMode, setAiMode] = useState(false);
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiReply, setAiReply] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState('');

  const inputRef = useRef<HTMLInputElement | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);
  const lastLoggedSensitiveRef = useRef<string>('');

  // Sync user-specific recents when session changes
  useEffect(() => {
    setRecentSearches(loadStorageList(recentSearchKey));
    setRecentPages(loadStorageList(recentPagesKey));
  }, [recentSearchKey, recentPagesKey]);

  // Focus input when opened
  useEffect(() => {
    if (open) {
      setExpandedGroup(null);
      setActiveIndex(0);
      setAiMode(false);
      setAiReply('');
      setAiError('');
      window.setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  // 150ms debounce for live results
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQuery(rawInput);
    }, 150);
    return () => window.clearTimeout(timer);
  }, [rawInput]);

  // Log sensitive payroll/salary searches by Admin/Accountant
  useEffect(() => {
    const q = debouncedQuery.trim();
    if (!open || !q || q.length < 4) return;
    if (scope.canViewPayroll && isSensitivePayrollSearch(q) && lastLoggedSensitiveRef.current !== q.toLowerCase()) {
      lastLoggedSensitiveRef.current = q.toLowerCase();
      const safeDetail = containsSensitiveIdentifier(q)
        ? 'Searched sensitive payroll/salary keywords with identifier filter'
        : `Searched payroll records for "${q}"`;
      logActivity('Sensitive Search', safeDetail);
    }
  }, [debouncedQuery, open, scope.canViewPayroll, logActivity]);

  const includeArchived = activeFilter === 'Archived' && scope.canViewArchived;

  // Build search index once per db/scope/archived mode
  const searchIndex = useMemo(
    () => buildSearchIndex(db, scope, hasPermission, includeArchived),
    [db, scope, hasPermission, includeArchived]
  );

  const availableFilters = useMemo<SearchFilterCategory[]>(() => {
    const base: SearchFilterCategory[] = ['All', 'Pages'];
    if (scope.canViewStudents) base.push('Students');
    if (scope.canViewTeachers) base.push('Teachers');
    if (scope.portal !== 'student') base.push('Classes');
    if (scope.canViewFees) base.push('Fees');
    if (scope.canViewExams) base.push('Exams');
    if (scope.canViewCommunication) base.push('Notices');
    base.push('More');
    if (scope.canViewArchived) base.push('Archived');
    return base;
  }, [scope]);

  const quickActions = useMemo(() => getRoleQuickActions(scope, hasPermission), [scope, hasPermission]);

  const naturalShortcut = useMemo(
    () => parseNaturalLanguageShortcut(debouncedQuery, db, scope),
    [debouncedQuery, db, scope]
  );

  const effectiveFilter = useMemo(() => {
    if (expandedGroup) return expandedGroup;
    return parsePrefixQuery(debouncedQuery).prefixCategory || activeFilter;
  }, [expandedGroup, debouncedQuery, activeFilter]);

  const matchingQuickActions = useMemo(() => {
    const q = parsePrefixQuery(debouncedQuery).effectiveQuery.trim().toLowerCase();
    if (!q) return quickActions;
    return quickActions.filter(
      (qa) =>
        qa.label.toLowerCase().includes(q) ||
        qa.subtitle.toLowerCase().includes(q) ||
        qa.keywords.some((kw) => kw.includes(q) || q.includes(kw))
    );
  }, [debouncedQuery, quickActions]);

  const searchOut = useMemo(
    () => searchIndexedItems(searchIndex, debouncedQuery, effectiveFilter),
    [searchIndex, debouncedQuery, effectiveFilter]
  );

  // Group results with max 5 per group (or up to 40 when filter/See all active)
  const groupedResults = useMemo(() => {
    const q = parsePrefixQuery(debouncedQuery).effectiveQuery.trim();
    if (!q && effectiveFilter !== 'Archived') return [];

    const order: SearchIndexItem['category'][] = [
      'Pages',
      'Students',
      'Teachers',
      'Classes',
      'Fees',
      'Exams',
      'Notices',
      'More',
    ];
    const cap = effectiveFilter === 'All' ? 5 : 40;
    const groups: { category: SearchIndexItem['category']; items: SearchIndexItem[]; total: number }[] = [];

    order.forEach((cat) => {
      const catItems = searchOut.items.filter((i) => i.category === cat);
      if (catItems.length > 0) {
        groups.push({
          category: cat,
          items: catItems.slice(0, cap),
          total: catItems.length,
        });
      }
    });
    return groups;
  }, [searchOut.items, debouncedQuery, effectiveFilter]);

  const suggestedPages = useMemo(
    () => searchIndex.filter((i) => i.kind === 'Page').slice(0, 5),
    [searchIndex]
  );

  const spellingSuggestions = useMemo(() => {
    const q = parsePrefixQuery(debouncedQuery).effectiveQuery.trim();
    if (!q || groupedResults.length > 0) return [];
    return getSpellingSuggestions(searchIndex, q);
  }, [debouncedQuery, groupedResults.length, searchIndex]);

  // Flat navigable list for Up/Down/Enter keyboard interaction
  type NavigableEntry =
    | { kind: 'shortcut'; id: string; title: string; subtitle: string; target: SearchNavigationTarget }
    | { kind: 'action'; id: string; action: QuickActionItem }
    | { kind: 'item'; id: string; item: SearchIndexItem }
    | { kind: 'recent-page'; id: string; page: RecentPageEntry };

  const flatSelectable = useMemo<NavigableEntry[]>(() => {
    const list: NavigableEntry[] = [];
    if (naturalShortcut) {
      list.push({
        kind: 'shortcut',
        id: naturalShortcut.id,
        title: naturalShortcut.label,
        subtitle: naturalShortcut.subtitle,
        target: naturalShortcut.target,
      });
    }
    const hasQuery = Boolean(parsePrefixQuery(debouncedQuery).effectiveQuery.trim());
    if (!hasQuery && effectiveFilter !== 'Archived') {
      matchingQuickActions.slice(0, 6).forEach((action) => {
        list.push({ kind: 'action', id: action.id, action });
      });
      recentPages.forEach((page) => {
        list.push({ kind: 'recent-page', id: `rp-${page.id}`, page });
      });
      suggestedPages.forEach((item) => {
        list.push({ kind: 'item', id: `sug-${item.id}`, item });
      });
      return list;
    }

    matchingQuickActions.slice(0, 3).forEach((action) => {
      list.push({ kind: 'action', id: action.id, action });
    });
    groupedResults.forEach((grp) => {
      grp.items.forEach((item) => {
        list.push({ kind: 'item', id: item.id, item });
      });
    });
    return list;
  }, [
    naturalShortcut,
    debouncedQuery,
    effectiveFilter,
    matchingQuickActions,
    recentPages,
    suggestedPages,
    groupedResults,
  ]);

  useEffect(() => {
    if (activeIndex >= flatSelectable.length) {
      setActiveIndex(0);
    }
  }, [flatSelectable.length, activeIndex]);

  const recordRecentQuery = useCallback(
    (qText: string) => {
      const clean = qText.trim();
      if (!clean || clean.length < 2) return;
      // Privacy requirement: never store CNIC or phone numbers in recent searches
      if (containsSensitiveIdentifier(clean)) return;
      setRecentSearches((prev) => {
        const next = [clean, ...prev.filter((x) => x.toLowerCase() !== clean.toLowerCase())].slice(
          0,
          RECENT_SEARCH_LIMIT
        );
        saveStorageList(recentSearchKey, next);
        return next;
      });
    },
    [recentSearchKey]
  );

  const recordRecentPage = useCallback(
    (id: string, title: string, subtitle: string, target: SearchNavigationTarget) => {
      setRecentPages((prev) => {
        const entry: RecentPageEntry = {
          id,
          title,
          subtitle,
          target,
          visitedAt: new Date().toISOString(),
        };
        const next = [entry, ...prev.filter((p) => p.title !== title)].slice(0, RECENT_PAGES_LIMIT);
        saveStorageList(recentPagesKey, next);
        return next;
      });
    },
    [recentPagesKey]
  );

  const handleSelectEntry = useCallback(
    (entry: NavigableEntry, openInNewTab = false) => {
      if (rawInput.trim()) recordRecentQuery(rawInput);

      if (entry.kind === 'shortcut') {
        onNavigateTarget(entry.target, openInNewTab);
        onClose();
        return;
      }
      if (entry.kind === 'action') {
        recordRecentPage(entry.id, entry.action.label, entry.action.subtitle, entry.action.target);
        onNavigateTarget(entry.action.target, openInNewTab);
        onClose();
        return;
      }
      if (entry.kind === 'recent-page') {
        recordRecentPage(entry.page.id, entry.page.title, entry.page.subtitle, entry.page.target);
        onNavigateTarget(entry.page.target, openInNewTab);
        onClose();
        return;
      }
      if (entry.item.kind === 'Page') {
        recordRecentPage(entry.item.id, entry.item.title, entry.item.menuPath || entry.item.subtitle, entry.item.target);
      }
      onNavigateTarget(entry.item.target, openInNewTab);
      onClose();
    },
    [rawInput, recordRecentQuery, recordRecentPage, onNavigateTarget, onClose]
  );

  const handleOpenAiFallback = useCallback(
    async (initialText: string) => {
      const promptText = initialText.trim() || rawInput.trim();
      setAiMode(true);
      setAiPrompt(promptText);
      if (!promptText) return;
      setAiLoading(true);
      setAiError('');
      setAiReply('');
      try {
        const res = await fetch('/api/ai/assistant', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            prompt: promptText,
            role: scope.portal === 'admin' ? scope.subRoleLabel : scope.portal,
            schoolSnapshot: buildRoleScopedAiSnapshot(db, scope),
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || 'AI Assistant could not respond.');
        }
        setAiReply(data.reply || 'No response available.');
      } catch (err: unknown) {
        setAiError(
          err instanceof Error
            ? err.message
            : 'AI Assistant requires Gemini API configuration in Environment Secrets.'
        );
      } finally {
        setAiLoading(false);
      }
    },
    [rawInput, scope, db]
  );

  // Keyboard handling inside SearchPanel
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      if (aiMode) {
        setAiMode(false);
      } else {
        onClose();
      }
      return;
    }

    if (aiMode) return;

    if (e.key === 'Tab') {
      e.preventDefault();
      setExpandedGroup(null);
      const idx = availableFilters.indexOf(activeFilter);
      const next = availableFilters[(idx + (e.shiftKey ? -1 + availableFilters.length : 1)) % availableFilters.length];
      setActiveFilter(next);
      setActiveIndex(0);
      return;
    }

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (flatSelectable.length > 0) {
        setActiveIndex((prev) => (prev + 1) % flatSelectable.length);
      }
      return;
    }

    if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (flatSelectable.length > 0) {
        setActiveIndex((prev) => (prev - 1 + flatSelectable.length) % flatSelectable.length);
      }
      return;
    }

    if (e.key === 'Enter') {
      if (flatSelectable.length > 0 && flatSelectable[activeIndex]) {
        e.preventDefault();
        handleSelectEntry(flatSelectable[activeIndex], e.ctrlKey || e.metaKey);
      }
    }
  };

  // Keep active row scrolled into view
  useEffect(() => {
    if (!open || !listRef.current) return;
    const activeEl = listRef.current.querySelector('[data-active-row="true"]');
    if (activeEl instanceof HTMLElement) {
      activeEl.scrollIntoView({ block: 'nearest' });
    }
  }, [activeIndex, open]);

  const handleQuickSpotlightMove = (e: React.MouseEvent<HTMLElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty('--x', `${e.clientX - rect.left}px`);
    e.currentTarget.style.setProperty('--y', `${e.clientY - rect.top}px`);
  };

  if (!open) return null;

  const hasQuery = Boolean(parsePrefixQuery(debouncedQuery).effectiveQuery.trim()) || effectiveFilter === 'Archived';
  let selectableCursor = 0;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/45 flex items-start justify-center sm:pt-14 sm:px-4 no-print"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Global school search"
    >
      <div
        className="w-full h-full sm:h-auto sm:max-h-[82vh] sm:max-w-[640px] sm:rounded-[12px] border shadow-2xl flex flex-col overflow-hidden"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-subtle)',
          color: 'var(--text-main)',
        }}
        onClick={(e) => e.stopPropagation()}
        onKeyDown={handleKeyDown}
      >
        {/* Top 48px Input Bar (Mobile Back Button + Magnifier + Clear + Esc) */}
        <div
          className="flex items-center gap-2 px-3 sm:px-4 h-12 border-b shrink-0"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <button
            type="button"
            onClick={onClose}
            aria-label="Back"
            className="sm:hidden p-1.5 rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <Search className="w-4 h-4 shrink-0 text-[#2563EB] hidden sm:block" />
          <input
            ref={inputRef}
            type="text"
            value={rawInput}
            onChange={(e) => {
              setRawInput(e.target.value);
              setExpandedGroup(null);
              setActiveIndex(0);
              if (aiMode) setAiMode(false);
            }}
            placeholder="Search pages, students, staff... (try s: ali, f: VCH-, فیس)"
            className="flex-1 h-full bg-transparent text-sm outline-none border-none focus:ring-0 focus:shadow-none"
            style={{ color: 'var(--text-main)' }}
          />
          {rawInput && (
            <button
              type="button"
              onClick={() => {
                setRawInput('');
                setDebouncedQuery('');
                setExpandedGroup(null);
                setAiMode(false);
                inputRef.current?.focus();
              }}
              aria-label="Clear search"
              className="p-1.5 rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
            >
              <X className="w-4 h-4" />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="hidden sm:inline-flex items-center text-[11px] font-semibold px-2 py-0.5 rounded border text-[var(--text-secondary)]"
            style={{ borderColor: 'var(--border-control)' }}
          >
            Esc
          </button>
        </div>

        {/* Category Filter Pills */}
        {!aiMode && (
          <div
            className="px-3 sm:px-4 py-2 border-b flex items-center gap-1.5 overflow-x-auto shrink-0"
            style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-subtle)' }}
          >
            {availableFilters.map((cat) => {
              const isSelected = effectiveFilter === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => {
                    setExpandedGroup(null);
                    setActiveFilter(cat);
                    setActiveIndex(0);
                  }}
                  className={`px-2.5 py-1 rounded-full text-xs font-semibold whitespace-nowrap transition-colors ${
                    isSelected
                      ? 'bg-[#2563EB] text-white'
                      : 'bg-white/80 text-[#334155] border border-[#CBD5E1] hover:bg-[#EAF3FE]'
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>
        )}

        {/* Body Content */}
        <div ref={listRef} className="flex-1 overflow-y-auto p-3 sm:p-4 space-y-4">
          {aiMode ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-[#1D4ED8] flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" />
                  AI Assistant (Role-Scoped)
                </span>
                <button
                  type="button"
                  onClick={() => setAiMode(false)}
                  className="text-xs font-semibold text-[var(--text-secondary)] hover:underline"
                >
                  Back to search results
                </button>
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void handleOpenAiFallback(aiPrompt);
                }}
                className="flex gap-2"
              >
                <input
                  type="text"
                  value={aiPrompt}
                  onChange={(e) => setAiPrompt(e.target.value)}
                  placeholder="Ask in English, Urdu, or Roman Urdu..."
                  className="flex-1 px-3 py-2 text-sm themed-input"
                />
                <button
                  type="submit"
                  disabled={aiLoading}
                  className="px-4 py-2 rounded-[10px] text-xs font-semibold bg-[#2563EB] text-white hover:bg-[#1D4ED8] disabled:opacity-50"
                >
                  {aiLoading ? 'Thinking...' : 'Ask'}
                </button>
              </form>
              {aiError && (
                <div className="p-3 rounded-[10px] border border-[#FCA5A5] bg-[#FEF2F2] text-xs text-[#C0392B]">
                  {aiError}
                </div>
              )}
              {aiReply && (
                <div
                  className="p-3.5 rounded-[10px] border text-sm leading-relaxed whitespace-pre-line"
                  style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-subtle)' }}
                >
                  {aiReply}
                </div>
              )}
            </div>
          ) : (
            <>
              {/* Natural Language Shortcut Banner */}
              {naturalShortcut && (() => {
                const idx = selectableCursor++;
                const isActive = activeIndex === idx;
                return (
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B] mb-1.5 px-1">
                      Smart Shortcut
                    </p>
                    <button
                      type="button"
                      data-active-row={isActive}
                      onMouseEnter={() => setActiveIndex(idx)}
                      onClick={(e) =>
                        handleSelectEntry(
                          {
                            kind: 'shortcut',
                            id: naturalShortcut.id,
                            title: naturalShortcut.label,
                            subtitle: naturalShortcut.subtitle,
                            target: naturalShortcut.target,
                          },
                          e.ctrlKey || e.metaKey
                        )
                      }
                      className={`w-full text-left px-3 py-2.5 rounded-[10px] border flex items-center justify-between gap-3 transition-colors ${
                        isActive
                          ? 'bg-[#EAF3FE] border-[#93C5FD] border-l-[3px] border-l-[#2563EB]'
                          : 'border-[#BFDBFE] bg-[#F8FBFF] hover:bg-[#EAF3FE]'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Sparkles className="w-4 h-4 text-[#2563EB] shrink-0" />
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-[#0F1F3D] truncate">
                            {naturalShortcut.label}
                          </p>
                          <p className="text-xs text-[#4B5875] truncate">{naturalShortcut.subtitle}</p>
                        </div>
                      </div>
                      <ArrowRight className="w-4 h-4 text-[#2563EB] shrink-0" />
                    </button>
                  </div>
                );
              })()}

              {/* EMPTY QUERY VIEW */}
              {!hasQuery && (
                <>
                  {/* Recent Searches */}
                  {recentSearches.length > 0 && (
                    <div>
                      <div className="flex items-center justify-between px-1 mb-1.5">
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B] flex items-center gap-1.5">
                          <History className="w-3.5 h-3.5" /> Recent Searches
                        </p>
                        <button
                          type="button"
                          onClick={() => {
                            setRecentSearches([]);
                            saveStorageList(recentSearchKey, []);
                          }}
                          className="text-[11px] font-semibold text-[#64748B] hover:text-[#C0392B] inline-flex items-center gap-1"
                        >
                          <Trash2 className="w-3 h-3" /> Clear
                        </button>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {recentSearches.map((rs) => (
                          <button
                            key={rs}
                            type="button"
                            onClick={() => {
                              setRawInput(rs);
                              setDebouncedQuery(rs);
                            }}
                            className="px-2.5 py-1 rounded-lg border text-xs font-medium hover:bg-[#EAF3FE] hover:border-[#93C5FD] transition-colors"
                            style={{
                              borderColor: 'var(--border-subtle)',
                              backgroundColor: 'var(--bg-subtle)',
                              color: 'var(--text-main)',
                            }}
                          >
                            {rs}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Quick Actions (WITH Spotlight Hover Effect ONLY on Quick Action buttons) */}
                  {matchingQuickActions.length > 0 && (
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B] mb-2 px-1">
                        Quick Actions
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {matchingQuickActions.slice(0, 6).map((action) => {
                          const idx = selectableCursor++;
                          const isActive = activeIndex === idx;
                          return (
                            <button
                              key={action.id}
                              type="button"
                              data-active-row={isActive}
                              onMouseMove={handleQuickSpotlightMove}
                              onMouseEnter={() => setActiveIndex(idx)}
                              onClick={(e) =>
                                handleSelectEntry(
                                  { kind: 'action', id: action.id, action },
                                  e.ctrlKey || e.metaKey
                                )
                              }
                              className={`spotlight-card text-left px-3 py-2.5 rounded-[10px] border flex items-center justify-between gap-2 transition-colors ${
                                isActive
                                  ? 'bg-[#EAF3FE] border-[#93C5FD] border-l-[3px] border-l-[#2563EB]'
                                  : 'border-[var(--border-subtle)] bg-[var(--bg-subtle)] hover:border-[#93C5FD]'
                              }`}
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                <QuickActionIcon name={action.iconName} />
                                <div className="min-w-0">
                                  <p className="text-xs font-semibold text-[var(--text-main)] truncate">
                                    {action.label}
                                  </p>
                                  <p className="text-[11px] text-[var(--text-secondary)] truncate">
                                    {action.subtitle}
                                  </p>
                                </div>
                              </div>
                              <ArrowRight className="w-3.5 h-3.5 shrink-0 text-[var(--text-secondary)]" />
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Recently Opened Pages */}
                  {recentPages.length > 0 && (
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B] mb-1.5 px-1">
                        Recently Opened Pages
                      </p>
                      <div className="space-y-1">
                        {recentPages.map((page) => {
                          const idx = selectableCursor++;
                          const isActive = activeIndex === idx;
                          return (
                            <button
                              key={page.id}
                              type="button"
                              data-active-row={isActive}
                              onMouseEnter={() => setActiveIndex(idx)}
                              onClick={(e) =>
                                handleSelectEntry(
                                  { kind: 'recent-page', id: `rp-${page.id}`, page },
                                  e.ctrlKey || e.metaKey
                                )
                              }
                              className={`w-full text-left px-3 py-2 rounded-[10px] flex items-center justify-between gap-3 transition-colors ${
                                isActive
                                  ? 'bg-[#EAF3FE] border-l-[3px] border-l-[#2563EB]'
                                  : 'hover:bg-[#F8FAFC]'
                              }`}
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                <Clock className="w-4 h-4 shrink-0 text-[#64748B]" />
                                <div className="min-w-0">
                                  <p className="text-sm font-medium text-[var(--text-main)] truncate">
                                    {page.title}
                                  </p>
                                  <p className="text-[11px] text-[var(--text-secondary)] truncate">
                                    {page.subtitle}
                                  </p>
                                </div>
                              </div>
                              <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-700 shrink-0">
                                Recent
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Suggested Pages */}
                  {suggestedPages.length > 0 && (
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B] mb-1.5 px-1">
                        Suggested Pages
                      </p>
                      <div className="space-y-1">
                        {suggestedPages.map((item) => {
                          const idx = selectableCursor++;
                          const isActive = activeIndex === idx;
                          return (
                            <button
                              key={item.id}
                              type="button"
                              data-active-row={isActive}
                              onMouseEnter={() => setActiveIndex(idx)}
                              onClick={(e) =>
                                handleSelectEntry(
                                  { kind: 'item', id: `sug-${item.id}`, item },
                                  e.ctrlKey || e.metaKey
                                )
                              }
                              className={`w-full text-left px-3 py-2 rounded-[10px] flex items-center justify-between gap-3 transition-colors ${
                                isActive
                                  ? 'bg-[#EAF3FE] border-l-[3px] border-l-[#2563EB]'
                                  : 'hover:bg-[#F8FAFC]'
                              }`}
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                <KindIcon item={item} />
                                <div className="min-w-0">
                                  <p className="text-sm font-medium text-[var(--text-main)] truncate">
                                    {item.title}
                                  </p>
                                  <p className="text-[11px] text-[var(--text-secondary)] truncate">
                                    {item.menuPath || item.subtitle}
                                  </p>
                                </div>
                              </div>
                              <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-blue-50 text-blue-700 shrink-0">
                                {item.badge}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </>
              )}

              {/* QUERY RESULTS VIEW */}
              {hasQuery && (
                <>
                  {/* Matching Quick Actions (max 3) */}
                  {matchingQuickActions.length > 0 && (
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B] mb-1.5 px-1">
                        Matching Quick Actions
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        {matchingQuickActions.slice(0, 3).map((action) => {
                          const idx = selectableCursor++;
                          const isActive = activeIndex === idx;
                          return (
                            <button
                              key={action.id}
                              type="button"
                              data-active-row={isActive}
                              onMouseMove={handleQuickSpotlightMove}
                              onMouseEnter={() => setActiveIndex(idx)}
                              onClick={(e) =>
                                handleSelectEntry(
                                  { kind: 'action', id: action.id, action },
                                  e.ctrlKey || e.metaKey
                                )
                              }
                              className={`spotlight-card text-left px-3 py-2 rounded-[10px] border flex items-center gap-2 transition-colors ${
                                isActive
                                  ? 'bg-[#EAF3FE] border-[#93C5FD] border-l-[3px] border-l-[#2563EB]'
                                  : 'border-[var(--border-subtle)] bg-[var(--bg-subtle)]'
                              }`}
                            >
                              <QuickActionIcon name={action.iconName} />
                              <span className="text-xs font-semibold truncate text-[var(--text-main)]">
                                {action.label}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Grouped Index Matches */}
                  {groupedResults.map((grp) => (
                    <div key={grp.category}>
                      <div className="flex items-center justify-between px-1 mb-1">
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                          {grp.category} ({grp.total})
                        </p>
                        {grp.total > grp.items.length && (
                          <button
                            type="button"
                            onClick={() => {
                              setExpandedGroup(grp.category);
                              setActiveFilter(grp.category);
                            }}
                            className="text-[11px] font-semibold text-[#2563EB] hover:underline"
                          >
                            See all {grp.total}
                          </button>
                        )}
                      </div>
                      <div className="space-y-1">
                        {grp.items.map((item) => {
                          const idx = selectableCursor++;
                          const isActive = activeIndex === idx;
                          const rtl = item.isUrdu || hasUrduScript(item.title);
                          return (
                            <button
                              key={item.id}
                              type="button"
                              data-active-row={isActive}
                              onMouseEnter={() => setActiveIndex(idx)}
                              onClick={(e) =>
                                handleSelectEntry(
                                  { kind: 'item', id: item.id, item },
                                  e.ctrlKey || e.metaKey
                                )
                              }
                              className={`w-full text-left px-3 py-2 rounded-[10px] flex items-center justify-between gap-3 transition-colors ${
                                isActive
                                  ? 'bg-[#EAF3FE] text-[#0F1F3D] border-l-[3px] border-l-[#2563EB]'
                                  : 'hover:bg-[var(--bg-subtle)] text-[var(--text-main)]'
                              }`}
                            >
                              <div className="flex items-center gap-2.5 min-w-0 flex-1">
                                <KindIcon item={item} />
                                <div className="min-w-0 flex-1" dir={rtl ? 'rtl' : undefined}>
                                  <p
                                    className={`text-sm font-medium truncate ${
                                      isActive ? 'text-[#0F1F3D]' : 'text-[var(--text-main)]'
                                    } ${rtl ? 'font-urdu text-right' : ''}`}
                                  >
                                    {renderHighlightedText(item.title, searchOut.tokens)}
                                  </p>
                                  <p
                                    className={`text-[11px] truncate ${
                                      isActive ? 'text-[#334155]' : 'text-[var(--text-secondary)]'
                                    }`}
                                  >
                                    {item.menuPath
                                      ? `${item.menuPath} · ${item.subtitle}`
                                      : renderHighlightedText(item.subtitle, searchOut.tokens)}
                                  </p>
                                </div>
                              </div>
                              <span
                                className={`text-[10px] font-semibold px-2 py-0.5 rounded shrink-0 ${
                                  item.isArchived
                                    ? 'bg-amber-100 text-amber-800'
                                    : item.badge.includes('Low Stock')
                                    ? 'bg-orange-100 text-orange-800'
                                    : 'bg-slate-100 text-slate-700'
                                }`}
                              >
                                {item.badge}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}

                  {/* Empty / No Results State */}
                  {groupedResults.length === 0 && !naturalShortcut && matchingQuickActions.length === 0 && (
                    <div className="py-6 px-3 text-center space-y-4">
                      <div>
                        <p className="text-sm font-semibold text-[var(--text-main)]">
                          No results for &ldquo;{rawInput.trim()}&rdquo;
                        </p>
                        <p className="text-xs text-[var(--text-secondary)] mt-1">
                          Try another keyword, check spelling, or use prefixes like s: student, f: voucher, t: teacher.
                        </p>
                      </div>

                      {spellingSuggestions.length > 0 && (
                        <div className="flex flex-wrap items-center justify-center gap-1.5">
                          <span className="text-[11px] text-[var(--text-secondary)]">Did you mean:</span>
                          {spellingSuggestions.map((sug) => (
                            <button
                              key={sug}
                              type="button"
                              onClick={() => {
                                setRawInput(sug);
                                setDebouncedQuery(sug);
                              }}
                              className="px-2.5 py-1 rounded-full text-xs font-semibold bg-[#EAF3FE] text-[#1D4ED8] hover:bg-[#DBEAFE]"
                            >
                              {sug}
                            </button>
                          ))}
                        </div>
                      )}

                      <div className="flex flex-wrap items-center justify-center gap-2">
                        <button
                          type="button"
                          onClick={() => void handleOpenAiFallback(rawInput)}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[10px] text-xs font-semibold bg-[#2563EB] text-white hover:bg-[#1D4ED8]"
                        >
                          <Sparkles className="w-3.5 h-3.5" /> Ask AI Assistant
                        </button>
                        {expandedGroup && (
                          <button
                            type="button"
                            onClick={() => {
                              setExpandedGroup(null);
                              setActiveFilter('All');
                            }}
                            className="inline-flex items-center gap-1 px-3 py-2 rounded-[10px] text-xs font-semibold border border-[var(--border-control)]"
                          >
                            <RotateCcw className="w-3.5 h-3.5" /> Search All Categories
                          </button>
                        )}
                      </div>

                      {suggestedPages.length > 0 && (
                        <div className="pt-3 border-t text-left" style={{ borderColor: 'var(--border-subtle)' }}>
                          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B] mb-2">
                            Popular Pages
                          </p>
                          <div className="flex flex-wrap gap-1.5">
                            {suggestedPages.map((p) => (
                              <button
                                key={p.id}
                                type="button"
                                onClick={() => onNavigateTarget(p.target)}
                                className="px-2.5 py-1 rounded-lg border text-xs font-medium hover:bg-[#EAF3FE]"
                                style={{ borderColor: 'var(--border-subtle)' }}
                              >
                                {p.title}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Ask AI fallback bar when user has typed text even if partial matches exist */}
                  {groupedResults.length > 0 && rawInput.trim().length >= 4 && (
                    <div
                      className="pt-2 border-t flex items-center justify-between gap-2"
                      style={{ borderColor: 'var(--border-subtle)' }}
                    >
                      <span className="text-[11px] text-[var(--text-secondary)]">
                        Need an answer or report summary?
                      </span>
                      <button
                        type="button"
                        onClick={() => void handleOpenAiFallback(rawInput)}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#2563EB] hover:underline"
                      >
                        <Sparkles className="w-3.5 h-3.5" /> Ask AI Assistant
                      </button>
                    </div>
                  )}
                </>
              )}
            </>
          )}
        </div>

        {/* Footer Keyboard Hints */}
        <div
          className="hidden sm:flex items-center justify-between px-4 py-2 border-t text-[11px] text-[var(--text-secondary)] shrink-0"
          style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-subtle)' }}
        >
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1">
              <CornerDownLeft className="w-3 h-3" /> Open
            </span>
            <span>↑↓ Navigate</span>
            <span>Tab Filter</span>
            <span>Ctrl+Enter New tab</span>
          </div>
          <span>Prefixes: s: Student · t: Teacher · c: Class · f: Fee</span>
        </div>
      </div>
    </div>
  );
};

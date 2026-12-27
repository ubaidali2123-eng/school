import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bookmark,
  BookOpen,
  Check,
  CheckCircle2,
  Copy,
  Database,
  Download,
  Edit3,
  Eye,
  FileText,
  History,
  Image as ImageIcon,
  MessageSquare,
  Plus,
  RefreshCw,
  Send,
  Sparkles,
  Square,
  Trash2,
  X,
} from 'lucide-react';
import { useSchool } from '../../context/SchoolContext';
import {
  SocialBrandKit,
  SocialCategory,
  SocialDesignRecord,
  SocialFormatId,
} from '../../types/school';
import { formatPKR, todayISO } from '../../utils/formatters';
import { SocialPosterPreview } from './SocialPosterPreview';

interface CitationItem {
  docId: string;
  title: string;
  category: string;
  fileName: string;
  fileType?: string;
  chunkIndex: number;
  excerpt: string;
  score: number;
  semanticScore?: number;
  lexicalScore?: number;
}

export interface ProposedPostAction {
  type: string;
  summary?: string;
  headline?: string;
  subheadline?: string;
  bodyText?: string;
  urduHeadline?: string;
  urduBody?: string;
  caption?: string;
  hashtags?: string[];
  whatsappText?: string;
  category?: SocialCategory;
  format?: SocialFormatId;
  imagePrompt?: string;
}

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  provider?: string;
  model?: string;
  retrievalMode?: string;
  toolsUsed?: string[];
  citations?: CitationItem[];
  proposedAction?: ProposedPostAction | null;
  actionState?: 'pending' | 'applied' | 'saved' | 'cancelled';
  error?: string;
}

interface ChatConversation {
  id: string;
  title: string;
  updatedAt: string;
  messages: ChatMessage[];
}

interface SocialStudioChatbotProps {
  open: boolean;
  onClose: () => void;
  currentDesign: SocialDesignRecord;
  brandKit: SocialBrandKit;
  initialPrompt?: string;
  onConsumeInitialPrompt?: () => void;
  onOpenKnowledgeBase: () => void;
  onApplyPostAction: (patch: Partial<SocialDesignRecord>) => void;
  onSavePostAction: (patch: Partial<SocialDesignRecord>) => void;
  onGenerateImageAction: (patch: Partial<SocialDesignRecord>, imagePrompt: string) => void;
  onDownloadImageAction: (patch: Partial<SocialDesignRecord>) => Promise<void>;
}

const STORAGE_KEY = 'social_studio_rag_chats_v2';

const SUGGESTED_PROMPTS: { label: string; prompt: string; lang?: 'en' | 'ur' }[] = [
  {
    label: 'Admission announcement',
    prompt: 'Create an admission announcement using details from the School Knowledge Base.',
    lang: 'en',
  },
  {
    label: 'Examination notice',
    prompt: 'Create an examination notice using the examination schedule from the School Knowledge Base.',
    lang: 'en',
  },
  {
    label: 'Annual function invite',
    prompt: 'Create an annual function invitation using relevant school event details from the Knowledge Base.',
    lang: 'en',
  },
  {
    label: 'Fee structure post',
    prompt: 'Create a polite fee reminder / fee summary post in PKR using only verified Fee Structure document facts.',
    lang: 'en',
  },
  {
    label: 'Ask policy Q&A',
    prompt: 'What are the key admission requirements and dates in our uploaded documents?',
    lang: 'en',
  },
  {
    label: 'داخلہ اعلان (اردو)',
    prompt: 'اسکول نالج بیس کی مصدقہ معلومات کے مطابق داخلہ اعلان پوسٹ اور واٹس ایپ پیغام اردو میں تیار کریں۔',
    lang: 'ur',
  },
];

function stripActionFence(text: string): string {
  const idx = text.indexOf('```action_json');
  if (idx === -1) return text;
  return text.slice(0, idx).trim();
}

function loadConversations(): ChatConversation[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(0, 25) : [];
  } catch {
    return [];
  }
}

function makeNewConversation(): ChatConversation {
  return {
    id: `conv-${Date.now()}`,
    title: 'New RAG Chat',
    updatedAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
    messages: [],
  };
}

export const SocialStudioChatbot: React.FC<SocialStudioChatbotProps> = ({
  open,
  onClose,
  currentDesign,
  brandKit,
  initialPrompt,
  onConsumeInitialPrompt,
  onOpenKnowledgeBase,
  onApplyPostAction,
  onSavePostAction,
  onGenerateImageAction,
  onDownloadImageAction,
}) => {
  const { db, session } = useSchool();
  const portalRole = session?.portal || 'admin';
  const isAdmin = portalRole === 'admin';

  const [panelTab, setPanelTab] = useState<'chat' | 'history'>('chat');
  const [language, setLanguage] = useState<'Auto' | 'English' | 'Urdu'>('Auto');
  const [conversations, setConversations] = useState<ChatConversation[]>(() => {
    const existing = loadConversations();
    return existing.length > 0 ? existing : [makeNewConversation()];
  });
  const [activeConvId, setActiveConvId] = useState<string>(() => {
    const existing = loadConversations();
    return existing[0]?.id || '';
  });
  const [kbDocCount, setKbDocCount] = useState<number>(0);

  const activeConv = useMemo(() => {
    return conversations.find((c) => c.id === activeConvId) || conversations[0];
  }, [conversations, activeConvId]);

  const [input, setInput] = useState('');
  const [streaming, setStreaming] = useState(false);
  const [lastPrompt, setLastPrompt] = useState('');
  const abortRef = useRef<AbortController | null>(null);
  const scrollEndRef = useRef<HTMLDivElement | null>(null);

  // Per-message UI states for the 7 Post Editor Actions & Sources
  const [expandedSourcesMsgId, setExpandedSourcesMsgId] = useState<string | null>(null);
  const [editingCaptionMsgId, setEditingCaptionMsgId] = useState<string | null>(null);
  const [editedCaptions, setEditedCaptions] = useState<Record<string, string>>({});
  const [copiedMsgId, setCopiedMsgId] = useState<string | null>(null);
  const [downloadingMsgId, setDownloadingMsgId] = useState<string | null>(null);
  const [previewDesign, setPreviewDesign] = useState<SocialDesignRecord | null>(null);

  useEffect(() => {
    if (!activeConvId && conversations[0]?.id) {
      setActiveConvId(conversations[0].id);
    }
  }, [activeConvId, conversations]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(conversations.slice(0, 25)));
    } catch {
      // ignore storage quota errors
    }
  }, [conversations]);

  useEffect(() => {
    if (open && panelTab === 'chat') {
      scrollEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [open, panelTab, activeConv?.messages.length, streaming]);

  useEffect(() => {
    if (!open) return;
    void fetch('/api/social-rag/documents', {
      headers: { 'x-portal-role': portalRole },
    })
      .then((r) => r.json())
      .then((d: { documents?: unknown[] }) => {
        if (Array.isArray(d.documents)) setKbDocCount(d.documents.length);
      })
      .catch(() => {});
  }, [open, portalRole]);

  // Role-scoped live school snapshot (strictly excluding private student PII for social posts)
  const schoolContext = useMemo(() => {
    const today = todayISO();
    const isAdminFinance =
      isAdmin && ['Admin', 'Principal', 'Accountant'].includes(session?.subRoleLabel || '');

    const activeStudents = db.students.filter((s) => s.status === 'Active');
    const todayAttendance = db.studentAttendance.filter((a) => a.date === today);
    const activeFees = db.fees.filter((f) => !f.cancelled);

    return {
      school: {
        name: db.settings.schoolName,
        tagline: db.settings.tagline,
        phone: db.settings.phone,
        email: db.settings.email,
        address: db.settings.address,
        session: db.settings.academicSessionLabel,
        currency: 'PKR',
      },
      callerRole: session ? `${session.portal} (${session.subRoleLabel})` : 'Guest',
      studentsSummary: {
        totalActive: activeStudents.length,
        classCounts: db.classes
          .filter((c) => !c.archived)
          .map((c) => ({
            className: c.name,
            enrolledCount: activeStudents.filter((s) => s.classId === c.id).length,
          })),
      },
      attendanceToday: {
        date: today,
        presentCount: todayAttendance.filter((a) => a.status === 'Present').length,
        absentCount: todayAttendance.filter((a) => a.status === 'Absent').length,
        lateCount: todayAttendance.filter((a) => a.status === 'Late').length,
      },
      feesSummary: isAdminFinance
        ? {
            currency: 'PKR',
            totalBilledPKR: formatPKR(activeFees.reduce((s, f) => s + f.totalAmount, 0)),
            totalCollectedPKR: formatPKR(activeFees.reduce((s, f) => s + f.paidAmount, 0)),
            totalPendingPKR: formatPKR(
              Math.max(
                0,
                activeFees.reduce((s, f) => s + f.totalAmount, 0) -
                  activeFees.reduce((s, f) => s + f.paidAmount, 0)
              )
            ),
          }
        : undefined,
      teachersSummary: {
        totalActive: db.teachers.filter((t) => t.status === 'Active').length,
      },
      examsSummary: {
        scheduledExams: db.exams.slice(0, 6).map((e) => ({
          title: e.title,
          date: e.date,
          status: e.status,
        })),
      },
      calendarSummary: {
        publicNotices: db.notices.slice(0, 5).map((n) => ({
          title: n.title,
          date: n.scheduledFor || n.createdAt,
          audience: n.audience,
        })),
        socialEvents: (db.socialCalendar || []).slice(0, 8).map((ev) => ({
          title: ev.title,
          date: ev.date,
          category: ev.category,
        })),
      },
    };
  }, [db, isAdmin, session]);

  const updateConversation = (convId: string, updater: (c: ChatConversation) => ChatConversation) => {
    setConversations((prev) => prev.map((c) => (c.id === convId ? updater(c) : c)));
  };

  const handleNewChat = () => {
    if (streaming) abortRef.current?.abort();
    const created = makeNewConversation();
    setConversations((prev) => [created, ...prev]);
    setActiveConvId(created.id);
    setPanelTab('chat');
  };

  const handleClearChat = () => {
    if (!activeConv) return;
    if (streaming) abortRef.current?.abort();
    updateConversation(activeConv.id, (c) => ({
      ...c,
      title: 'New RAG Chat',
      updatedAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
      messages: [],
    }));
  };

  const handleDeleteConversation = (convId: string) => {
    setConversations((prev) => {
      const remaining = prev.filter((c) => c.id !== convId);
      if (remaining.length === 0) {
        const fresh = makeNewConversation();
        setActiveConvId(fresh.id);
        return [fresh];
      }
      if (activeConvId === convId) setActiveConvId(remaining[0].id);
      return remaining;
    });
  };

  const sendMessage = async (rawPrompt: string) => {
    const text = rawPrompt.trim();
    if (!text || !activeConv || streaming) return;

    setLastPrompt(text);
    setInput('');
    setPanelTab('chat');

    const nowTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const userMsg: ChatMessage = {
      id: `msg-u-${Date.now()}`,
      role: 'user',
      content: text,
      timestamp: nowTime,
    };
    const assistantMsgId = `msg-a-${Date.now() + 1}`;
    const placeholderMsg: ChatMessage = {
      id: assistantMsgId,
      role: 'assistant',
      content: '',
      timestamp: nowTime,
    };

    const convId = activeConv.id;
    const historyForApi = [
      ...activeConv.messages
        .filter((m) => !m.error && m.content.trim().length > 0)
        .slice(-20)
        .map((m) => ({ role: m.role, content: m.content })),
      { role: 'user' as const, content: text },
    ];

    updateConversation(convId, (c) => ({
      ...c,
      title: c.messages.length === 0 ? text.slice(0, 42) : c.title,
      updatedAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
      messages: [...c.messages, userMsg, placeholderMsg],
    }));

    setStreaming(true);
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const resp = await fetch('/api/social-chat/stream', {
        method: 'POST',
        signal: controller.signal,
        headers: {
          'Content-Type': 'application/json',
          'x-portal-role': portalRole,
        },
        body: JSON.stringify({
          messages: historyForApi,
          language,
          schoolContext,
          currentDesign: {
            headline: currentDesign.headline,
            subheadline: currentDesign.subheadline,
            category: currentDesign.category,
            format: currentDesign.format,
            language: currentDesign.language,
          },
        }),
      });

      if (!resp.ok || !resp.body) {
        const errData = (await resp.json().catch(() => ({}))) as { error?: string };
        throw new Error(errData.error || `AI server returned HTTP ${resp.status}.`);
      }

      const reader = resp.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let currentEvent = '';
      let accumulated = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';

        for (const rawLine of lines) {
          const line = rawLine.trimEnd();
          if (line.startsWith('event:')) {
            currentEvent = line.slice(6).trim();
          } else if (line.startsWith('data:')) {
            const payloadStr = line.slice(5).trim();
            if (!payloadStr) continue;
            try {
              const payload = JSON.parse(payloadStr) as Record<string, unknown>;
              if (currentEvent === 'meta') {
                updateConversation(convId, (c) => ({
                  ...c,
                  messages: c.messages.map((m) =>
                    m.id === assistantMsgId
                      ? {
                          ...m,
                          provider: String(payload.provider || ''),
                          model: String(payload.model || ''),
                          retrievalMode: String(payload.retrievalMode || ''),
                          toolsUsed: Array.isArray(payload.toolsUsed)
                            ? (payload.toolsUsed as string[])
                            : [],
                          citations: Array.isArray(payload.citations)
                            ? (payload.citations as CitationItem[])
                            : [],
                        }
                      : m
                  ),
                }));
              } else if (currentEvent === 'delta' && typeof payload.text === 'string') {
                accumulated += payload.text;
                const display = stripActionFence(accumulated);
                updateConversation(convId, (c) => ({
                  ...c,
                  messages: c.messages.map((m) =>
                    m.id === assistantMsgId ? { ...m, content: display } : m
                  ),
                }));
              } else if (currentEvent === 'action' && payload.action) {
                const cleaned =
                  typeof payload.cleanText === 'string'
                    ? payload.cleanText
                    : stripActionFence(accumulated);
                updateConversation(convId, (c) => ({
                  ...c,
                  messages: c.messages.map((m) =>
                    m.id === assistantMsgId
                      ? {
                          ...m,
                          content: cleaned,
                          proposedAction: payload.action as ProposedPostAction,
                          actionState: 'pending',
                        }
                      : m
                  ),
                }));
              } else if (currentEvent === 'error') {
                throw new Error(String(payload.error || 'AI streaming failed.'));
              } else if (currentEvent === 'done' && typeof payload.cleanText === 'string') {
                updateConversation(convId, (c) => ({
                  ...c,
                  messages: c.messages.map((m) =>
                    m.id === assistantMsgId ? { ...m, content: payload.cleanText as string } : m
                  ),
                }));
              }
            } catch (parseErr) {
              if (parseErr instanceof Error && currentEvent === 'error') throw parseErr;
            }
          }
        }
      }
    } catch (err) {
      if ((err as { name?: string })?.name === 'AbortError') {
        updateConversation(convId, (c) => ({
          ...c,
          messages: c.messages.map((m) =>
            m.id === assistantMsgId
              ? { ...m, content: m.content ? `${m.content} (stopped)` : 'Generation stopped.' }
              : m
          ),
        }));
      } else {
        const msg = err instanceof Error ? err.message : 'Unable to connect to AI Studio assistant.';
        updateConversation(convId, (c) => ({
          ...c,
          messages: c.messages.map((m) =>
            m.id === assistantMsgId ? { ...m, error: msg } : m
          ),
        }));
      }
    } finally {
      setStreaming(false);
      abortRef.current = null;
    }
  };

  // Auto-send initial prompt passed from Knowledge Base "Draft post from this source"
  useEffect(() => {
    if (open && initialPrompt && initialPrompt.trim() && activeConv && !streaming) {
      const promptToRun = initialPrompt;
      onConsumeInitialPrompt?.();
      void sendMessage(promptToRun);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialPrompt, activeConv?.id]);

  const buildPatch = (msgId: string, act: ProposedPostAction): Partial<SocialDesignRecord> => {
    const patch: Partial<SocialDesignRecord> = {};
    if (act.headline) patch.headline = act.headline;
    if (act.subheadline) patch.subheadline = act.subheadline;
    if (act.bodyText) patch.bodyText = act.bodyText;
    if (act.urduHeadline) patch.urduHeadline = act.urduHeadline;
    if (act.urduBody) patch.urduBody = act.urduBody;
    const customCaption = editedCaptions[msgId];
    if (customCaption !== undefined) patch.caption = customCaption;
    else if (act.caption) patch.caption = act.caption;
    if (Array.isArray(act.hashtags) && act.hashtags.length > 0) patch.hashtags = act.hashtags;
    if (act.whatsappText) patch.whatsappText = act.whatsappText;
    if (act.category) patch.category = act.category;
    if (act.format) patch.format = act.format;
    if (act.urduHeadline || act.urduBody) patch.language = 'Bilingual';
    return patch;
  };

  const handleCopyContent = (msgId: string, act: ProposedPostAction) => {
    const captionText = editedCaptions[msgId] ?? act.caption ?? '';
    const tags = Array.isArray(act.hashtags) ? act.hashtags.join(' ') : '';
    const composed = [
      act.headline,
      act.subheadline,
      act.bodyText,
      act.urduHeadline,
      act.urduBody,
      captionText ? `\n${captionText}` : '',
      tags ? `\n${tags}` : '',
      act.whatsappText ? `\n\nWhatsApp Broadcast:\n${act.whatsappText}` : '',
    ]
      .filter(Boolean)
      .join('\n');
    void navigator.clipboard?.writeText(composed);
    setCopiedMsgId(msgId);
    setTimeout(() => setCopiedMsgId(null), 2000);
  };

  const handleDownloadActionImage = async (msgId: string, act: ProposedPostAction) => {
    setDownloadingMsgId(msgId);
    try {
      await onDownloadImageAction(buildPatch(msgId, act));
    } finally {
      setDownloadingMsgId(null);
    }
  };

  const setActionState = (msgId: string, state: ChatMessage['actionState']) => {
    if (!activeConv) return;
    updateConversation(activeConv.id, (c) => ({
      ...c,
      messages: c.messages.map((m) => (m.id === msgId ? { ...m, actionState: state } : m)),
    }));
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-[#0F1F3D]/35 backdrop-blur-[1px]">
      <div
        className="w-full max-w-[490px] h-full bg-white border-l border-[#CBD5E1] shadow-2xl flex flex-col"
        role="dialog"
        aria-label="RAG AI Studio Assistant"
      >
        {/* Header */}
        <div className="px-4 py-3.5 bg-[#0F1F3D] text-white flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-[#1D4ED8] flex items-center justify-center shrink-0">
              <Sparkles className="w-4 h-4 text-white" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-bold truncate">AI Studio Assistant (RAG)</h3>
              <p className="text-[11px] text-[#CBD5E1] truncate">
                Claude + LangChain Knowledge Base ({kbDocCount} doc{kbDocCount === 1 ? '' : 's'})
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={handleNewChat}
              className="p-1.5 rounded-lg hover:bg-white/10 text-white"
              title="New conversation"
            >
              <Plus className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg hover:bg-white/10 text-white"
              aria-label="Close AI Studio Assistant"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Sub-Nav Bar */}
        <div className="px-3 py-2 border-b border-[#E3E8EE] bg-[#F8FAFC] flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setPanelTab('chat')}
              className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 ${
                panelTab === 'chat' ? 'bg-[#0F1F3D] text-white' : 'text-[#4B5875] hover:bg-[#E3E8EE]/70'
              }`}
            >
              <MessageSquare className="w-3.5 h-3.5" /> Chat
            </button>
            <button
              type="button"
              onClick={() => setPanelTab('history')}
              className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 ${
                panelTab === 'history' ? 'bg-[#0F1F3D] text-white' : 'text-[#4B5875] hover:bg-[#E3E8EE]/70'
              }`}
            >
              <History className="w-3.5 h-3.5" /> History ({conversations.length})
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenKnowledgeBase();
              }}
              className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold text-[#1D4ED8] hover:bg-[#EAF3FE] inline-flex items-center gap-1"
            >
              <BookOpen className="w-3.5 h-3.5" /> Knowledge Base
            </button>
          </div>
          <select
            value={language}
            onChange={(e) => setLanguage(e.target.value as typeof language)}
            className="px-2 py-1 rounded-lg border border-[#CBD5E1] bg-white text-[11px] font-semibold text-[#0F1F3D]"
            aria-label="Assistant language"
          >
            <option value="Auto">Auto</option>
            <option value="English">English</option>
            <option value="Urdu">اردو</option>
          </select>
        </div>

        {/* CHAT VIEW */}
        {panelTab === 'chat' && (
          <>
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {activeConv && activeConv.messages.length === 0 && (
                <div className="space-y-4 pt-2">
                  <div className="rounded-xl border border-[#BFDBFE] bg-[#EFF6FF] p-3.5 text-xs text-[#1E3A5F] space-y-1.5">
                    <p className="font-bold flex items-center gap-1.5 text-[#0F1F3D]">
                      <Database className="w-3.5 h-3.5 text-[#1D4ED8]" />
                      Grounded in {kbDocCount} School Knowledge Base document(s)
                    </p>
                    <p className="leading-relaxed">
                      Every school-specific answer searches your uploaded PDF, DOCX, and TXT documents first, cites exact sources, protects student privacy, and lets you transfer generated posts straight to the Post Editor.
                    </p>
                  </div>
                  <div className="space-y-2">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                      Quick RAG Prompts
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {SUGGESTED_PROMPTS.map((chip) => (
                        <button
                          key={chip.label}
                          type="button"
                          onClick={() => void sendMessage(chip.prompt)}
                          className={`px-2.5 py-1.5 rounded-lg border border-[#CBD5E1] bg-white hover:bg-[#EAF3FE] hover:border-[#2563EB] text-[11px] font-semibold text-[#0F1F3D] transition-colors ${
                            chip.lang === 'ur' ? 'font-urdu text-[13px]' : ''
                          }`}
                        >
                          {chip.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {activeConv?.messages.map((msg) => {
                const isUser = msg.role === 'user';
                const isUrduContent = /[\u0600-\u06FF]/.test(msg.content) || language === 'Urdu';
                const showSources = expandedSourcesMsgId === msg.id;
                const isEditingCaption = editingCaptionMsgId === msg.id;

                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${isUser ? 'items-end' : 'items-start'} gap-1.5`}
                  >
                    <div
                      className={`max-w-[94%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-wrap ${
                        isUser
                          ? 'bg-[#0F1F3D] text-white rounded-br-sm'
                          : 'bg-[#F8FAFC] border border-[#E3E8EE] text-[#0F1F3D] rounded-bl-sm'
                      } ${isUrduContent ? 'font-urdu text-[14px] leading-[1.9]' : ''}`}
                      dir={isUrduContent ? 'rtl' : 'ltr'}
                    >
                      {msg.error ? (
                        <div className="space-y-2 text-[#991B1B]" dir="ltr">
                          <div className="flex items-start gap-2 font-semibold">
                            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-[#D4574B]" />
                            <span>{msg.error}</span>
                          </div>
                          {lastPrompt && (
                            <button
                              type="button"
                              onClick={() => void sendMessage(lastPrompt)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-white border border-[#FECACA] text-[#D4574B] text-[11px] font-semibold hover:bg-[#FEF2F2]"
                            >
                              <RefreshCw className="w-3 h-3" /> Retry
                            </button>
                          )}
                        </div>
                      ) : msg.content ? (
                        msg.content
                      ) : (
                        <span className="inline-flex items-center gap-2 text-[#64748B]" dir="ltr">
                          <span className="w-2 h-2 rounded-full bg-[#1D4ED8] animate-pulse" />
                          Searching Knowledge Base &amp; streaming...
                        </span>
                      )}
                    </div>

                    {/* Tool badges + Source Document Toggle */}
                    {!isUser && !msg.error && (msg.toolsUsed?.length || msg.citations?.length || msg.model) && (
                      <div className="w-full max-w-[94%] space-y-1.5">
                        <div className="flex flex-wrap items-center gap-1">
                          {msg.toolsUsed?.map((tool) => (
                            <span
                              key={tool}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#EAF3FE] border border-[#BFDBFE] text-[10px] font-semibold text-[#1D4ED8]"
                            >
                              <Database className="w-2.5 h-2.5" /> {tool}
                            </span>
                          ))}
                          {msg.citations && msg.citations.length > 0 && (
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedSourcesMsgId(showSources ? null : msg.id)
                              }
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#ECFDF5] border border-[#A7F3D0] text-[10px] font-semibold text-[#065F46] hover:bg-[#D1FAE5]"
                            >
                              <FileText className="w-2.5 h-2.5" />
                              {msg.citations.length} Source{msg.citations.length > 1 ? 's' : ''} {showSources ? '▴' : '▾'}
                            </button>
                          )}
                          {msg.model && (
                            <span className="text-[10px] text-[#64748B] ml-1">
                              {msg.model} · {msg.timestamp}
                            </span>
                          )}
                        </div>

                        {showSources && msg.citations && (
                          <div className="rounded-xl border border-[#A7F3D0] bg-[#ECFDF5]/60 p-2.5 space-y-2">
                            {msg.citations.map((cit, i) => (
                              <div key={`${cit.docId}-${cit.chunkIndex}-${i}`} className="text-[11px] bg-white rounded-lg border border-[#A7F3D0] p-2 space-y-0.5">
                                <div className="flex items-center justify-between gap-2">
                                  <span className="font-bold text-[#065F46] truncate">
                                    {cit.title}
                                  </span>
                                  <span className="font-mono-num text-[10px] text-[#047857] shrink-0">
                                    {cit.score}% match
                                  </span>
                                </div>
                                <p className="text-[10px] text-[#64748B]">
                                  {cit.category} · {cit.fileName} · Chunk #{cit.chunkIndex + 1}
                                </p>
                                <p className="text-[11px] text-[#334155] leading-snug line-clamp-3">
                                  {cit.excerpt}
                                </p>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}

                    {/* FULL 7-ACTION SOCIAL MEDIA POST CREATOR CARD */}
                    {!isUser && msg.proposedAction && (
                      <div className="w-full max-w-[98%] rounded-xl border border-[#2563EB] bg-white p-3.5 shadow-sm space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-bold uppercase tracking-wide text-[#1D4ED8]">
                            Generated Social Post Ready
                          </span>
                          {msg.actionState === 'applied' && (
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#2E9E6B]">
                              <CheckCircle2 className="w-3.5 h-3.5" /> Applied to Editor
                            </span>
                          )}
                          {msg.actionState === 'saved' && (
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#2E9E6B]">
                              <CheckCircle2 className="w-3.5 h-3.5" /> Saved
                            </span>
                          )}
                        </div>

                        {msg.proposedAction.summary && (
                          <p className="text-[11px] text-[#4B5875]">{msg.proposedAction.summary}</p>
                        )}

                        <div className="rounded-lg bg-[#F8FAFC] border border-[#E3E8EE] p-2.5 text-[11px] space-y-1 text-[#0F1F3D]">
                          {msg.proposedAction.headline && (
                            <p><strong>Headline:</strong> {msg.proposedAction.headline}</p>
                          )}
                          {msg.proposedAction.subheadline && (
                            <p><strong>Subheadline:</strong> {msg.proposedAction.subheadline}</p>
                          )}
                          {msg.proposedAction.bodyText && (
                            <p><strong>Body:</strong> {msg.proposedAction.bodyText}</p>
                          )}
                          {msg.proposedAction.urduHeadline && (
                            <p className="font-urdu text-[13px] text-right" dir="rtl">
                              {msg.proposedAction.urduHeadline}
                            </p>
                          )}
                        </div>

                        {/* Inline Caption Editor */}
                        {isEditingCaption ? (
                          <div className="space-y-1.5">
                            <label className="block text-[10px] font-bold uppercase text-[#4B5875]">
                              Edit Caption
                            </label>
                            <textarea
                              rows={3}
                              value={editedCaptions[msg.id] ?? msg.proposedAction.caption ?? ''}
                              onChange={(e) =>
                                setEditedCaptions((prev) => ({
                                  ...prev,
                                  [msg.id]: e.target.value,
                                }))
                              }
                              className="w-full px-2.5 py-1.5 rounded-lg border border-[#1D4ED8] text-xs focus:outline-none"
                            />
                            <button
                              type="button"
                              onClick={() => setEditingCaptionMsgId(null)}
                              className="text-[11px] font-semibold text-[#1D4ED8]"
                            >
                              Done editing caption
                            </button>
                          </div>
                        ) : (
                          (editedCaptions[msg.id] || msg.proposedAction.caption) && (
                            <p className="text-[11px] text-[#334155] leading-relaxed">
                              <strong className="text-[#0F1F3D]">Caption: </strong>
                              {editedCaptions[msg.id] ?? msg.proposedAction.caption}
                            </p>
                          )
                        )}

                        {/* All 7 Requested Buttons */}
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          <button
                            type="button"
                            onClick={() => {
                              onApplyPostAction(buildPatch(msg.id, msg.proposedAction!));
                              setActionState(msg.id, 'applied');
                            }}
                            className="px-2.5 py-1.5 rounded-lg bg-[#0F1F3D] text-white text-[11px] font-semibold hover:bg-[#1E3A5F] inline-flex items-center gap-1"
                          >
                            <Check className="w-3 h-3" /> Apply to Post Editor
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              const patch = buildPatch(msg.id, msg.proposedAction!);
                              const prompt =
                                msg.proposedAction?.imagePrompt ||
                                `Clean modern school campus photography for "${msg.proposedAction?.headline || 'school announcement'}", no text overlays`;
                              onGenerateImageAction(patch, prompt);
                              setActionState(msg.id, 'applied');
                            }}
                            className="px-2.5 py-1.5 rounded-lg bg-[#1D4ED8] text-white text-[11px] font-semibold hover:bg-[#1E40AF] inline-flex items-center gap-1"
                          >
                            <ImageIcon className="w-3 h-3" /> Generate Image
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              setEditingCaptionMsgId(isEditingCaption ? null : msg.id)
                            }
                            className="px-2.5 py-1.5 rounded-lg border border-[#CBD5E1] bg-white text-[#0F1F3D] text-[11px] font-semibold hover:bg-[#F8FAFC] inline-flex items-center gap-1"
                          >
                            <Edit3 className="w-3 h-3" /> Edit Caption
                          </button>

                          <button
                            type="button"
                            onClick={() => handleCopyContent(msg.id, msg.proposedAction!)}
                            className="px-2.5 py-1.5 rounded-lg border border-[#CBD5E1] bg-white text-[#0F1F3D] text-[11px] font-semibold hover:bg-[#F8FAFC] inline-flex items-center gap-1"
                          >
                            <Copy className="w-3 h-3" />
                            {copiedMsgId === msg.id ? 'Copied!' : 'Copy Content'}
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              onSavePostAction(buildPatch(msg.id, msg.proposedAction!));
                              setActionState(msg.id, 'saved');
                            }}
                            className="px-2.5 py-1.5 rounded-lg border border-[#CBD5E1] bg-white text-[#0F1F3D] text-[11px] font-semibold hover:bg-[#F8FAFC] inline-flex items-center gap-1"
                          >
                            <Bookmark className="w-3 h-3" /> Save Post
                          </button>

                          <button
                            type="button"
                            disabled={downloadingMsgId === msg.id}
                            onClick={() => void handleDownloadActionImage(msg.id, msg.proposedAction!)}
                            className="px-2.5 py-1.5 rounded-lg border border-[#CBD5E1] bg-white text-[#0F1F3D] text-[11px] font-semibold hover:bg-[#F8FAFC] inline-flex items-center gap-1 disabled:opacity-45"
                          >
                            <Download className="w-3 h-3" />
                            {downloadingMsgId === msg.id ? 'Rendering...' : 'Download Image'}
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              const patch = buildPatch(msg.id, msg.proposedAction!);
                              setPreviewDesign({ ...currentDesign, ...patch });
                            }}
                            className="px-2.5 py-1.5 rounded-lg border border-[#CBD5E1] bg-white text-[#0F1F3D] text-[11px] font-semibold hover:bg-[#F8FAFC] inline-flex items-center gap-1"
                          >
                            <Eye className="w-3 h-3" /> Preview Post
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
              <div ref={scrollEndRef} />
            </div>

            {/* Composer */}
            <div className="p-3 border-t border-[#E3E8EE] bg-white space-y-2 shrink-0">
              <div className="flex items-center justify-between text-[10px] text-[#64748B] px-0.5">
                <span>Answers verified from {kbDocCount} Knowledge Base doc(s)</span>
                {activeConv && activeConv.messages.length > 0 && (
                  <button
                    type="button"
                    onClick={handleClearChat}
                    className="font-semibold text-[#64748B] hover:text-[#D4574B] inline-flex items-center gap-1"
                  >
                    <Trash2 className="w-3 h-3" /> Clear chat
                  </button>
                )}
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void sendMessage(input);
                }}
                className="flex items-end gap-2"
              >
                <textarea
                  rows={2}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      void sendMessage(input);
                    }
                  }}
                  dir={language === 'Urdu' ? 'rtl' : 'auto'}
                  placeholder={
                    language === 'Urdu'
                      ? 'داخلہ اعلان، امتحانی نوٹس، یا اسکول پالیسی کے بارے میں پوچھیں...'
                      : 'Ask to create an admission post, exam notice, or query school docs...'
                  }
                  className="flex-1 px-3 py-2 rounded-xl border border-[#CBD5E1] text-xs text-[#0F1F3D] focus:outline-none focus:border-[#1D4ED8] resize-none"
                />
                {streaming ? (
                  <button
                    type="button"
                    onClick={() => abortRef.current?.abort()}
                    className="px-3 py-2.5 rounded-xl bg-[#D4574B] text-white text-xs font-semibold hover:bg-[#B91C1C] inline-flex items-center gap-1 shrink-0"
                  >
                    <Square className="w-3.5 h-3.5 fill-current" /> Stop
                  </button>
                ) : (
                  <button
                    type="submit"
                    disabled={!input.trim()}
                    className="px-3.5 py-2.5 rounded-xl bg-[#0F1F3D] text-white text-xs font-semibold hover:bg-[#1E3A5F] disabled:opacity-40 inline-flex items-center gap-1 shrink-0"
                  >
                    <Send className="w-3.5 h-3.5" /> Send
                  </button>
                )}
              </form>
            </div>
          </>
        )}

        {/* HISTORY VIEW */}
        {panelTab === 'history' && (
          <div className="flex-1 overflow-y-auto p-4 space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold text-[#0F1F3D]">Saved RAG Conversations</p>
              <button
                type="button"
                onClick={handleNewChat}
                className="px-2.5 py-1 rounded-lg bg-[#0F1F3D] text-white text-[11px] font-semibold inline-flex items-center gap-1"
              >
                <Plus className="w-3 h-3" /> New Chat
              </button>
            </div>
            <div className="space-y-2">
              {conversations.map((conv) => (
                <div
                  key={conv.id}
                  className={`rounded-xl border p-3 flex items-center justify-between gap-2 ${
                    conv.id === activeConv?.id
                      ? 'border-[#1D4ED8] bg-[#EFF6FF]'
                      : 'border-[#E3E8EE] bg-white hover:bg-[#F8FAFC]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      setActiveConvId(conv.id);
                      setPanelTab('chat');
                    }}
                    className="min-w-0 flex-1 text-left"
                  >
                    <p className="text-xs font-semibold text-[#0F1F3D] truncate">{conv.title}</p>
                    <p className="text-[10px] text-[#64748B] mt-0.5">
                      {conv.messages.length} messages · {conv.updatedAt}
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteConversation(conv.id)}
                    className="p-1.5 rounded-lg text-[#64748B] hover:text-[#D4574B] hover:bg-[#FEF2F2]"
                    title="Delete conversation"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Live Preview Post Modal */}
      {previewDesign && (
        <div
          className="fixed inset-0 z-[60] bg-[#0F1F3D]/70 flex items-center justify-center p-4"
          onClick={() => setPreviewDesign(null)}
        >
          <div
            className="bg-white rounded-2xl border border-[#CBD5E1] shadow-2xl max-w-md w-full p-4 space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-bold text-[#0F1F3D]">Post Preview</h4>
              <button
                type="button"
                onClick={() => setPreviewDesign(null)}
                className="p-1 rounded-lg hover:bg-[#F1F5F9]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="rounded-xl overflow-hidden border border-[#E3E8EE]">
              <SocialPosterPreview
                design={previewDesign}
                settings={db.settings}
                brandKit={brandKit}
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  onApplyPostAction(previewDesign);
                  setPreviewDesign(null);
                  onClose();
                }}
                className="px-3.5 py-1.5 rounded-lg bg-[#0F1F3D] text-white text-xs font-semibold"
              >
                Apply to Post Editor
              </button>
              <button
                type="button"
                onClick={() => setPreviewDesign(null)}
                className="px-3.5 py-1.5 rounded-lg border border-[#CBD5E1] text-xs font-semibold"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

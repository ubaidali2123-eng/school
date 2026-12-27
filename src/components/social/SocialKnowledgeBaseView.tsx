import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Database,
  FileText,
  Lock,
  RefreshCw,
  Replace,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';

export interface RagDocumentMeta {
  id: string;
  title: string;
  category: string;
  fileName: string;
  fileType: string;
  fileSizeBytes: number;
  charCount: number;
  contentHashPrefix: string;
  visibility: 'public' | 'internal';
  status: 'Processed' | 'Failed' | 'Pending';
  errorMessage?: string;
  embeddingModel: string;
  chunkCount: number;
  embeddedChunkCount: number;
  containsSensitivePii: boolean;
  uploadedAt: string;
  updatedAt: string;
  uploadedBy: string;
}

export interface RagStatsSummary {
  totalDocuments: number;
  processedDocuments: number;
  failedDocuments: number;
  pendingDocuments: number;
  totalChunks: number;
  embeddedChunks: number;
  vectorDbStatus: 'Online' | 'Lexical Mode';
  vectorStoreEngine: string;
  embeddingModel: string;
  embeddingConfigured: boolean;
  chunkSplitter: string;
  lastUpdatedAt: string;
}

interface RagSearchHit {
  docId: string;
  title: string;
  category: string;
  fileName: string;
  fileType: string;
  chunkIndex: number;
  excerpt: string;
  score: number;
  semanticScore: number;
  lexicalScore: number;
  retrievalMode: 'semantic-hybrid' | 'lexical';
  visibility: 'public' | 'internal';
  updatedAt: string;
}

interface SocialKnowledgeBaseViewProps {
  isAdmin: boolean;
  portalRole: string;
  uploaderName: string;
  schoolName: string;
  isUrdu: boolean;
  onNotify: (msg: string) => void;
  onOpenChatbotWithPrompt?: (prompt: string) => void;
  onDocsCountChange?: (count: number) => void;
}

const KB_CATEGORIES = [
  'School Notice',
  'Admission Policy',
  'Fee Structure',
  'Academic Calendar',
  'Examination Schedule',
  'School Event',
  'School Policy',
  'Brand Voice',
  'General',
] as const;

const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function readFileAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read selected file.'));
    reader.readAsDataURL(file);
  });
}

export const SocialKnowledgeBaseView: React.FC<SocialKnowledgeBaseViewProps> = ({
  isAdmin,
  portalRole,
  uploaderName,
  schoolName,
  isUrdu,
  onNotify,
  onOpenChatbotWithPrompt,
  onDocsCountChange,
}) => {
  const [docs, setDocs] = useState<RagDocumentMeta[]>([]);
  const [stats, setStats] = useState<RagStatsSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');

  // Upload form
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<string>('Admission Policy');
  const [visibility, setVisibility] = useState<'public' | 'internal'>('public');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [pastedText, setPastedText] = useState('');
  const [uploading, setUploading] = useState(false);

  // Replace modal
  const [replacingDoc, setReplacingDoc] = useState<RagDocumentMeta | null>(null);
  const [replaceTitle, setReplaceTitle] = useState('');
  const [replaceCategory, setReplaceCategory] = useState('School Policy');
  const [replaceVisibility, setReplaceVisibility] = useState<'public' | 'internal'>('public');
  const [replaceFile, setReplaceFile] = useState<File | null>(null);
  const [replaceText, setReplaceText] = useState('');
  const [replacing, setReplacing] = useState(false);

  // Re-index state
  const [reindexingAll, setReindexingAll] = useState(false);
  const [reindexingId, setReindexingId] = useState<string | null>(null);

  // Test RAG Retrieval
  const [testQuery, setTestQuery] = useState('');
  const [testCategory, setTestCategory] = useState('All');
  const [testPublicOnly, setTestPublicOnly] = useState(true);
  const [testHits, setTestHits] = useState<RagSearchHit[]>([]);
  const [testMode, setTestMode] = useState<'semantic-hybrid' | 'lexical' | null>(null);
  const [testing, setTesting] = useState(false);
  const [testRan, setTestRan] = useState(false);

  const authHeaders = useCallback(
    () => ({
      'Content-Type': 'application/json',
      'x-portal-role': portalRole,
    }),
    [portalRole]
  );

  const loadKnowledgeBase = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const qs = new URLSearchParams();
      if (searchQuery.trim()) qs.set('q', searchQuery.trim());
      if (categoryFilter !== 'All') qs.set('category', categoryFilter);

      const docsResp = await fetch(`/api/social-rag/documents?${qs.toString()}`, {
        headers: { 'x-portal-role': portalRole },
      });
      const docsData = (await docsResp.json().catch(() => ({}))) as {
        documents?: RagDocumentMeta[];
        error?: string;
      };
      if (!docsResp.ok) throw new Error(docsData.error || 'Could not load documents.');
      const nextDocs = Array.isArray(docsData.documents) ? docsData.documents : [];
      setDocs(nextDocs);
      if (!searchQuery.trim() && categoryFilter === 'All') {
        onDocsCountChange?.(nextDocs.length);
      }

      if (isAdmin) {
        const statsResp = await fetch('/api/social-rag/stats', {
          headers: { 'x-portal-role': portalRole },
        });
        const statsData = (await statsResp.json().catch(() => ({}))) as {
          stats?: RagStatsSummary;
        };
        if (statsResp.ok && statsData.stats) {
          setStats(statsData.stats);
        }
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to reach Knowledge Base API.');
    } finally {
      setLoading(false);
    }
  }, [categoryFilter, isAdmin, onDocsCountChange, portalRole, searchQuery]);

  useEffect(() => {
    void loadKnowledgeBase();
  }, [loadKnowledgeBase]);

  const handleFilePick = (file: File | undefined, isReplace = false) => {
    if (!file) return;
    const ext = file.name.split('.').pop()?.toLowerCase() || '';
    if (!['pdf', 'docx', 'txt', 'md', 'csv', 'json'].includes(ext)) {
      setErrorMsg('Unsupported file type. Upload PDF, DOCX, TXT, MD, CSV, or JSON files only.');
      return;
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      setErrorMsg('File exceeds the 5 MB security limit.');
      return;
    }
    setErrorMsg('');
    if (isReplace) {
      setReplaceFile(file);
    } else {
      setSelectedFile(file);
      if (!title.trim()) {
        setTitle(file.name.replace(/\.[^.]+$/, ''));
      }
    }
  };

  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;
    if (!selectedFile && !pastedText.trim()) {
      setErrorMsg('Select a PDF/DOCX/TXT file or paste document text to ingest.');
      return;
    }
    setUploading(true);
    setErrorMsg('');
    try {
      const payload: Record<string, unknown> = {
        title: title.trim() || selectedFile?.name.replace(/\.[^.]+$/, '') || 'School Document',
        category,
        visibility,
        uploadedBy: uploaderName,
      };
      if (selectedFile) {
        payload.fileName = selectedFile.name;
        payload.base64Data = await readFileAsBase64(selectedFile);
      } else {
        payload.fileName = `${(title.trim() || 'notice').toLowerCase().replace(/[^a-z0-9]+/g, '-')}.txt`;
        payload.text = pastedText.trim();
      }

      const resp = await fetch('/api/social-rag/upload', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify(payload),
      });
      const data = (await resp.json().catch(() => ({}))) as {
        document?: RagDocumentMeta;
        stats?: RagStatsSummary;
        error?: string;
      };
      if (!resp.ok) throw new Error(data.error || 'Document ingestion failed.');

      if (data.stats) setStats(data.stats);
      setTitle('');
      setSelectedFile(null);
      setPastedText('');
      onNotify(
        `Indexed "${data.document?.title}" (${data.document?.chunkCount || 0} chunks · ${data.document?.status}).`
      );
      await loadKnowledgeBase();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setUploading(false);
    }
  };

  const openReplaceModal = (doc: RagDocumentMeta) => {
    setReplacingDoc(doc);
    setReplaceTitle(doc.title);
    setReplaceCategory(doc.category);
    setReplaceVisibility(doc.visibility);
    setReplaceFile(null);
    setReplaceText('');
    setErrorMsg('');
  };

  const handleConfirmReplace = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!replacingDoc || !isAdmin) return;
    setReplacing(true);
    setErrorMsg('');
    try {
      const payload: Record<string, unknown> = {
        title: replaceTitle.trim() || replacingDoc.title,
        category: replaceCategory,
        visibility: replaceVisibility,
        uploadedBy: uploaderName,
      };
      if (replaceFile) {
        payload.fileName = replaceFile.name;
        payload.base64Data = await readFileAsBase64(replaceFile);
      } else if (replaceText.trim()) {
        payload.text = replaceText.trim();
      }

      const resp = await fetch(`/api/social-rag/documents/${encodeURIComponent(replacingDoc.id)}`, {
        method: 'PUT',
        headers: authHeaders(),
        body: JSON.stringify(payload),
      });
      const data = (await resp.json().catch(() => ({}))) as {
        document?: RagDocumentMeta;
        stats?: RagStatsSummary;
        error?: string;
      };
      if (!resp.ok) throw new Error(data.error || 'Replace failed.');
      if (data.stats) setStats(data.stats);
      setReplacingDoc(null);
      onNotify(`Updated "${data.document?.title}" and rebuilt vector index.`);
      await loadKnowledgeBase();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Replace failed.');
    } finally {
      setReplacing(false);
    }
  };

  const handleReindexDoc = async (doc: RagDocumentMeta) => {
    if (!isAdmin) return;
    setReindexingId(doc.id);
    setErrorMsg('');
    try {
      const resp = await fetch(`/api/social-rag/documents/${encodeURIComponent(doc.id)}/reindex`, {
        method: 'POST',
        headers: authHeaders(),
      });
      const data = (await resp.json().catch(() => ({}))) as { stats?: RagStatsSummary; error?: string };
      if (!resp.ok) throw new Error(data.error || 'Re-index failed.');
      if (data.stats) setStats(data.stats);
      onNotify(`Re-indexed "${doc.title}".`);
      await loadKnowledgeBase();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Re-index failed.');
    } finally {
      setReindexingId(null);
    }
  };

  const handleReindexAll = async () => {
    if (!isAdmin) return;
    setReindexingAll(true);
    setErrorMsg('');
    try {
      const resp = await fetch('/api/social-rag/reindex-all', {
        method: 'POST',
        headers: authHeaders(),
      });
      const data = (await resp.json().catch(() => ({}))) as { stats?: RagStatsSummary; error?: string };
      if (!resp.ok) throw new Error(data.error || 'Full re-index failed.');
      if (data.stats) setStats(data.stats);
      onNotify('All Knowledge Base documents re-chunked and re-indexed.');
      await loadKnowledgeBase();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Full re-index failed.');
    } finally {
      setReindexingAll(false);
    }
  };

  const handleDeleteDoc = async (doc: RagDocumentMeta) => {
    if (!isAdmin) return;
    setErrorMsg('');
    try {
      const resp = await fetch(`/api/social-rag/documents/${encodeURIComponent(doc.id)}`, {
        method: 'DELETE',
        headers: { 'x-portal-role': portalRole },
      });
      const data = (await resp.json().catch(() => ({}))) as { stats?: RagStatsSummary; error?: string };
      if (!resp.ok) throw new Error(data.error || 'Delete failed.');
      if (data.stats) setStats(data.stats);
      onNotify(`Removed "${doc.title}" and its vector chunks.`);
      await loadKnowledgeBase();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Delete failed.');
    }
  };

  const handleTestSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!testQuery.trim()) return;
    setTesting(true);
    setTestRan(true);
    setErrorMsg('');
    try {
      const resp = await fetch('/api/social-rag/search', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({
          query: testQuery.trim(),
          category: testCategory,
          topK: 5,
          publicMode: testPublicOnly,
        }),
      });
      const data = (await resp.json().catch(() => ({}))) as {
        results?: RagSearchHit[];
        retrievalMode?: 'semantic-hybrid' | 'lexical';
        error?: string;
      };
      if (!resp.ok) throw new Error(data.error || 'RAG search failed.');
      setTestHits(Array.isArray(data.results) ? data.results : []);
      setTestMode(data.retrievalMode || 'lexical');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'RAG retrieval test failed.');
    } finally {
      setTesting(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className={`text-xl font-bold text-[#0F1F3D] ${isUrdu ? 'font-urdu text-2xl' : ''}`}>
            {isUrdu ? 'اسکول نالج بیس اور RAG سسٹم' : 'School Knowledge Base (RAG)'}
          </h2>
          <p className="text-xs text-[#64748B] mt-0.5">
            {schoolName} · Upload PDF, DOCX, and TXT documents for LangChain chunking, vector search, and verified Anthropic Claude answers &amp; social posts.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void loadKnowledgeBase()}
            className="px-3 py-1.5 rounded-lg border border-[#CBD5E1] bg-white text-xs font-semibold text-[#0F1F3D] hover:bg-[#F8FAFC] inline-flex items-center gap-1.5"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          {isAdmin && (
            <button
              type="button"
              disabled={reindexingAll || docs.length === 0}
              onClick={() => void handleReindexAll()}
              className="px-3 py-1.5 rounded-lg bg-[#0F1F3D] text-white text-xs font-semibold hover:bg-[#1E3A5F] disabled:opacity-45 inline-flex items-center gap-1.5"
            >
              <Database className={`w-3.5 h-3.5 ${reindexingAll ? 'animate-spin' : ''}`} />
              {reindexingAll ? 'Re-indexing...' : 'Re-index All'}
            </button>
          )}
        </div>
      </div>

      {/* Admin Stats Strip */}
      {isAdmin && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div className="rounded-2xl border border-[#E3E8EE] bg-white p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-[#64748B]">
              Total Documents
            </p>
            <p className="text-2xl font-bold font-mono-num text-[#0F1F3D] mt-1">
              {stats?.totalDocuments ?? docs.length}
            </p>
            <p className="text-[11px] text-[#64748B] mt-0.5">
              {stats?.totalChunks ?? 0} indexed chunks
            </p>
          </div>
          <div className="rounded-2xl border border-[#E3E8EE] bg-white p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-[#64748B]">
              Processed
            </p>
            <p className="text-2xl font-bold font-mono-num text-[#2E9E6B] mt-1">
              {stats?.processedDocuments ?? docs.filter((d) => d.status === 'Processed').length}
            </p>
            <p className="text-[11px] text-[#64748B] mt-0.5">
              {stats?.embeddedChunks ?? 0} neural vectors
            </p>
          </div>
          <div className="rounded-2xl border border-[#E3E8EE] bg-white p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-[#64748B]">
              Failed
            </p>
            <p
              className={`text-2xl font-bold font-mono-num mt-1 ${
                (stats?.failedDocuments ?? 0) > 0 ? 'text-[#D4574B]' : 'text-[#0F1F3D]'
              }`}
            >
              {stats?.failedDocuments ?? docs.filter((d) => d.status === 'Failed').length}
            </p>
            <p className="text-[11px] text-[#64748B] mt-0.5">
              Last update: {stats?.lastUpdatedAt || '—'}
            </p>
          </div>
          <div className="rounded-2xl border border-[#E3E8EE] bg-white p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-[#64748B]">
              Vector DB Status
            </p>
            <p
              className={`text-sm font-bold mt-1.5 inline-flex items-center gap-1.5 ${
                stats?.vectorDbStatus === 'Online' ? 'text-[#2E9E6B]' : 'text-[#D9902F]'
              }`}
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  stats?.vectorDbStatus === 'Online' ? 'bg-[#2E9E6B]' : 'bg-[#D9902F]'
                }`}
              />
              {stats?.vectorDbStatus || 'Checking...'}
            </p>
            <p className="text-[10px] text-[#64748B] mt-1 truncate" title={stats?.embeddingModel}>
              {stats?.embeddingConfigured
                ? `Model: ${stats.embeddingModel}`
                : 'Hybrid Lexical (add GEMINI_API_KEY for vectors)'}
            </p>
          </div>
        </div>
      )}

      {/* Error Banner */}
      {errorMsg && (
        <div className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-xs font-semibold text-[#991B1B] flex items-center justify-between gap-2">
          <span className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 text-[#D4574B]" />
            {errorMsg}
          </span>
          <button type="button" onClick={() => setErrorMsg('')} className="p-1 hover:bg-white/60 rounded">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Upload Form (Admin only) */}
      {isAdmin ? (
        <form
          onSubmit={(e) => void handleUploadSubmit(e)}
          className="rounded-2xl border border-[#E3E8EE] bg-white p-5 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E3E8EE] pb-3">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-[#EAF3FE] text-[#1D4ED8] flex items-center justify-center">
                <Upload className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-[#0F1F3D]">Upload &amp; Index School Document</h3>
                <p className="text-[11px] text-[#64748B]">
                  Supports PDF, DOCX, TXT, MD, CSV, JSON (max 5 MB). Auto-deduplicated via SHA-256 hash.
                </p>
              </div>
            </div>
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#ECFDF5] border border-[#A7F3D0] text-[11px] font-semibold text-[#065F46]">
              <ShieldCheck className="w-3.5 h-3.5" />
              LangChain Splitter + PII Scrub
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
            <div>
              <label className="block text-xs font-semibold text-[#334155] mb-1">
                Document Name *
              </label>
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Admission Policy 2026–27"
                className="w-full px-3 py-2 text-xs rounded-xl border border-[#CBD5E1] focus:border-[#1D4ED8] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#334155] mb-1">
                Category *
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-xl border border-[#CBD5E1] bg-white focus:border-[#1D4ED8] focus:outline-none"
              >
                {KB_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#334155] mb-1">
                Access Scope
              </label>
              <select
                value={visibility}
                onChange={(e) => setVisibility(e.target.value as 'public' | 'internal')}
                className="w-full px-3 py-2 text-xs rounded-xl border border-[#CBD5E1] bg-white focus:border-[#1D4ED8] focus:outline-none"
              >
                <option value="public">Public (Safe for Social Posts &amp; AI)</option>
                <option value="internal">Internal Only (Admin Q&amp;A Restricted)</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            <label
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                handleFilePick(e.dataTransfer.files?.[0], false);
              }}
              className="rounded-xl border border-dashed border-[#94A3B8] bg-[#F8FAFC] hover:border-[#1D4ED8] hover:bg-[#EFF6FF]/60 p-4 flex flex-col items-center justify-center text-center cursor-pointer transition-colors"
            >
              <FileText className="w-6 h-6 text-[#1D4ED8] mb-1.5" />
              <p className="text-xs font-semibold text-[#0F1F3D]">
                {selectedFile ? selectedFile.name : 'Click or drag PDF / DOCX / TXT file here'}
              </p>
              <p className="text-[11px] text-[#64748B] mt-0.5">
                {selectedFile
                  ? `${formatBytes(selectedFile.size)} selected · Click to change`
                  : 'Validated file signature & 5 MB size cap'}
              </p>
              <input
                type="file"
                accept=".pdf,.docx,.txt,.md,.csv,.json"
                onChange={(e) => handleFilePick(e.target.files?.[0], false)}
                className="hidden"
              />
            </label>

            <div className="space-y-1">
              <label className="block text-xs font-semibold text-[#334155]">
                Or Paste Notice / Policy Text Directly
              </label>
              <textarea
                rows={4}
                disabled={Boolean(selectedFile)}
                value={pastedText}
                onChange={(e) => setPastedText(e.target.value)}
                placeholder="Paste admission dates, fee structure in PKR, exam schedule, or event details..."
                className="w-full px-3 py-2 text-xs rounded-xl border border-[#CBD5E1] focus:border-[#1D4ED8] focus:outline-none disabled:bg-[#F1F5F9] resize-none"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            {selectedFile ? (
              <button
                type="button"
                onClick={() => setSelectedFile(null)}
                className="text-xs font-semibold text-[#64748B] hover:text-[#D4574B]"
              >
                Clear selected file
              </button>
            ) : (
              <span className="text-[11px] text-[#64748B]">
                Pipeline: Ingest → Extract → Clean → LangChain Chunk → Embed → Persistent Vector Store
              </span>
            )}
            <button
              type="submit"
              disabled={uploading || (!selectedFile && !pastedText.trim())}
              className="px-4 py-2 rounded-full bg-[#0F1F3D] text-white text-xs font-semibold hover:bg-[#1E3A5F] disabled:opacity-45 inline-flex items-center gap-1.5"
            >
              <Upload className="w-3.5 h-3.5" />
              {uploading ? 'Processing & Indexing...' : 'Upload & Index Document'}
            </button>
          </div>
        </form>
      ) : (
        <div className="rounded-xl border border-[#BFDBFE] bg-[#EFF6FF] px-4 py-3 text-xs text-[#1E3A5F] flex items-center gap-2">
          <Lock className="w-4 h-4 shrink-0 text-[#1D4ED8]" />
          <span>
            Read-only access: only administrators can upload, replace, re-index, or delete documents. You can search public school documents below.
          </span>
        </div>
      )}

      {/* Documents List */}
      <div className="rounded-2xl border border-[#E3E8EE] bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-sm font-bold text-[#0F1F3D] flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-[#1D4ED8]" />
            Uploaded Documents ({docs.length})
          </h3>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search documents..."
                className="pl-8 pr-3 py-1.5 text-xs rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] focus:bg-white focus:border-[#1D4ED8] focus:outline-none"
              />
            </div>
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="px-2.5 py-1.5 text-xs rounded-lg border border-[#CBD5E1] bg-white"
            >
              <option value="All">All Categories</option>
              {KB_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
        </div>

        {loading ? (
          <p className="text-xs text-[#64748B] py-8 text-center">Loading Knowledge Base...</p>
        ) : docs.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[#CBD5E1] py-10 text-center space-y-2">
            <Database className="w-7 h-7 text-[#94A3B8] mx-auto" />
            <p className="text-xs font-semibold text-[#0F1F3D]">No documents match your filter</p>
            <p className="text-[11px] text-[#64748B]">
              Upload an admission policy, fee structure, exam schedule, or school notice above to power RAG responses.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-[#E3E8EE]">
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-[#F8FAFC] text-left text-[11px] font-semibold text-[#4B5875] border-b border-[#E3E8EE]">
                  <th className="py-2.5 px-3.5">Document</th>
                  <th className="py-2.5 px-3">Category</th>
                  <th className="py-2.5 px-3">Scope</th>
                  <th className="py-2.5 px-3">Chunks / Vectors</th>
                  <th className="py-2.5 px-3">Uploaded</th>
                  <th className="py-2.5 px-3">Status</th>
                  {isAdmin && <th className="py-2.5 px-3 text-right">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E3E8EE]">
                {docs.map((doc) => (
                  <tr key={doc.id} className="hover:bg-[#F8FAFC]">
                    <td className="py-3 px-3.5">
                      <p className="font-semibold text-[#0F1F3D]">{doc.title}</p>
                      <p className="text-[10px] text-[#64748B] font-mono-num">
                        {doc.fileType.toUpperCase()} · {doc.fileName} · {formatBytes(doc.fileSizeBytes)} · #{doc.contentHashPrefix}
                      </p>
                    </td>
                    <td className="py-3 px-3 text-[#334155] whitespace-nowrap">{doc.category}</td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      <div className="flex flex-col gap-0.5">
                        <span
                          className={`text-[10px] font-semibold px-2 py-0.5 rounded w-fit ${
                            doc.visibility === 'public'
                              ? 'bg-[#EAF3FE] text-[#1D4ED8]'
                              : 'bg-[#FEF3C7] text-[#92400E]'
                          }`}
                        >
                          {doc.visibility === 'public' ? 'Public' : 'Internal'}
                        </span>
                        {doc.containsSensitivePii && (
                          <span className="text-[10px] font-semibold text-[#D9902F]">
                            PII Scrub Active
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-3 px-3 font-mono-num whitespace-nowrap">
                      {doc.chunkCount} / {doc.embeddedChunkCount}
                    </td>
                    <td className="py-3 px-3 text-[#64748B] whitespace-nowrap">
                      <p>{doc.uploadedAt}</p>
                      <p className="text-[10px]">{doc.uploadedBy}</p>
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      {doc.status === 'Processed' ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#2E9E6B]">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Processed
                        </span>
                      ) : doc.status === 'Failed' ? (
                        <span
                          title={doc.errorMessage || 'Processing failed'}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#D4574B]"
                        >
                          <AlertTriangle className="w-3.5 h-3.5" />
                          Failed
                        </span>
                      ) : (
                        <span className="text-[11px] font-semibold text-[#D9902F]">Pending</span>
                      )}
                    </td>
                    {isAdmin && (
                      <td className="py-3 px-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openReplaceModal(doc)}
                            className="p-1.5 rounded-lg border border-[#CBD5E1] bg-white text-[#0F1F3D] hover:bg-[#EAF3FE]"
                            title="Replace / Update document"
                          >
                            <Replace className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={reindexingId === doc.id}
                            onClick={() => void handleReindexDoc(doc)}
                            className="p-1.5 rounded-lg border border-[#CBD5E1] bg-white text-[#1D4ED8] hover:bg-[#EAF3FE]"
                            title="Re-index chunks & vectors"
                          >
                            <RefreshCw className={`w-3.5 h-3.5 ${reindexingId === doc.id ? 'animate-spin' : ''}`} />
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDeleteDoc(doc)}
                            className="p-1.5 rounded-lg border border-[#FECACA] bg-[#FEF2F2] text-[#D4574B] hover:bg-[#FEE2E2]"
                            title="Delete document"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Test RAG Retrieval */}
      <div className="rounded-2xl border border-[#E3E8EE] bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-[#0F1F3D]">Test RAG Retrieval</h3>
            <p className="text-[11px] text-[#64748B]">
              Verify semantic &amp; lexical chunk matching before generating posts with Claude.
            </p>
          </div>
          {testMode && (
            <span className="px-2.5 py-1 rounded-md bg-[#EAF3FE] border border-[#BFDBFE] text-[10px] font-semibold text-[#1D4ED8]">
              Mode: {testMode === 'semantic-hybrid' ? 'Semantic Vector + Lexical Hybrid' : 'Lexical TF-IDF Fallback'}
            </span>
          )}
        </div>

        <form onSubmit={(e) => void handleTestSearch(e)} className="flex flex-wrap gap-2.5">
          <input
            value={testQuery}
            onChange={(e) => setTestQuery(e.target.value)}
            placeholder="e.g., admission closing date, Grade 9 tuition fee, annual function timing..."
            className="flex-1 min-w-[220px] px-3 py-2 text-xs rounded-xl border border-[#CBD5E1] focus:border-[#1D4ED8] focus:outline-none"
          />
          <select
            value={testCategory}
            onChange={(e) => setTestCategory(e.target.value)}
            className="px-2.5 py-2 text-xs rounded-xl border border-[#CBD5E1] bg-white"
          >
            <option value="All">All Categories</option>
            {KB_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <label className="inline-flex items-center gap-1.5 text-xs text-[#334155] px-2 cursor-pointer">
            <input
              type="checkbox"
              checked={testPublicOnly}
              onChange={(e) => setTestPublicOnly(e.target.checked)}
            />
            Public Social Mode
          </label>
          <button
            type="submit"
            disabled={testing || !testQuery.trim()}
            className="px-4 py-2 rounded-full bg-[#0F1F3D] text-white text-xs font-semibold hover:bg-[#1E3A5F] disabled:opacity-45"
          >
            {testing ? 'Searching...' : 'Test Retrieval'}
          </button>
        </form>

        {testRan && (
          <div className="space-y-2.5 pt-1">
            {testHits.length === 0 ? (
              <p className="text-xs text-[#64748B] py-4 text-center rounded-xl border border-dashed border-[#CBD5E1]">
                No relevant document chunks matched &ldquo;{testQuery}&rdquo;.
              </p>
            ) : (
              testHits.map((hit, idx) => (
                <div
                  key={`${hit.docId}-${hit.chunkIndex}-${idx}`}
                  className="rounded-xl border border-[#E3E8EE] bg-[#F8FAFC] p-3.5 space-y-1.5 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-[#0F1F3D]">
                        {idx + 1}. {hit.title}
                      </span>
                      <span className="px-2 py-0.5 rounded bg-white border border-[#CBD5E1] text-[10px] font-semibold text-[#4B5875]">
                        {hit.category} · Chunk #{hit.chunkIndex + 1}
                      </span>
                    </div>
                    <span className="font-mono-num text-[11px] font-bold text-[#1D4ED8]">
                      Match {hit.score}%
                      {hit.retrievalMode === 'semantic-hybrid'
                        ? ` (Vec ${hit.semanticScore}% · Lex ${hit.lexicalScore}%)`
                        : ''}
                    </span>
                  </div>
                  <p className="text-[#334155] leading-relaxed whitespace-pre-wrap">{hit.excerpt}</p>
                  <div className="flex items-center justify-between pt-1 text-[10px] text-[#64748B]">
                    <span>Source: {hit.fileName}</span>
                    {onOpenChatbotWithPrompt && (
                      <button
                        type="button"
                        onClick={() =>
                          onOpenChatbotWithPrompt(
                            `Using "${hit.title}", create a clean social media post covering: ${testQuery}`
                          )
                        }
                        className="font-semibold text-[#1D4ED8] hover:underline inline-flex items-center gap-1"
                      >
                        <Sparkles className="w-3 h-3" />
                        Draft post from this source
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </div>

      {/* Replace Document Modal */}
      {replacingDoc && (
        <div className="fixed inset-0 z-50 bg-[#0F1F3D]/40 flex items-center justify-center p-4">
          <form
            onSubmit={(e) => void handleConfirmReplace(e)}
            className="bg-white rounded-2xl border border-[#CBD5E1] shadow-xl max-w-lg w-full p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#0F1F3D]">
                Replace / Update: {replacingDoc.title}
              </h3>
              <button
                type="button"
                onClick={() => setReplacingDoc(null)}
                className="p-1 rounded-lg hover:bg-[#F1F5F9]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Document Name</label>
                <input
                  value={replaceTitle}
                  onChange={(e) => setReplaceTitle(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-[#CBD5E1]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Category</label>
                <select
                  value={replaceCategory}
                  onChange={(e) => setReplaceCategory(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-[#CBD5E1] bg-white"
                >
                  {KB_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Access Scope</label>
              <select
                value={replaceVisibility}
                onChange={(e) => setReplaceVisibility(e.target.value as 'public' | 'internal')}
                className="w-full px-3 py-2 text-xs rounded-xl border border-[#CBD5E1] bg-white"
              >
                <option value="public">Public (Safe for Social Posts)</option>
                <option value="internal">Internal Only (Admin Q&amp;A)</option>
              </select>
            </div>
            <label className="block rounded-xl border border-dashed border-[#94A3B8] bg-[#F8FAFC] p-3 text-center cursor-pointer text-xs">
              <span className="font-semibold text-[#1D4ED8]">
                {replaceFile ? replaceFile.name : 'Optional: Upload replacement PDF / DOCX / TXT'}
              </span>
              <input
                type="file"
                accept=".pdf,.docx,.txt,.md,.csv,.json"
                onChange={(e) => handleFilePick(e.target.files?.[0], true)}
                className="hidden"
              />
            </label>
            <textarea
              rows={3}
              disabled={Boolean(replaceFile)}
              value={replaceText}
              onChange={(e) => setReplaceText(e.target.value)}
              placeholder="Or paste replacement text (leave blank to keep existing text and update metadata/embeddings)..."
              className="w-full px-3 py-2 text-xs rounded-xl border border-[#CBD5E1] resize-none disabled:bg-[#F1F5F9]"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReplacingDoc(null)}
                className="px-3.5 py-2 rounded-lg border border-[#CBD5E1] text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={replacing}
                className="px-4 py-2 rounded-full bg-[#0F1F3D] text-white text-xs font-semibold disabled:opacity-45"
              >
                {replacing ? 'Updating...' : 'Save & Re-index'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

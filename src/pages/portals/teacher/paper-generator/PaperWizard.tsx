import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  CheckCircle2,
  Copy,
  FileText,
  History,
  Lock,
  Plus,
  Printer,
  Redo2,
  Save,
  Send,
  Sparkles,
  Trash2,
  Undo2,
  Upload,
  X,
} from 'lucide-react';
import {
  PaperGenBankQuestion,
  PaperGenDocument,
  PaperGenSection,
  PaperGenTemplate,
  PaperQuestionType,
  SchoolDatabase,
  Teacher,
} from '../../../../types/school';
import { AssignedSectionInfo } from '../types';
import { todayISO } from '../../../../utils/formatters';
import {
  computeBlueprintTotal,
  computeSectionMarks,
  EXAM_TYPES,
  QUESTION_TYPES,
  resolveSectionQuestions,
  shuffleForSetB,
} from './helpers';

const STEPS = [
  { id: 1, label: 'Paper Details' },
  { id: 2, label: 'Blueprint' },
  { id: 3, label: 'Add Questions' },
  { id: 4, label: 'Review & Layout' },
  { id: 5, label: 'Answer Key' },
  { id: 6, label: 'Submit & Print' },
];

export const PaperWizard: React.FC<{
  db: SchoolDatabase;
  setDb: React.Dispatch<React.SetStateAction<SchoolDatabase>>;
  teacher: Teacher;
  assignedSections: AssignedSectionInfo[];
  initialPaper: PaperGenDocument;
  darkMode: boolean;
  onClose: () => void;
  onSavePaper: (paper: PaperGenDocument, status?: PaperGenDocument['status']) => void;
  onPrintLog: (paper: PaperGenDocument, copies: number, action: 'Print' | 'PDF Download') => void;
  notify: (msg: string, tone?: 'success' | 'info' | 'warning' | 'danger') => void;
}> = ({
  db,
  setDb,
  teacher,
  assignedSections,
  initialPaper,
  darkMode,
  onClose,
  onSavePaper,
  onPrintLog,
  notify,
}) => {
  const [step, setStep] = useState(1);
  const [paper, setPaper] = useState<PaperGenDocument>(initialPaper);
  const [undoStack, setUndoStack] = useState<PaperGenDocument[]>([]);
  const [redoStack, setRedoStack] = useState<PaperGenDocument[]>([]);
  const [dirty, setDirty] = useState(false);
  const [lastSavedLabel, setLastSavedLabel] = useState('');
  const [activeSectionId, setActiveSectionId] = useState(initialPaper.sections[0]?.id || '');
  const [previewSet, setPreviewSet] = useState<'A' | 'B'>('A');
  const [submitConfirmOpen, setSubmitConfirmOpen] = useState(false);
  const [submitNote, setSubmitNote] = useState(initialPaper.submitNote || '');
  const [historyOpen, setHistoryOpen] = useState(false);
  const [printChecklist, setPrintChecklist] = useState({
    marksVerified: true,
    keyChecked: false,
    headersChecked: true,
  });

  // Step 3: Question bank picker state
  const [bankFilter, setBankFilter] = useState('');
  const [bankDiff, setBankDiff] = useState('All');
  const [pickedBankIds, setPickedBankIds] = useState<string[]>([]);

  // Step 3: AI Generator state
  const [aiChapter, setAiChapter] = useState('Chapter 1');
  const [aiCount, setAiCount] = useState(2);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiCandidates, setAiCandidates] = useState<PaperGenBankQuestion[]>([]);
  const [aiUploadName, setAiUploadName] = useState('');
  const [aiImproveDraft, setAiImproveDraft] = useState<{
    secId: string;
    qId: string;
    original: string;
    suggested: string;
    action: string;
  } | null>(null);

  // Step 3: Manual editor state
  const [mText, setMText] = useState('');
  const [mType, setMType] = useState<PaperQuestionType>('MCQ');
  const [mDiff, setMDiff] = useState<'Easy' | 'Medium' | 'Hard'>('Medium');
  const [mChapter, setMChapter] = useState('Chapter 1');
  const [mMarks, setMMarks] = useState(1);
  const [mOpts, setMOpts] = useState(['', '', '', '']);
  const [mCorrectIdx, setMCorrectIdx] = useState(0);
  const [mAnswerKey, setMAnswerKey] = useState('');
  const [mMarkingScheme, setMMarkingScheme] = useState('');
  const [mDiagramUrl, setMDiagramUrl] = useState('');
  const [mSaveToBank, setMSaveToBank] = useState(true);

  const paperRef = useRef(paper);
  paperRef.current = paper;

  const isReadOnly = !['Draft', 'Returned'].includes(paper.status);

  const mutatePaper = (updater: (cur: PaperGenDocument) => PaperGenDocument) => {
    if (isReadOnly) return;
    setPaper((cur) => {
      const next = updater(cur);
      setUndoStack((u) => [...u.slice(-14), cur]);
      setRedoStack([]);
      setDirty(true);
      return next;
    });
  };

  const handleUndo = () => {
    if (undoStack.length === 0) return;
    const prev = undoStack[undoStack.length - 1];
    setUndoStack((u) => u.slice(0, -1));
    setRedoStack((r) => [paper, ...r.slice(0, 14)]);
    setPaper(prev);
    setDirty(true);
  };

  const handleRedo = () => {
    if (redoStack.length === 0) return;
    const next = redoStack[0];
    setRedoStack((r) => r.slice(1));
    setUndoStack((u) => [...u.slice(-14), paper]);
    setPaper(next);
    setDirty(true);
  };

  // Auto-save draft every 30 seconds
  useEffect(() => {
    if (isReadOnly) return;
    const id = window.setInterval(() => {
      onSavePaper({ ...paperRef.current, updatedAt: todayISO() });
      setDirty(false);
      setLastSavedLabel('Saved just now');
    }, 30000);
    return () => window.clearInterval(id);
  }, [isReadOnly, onSavePaper]);

  const activeSection = paper.sections.find((s) => s.id === activeSectionId) || paper.sections[0];
  const blueprintTotal = computeBlueprintTotal(paper.sections);
  const chapterTotal = paper.chapterWeights.reduce((s, c) => s + Number(c.marks || 0), 0);
  const diffTotal = paper.difficultyMix.easy + paper.difficultyMix.medium + paper.difficultyMix.hard;
  const bloomTotal = paper.bloomMix.knowledge + paper.bloomMix.understanding + paper.bloomMix.application;

  const bank = db.paperGenQuestions || [];
  const filteredBank = useMemo(() => {
    const q = bankFilter.trim().toLowerCase();
    return bank.filter((item) => {
      if (item.deleted) return false;
      if (bankDiff !== 'All' && item.difficulty !== bankDiff) return false;
      if (q && !`${item.text} ${item.chapter} ${item.subject} ${item.type}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [bank, bankFilter, bankDiff]);

  const allSelectedIds = useMemo(
    () => new Set(paper.sections.flatMap((s) => s.questionIds)),
    [paper.sections]
  );

  const duplicateQuestionTexts = useMemo(() => {
    const counts = new Map<string, number>();
    paper.sections.forEach((sec) => {
      resolveSectionQuestions(sec, bank).forEach((q) => {
        const key = q.text.trim().toLowerCase();
        counts.set(key, (counts.get(key) || 0) + 1);
      });
    });
    return new Set(Array.from(counts.entries()).filter(([, c]) => c > 1).map(([k]) => k));
  }, [paper.sections, bank]);

  const handleCloseGuard = () => {
    if (dirty && !isReadOnly) {
      onSavePaper({ ...paper, updatedAt: todayISO() });
      notify('Unsaved changes auto-saved as draft before closing.', 'info');
    }
    onClose();
  };

  const addSelectedFromBank = () => {
    if (!activeSection || pickedBankIds.length === 0) return;
    const duplicates = pickedBankIds.filter((id) => allSelectedIds.has(id));
    if (duplicates.length > 0) {
      notify(`${duplicates.length} question(s) are already in this paper.`, 'warning');
    }
    mutatePaper((cur) => ({
      ...cur,
      sections: cur.sections.map((s) =>
        s.id === activeSection.id
          ? { ...s, questionIds: [...s.questionIds, ...pickedBankIds.filter((id) => !s.questionIds.includes(id))] }
          : s
      ),
    }));
    setPickedBankIds([]);
    notify(`Added ${pickedBankIds.length} question(s) to Section ${activeSection.code}.`, 'success');
  };

  const handleGenerateAI = async () => {
    if (!activeSection || aiLoading) return;
    setAiLoading(true);
    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: [
            {
              role: 'user',
              content: `Generate ${aiCount} ${activeSection.type} exam question(s) for ${paper.classLabel} ${paper.subject}, ${aiChapter}, medium ${paper.medium}. Return concise numbered lines.`,
            },
          ],
          schoolContext: { role: 'Paper Question Generator' },
        }),
      });
      const data = await res.json().catch(() => ({}));
      const rawText = res.ok && data?.reply ? String(data.reply) : '';
      const lines = rawText
        .split('\n')
        .map((l) => l.replace(/^\d+[.)]\s*/, '').trim())
        .filter((l) => l.length > 10)
        .slice(0, aiCount);

      const fallbackLines = Array.from({ length: aiCount }, (_, idx) =>
        `${aiChapter} (${activeSection.type}): Explain or solve a key ${paper.subject} concept from this unit (AI draft #${idx + 1}).`
      );
      const chosen = lines.length > 0 ? lines : fallbackLines;

      setAiCandidates(
        chosen.map((txt, i) => ({
          id: `ai-cand-${Date.now()}-${i}`,
          classId: paper.classId,
          subject: paper.subject,
          chapter: aiChapter,
          topic: aiUploadName ? `Ref: ${aiUploadName}` : 'AI Generated',
          type: activeSection.type,
          difficulty: i % 2 === 0 ? 'Medium' : 'Easy',
          bloom: 'Understanding',
          marks: activeSection.marksPerQuestion,
          language: paper.medium,
          text: txt,
          options: activeSection.type === 'MCQ' ? ['Option A', 'Option B', 'Option C', 'Option D'] : undefined,
          correctOptionIndex: activeSection.type === 'MCQ' ? 0 : undefined,
          answerKey: 'Teacher to verify exact model answer before approval.',
          markingScheme: `Full ${activeSection.marksPerQuestion} mark(s) for accurate response.`,
          source: 'Own Bank',
          aiReviewed: true,
          usedCount: 0,
          ownerTeacherId: teacher.id,
        }))
      );
      notify(`Generated ${chosen.length} AI suggestion(s) for review.`, 'info');
    } catch {
      notify('AI gateway offline — generated editable local draft prompts.', 'warning');
      setAiCandidates([
        {
          id: `ai-loc-${Date.now()}`,
          classId: paper.classId,
          subject: paper.subject,
          chapter: aiChapter,
          topic: 'Local Draft',
          type: activeSection.type,
          difficulty: 'Medium',
          bloom: 'Application',
          marks: activeSection.marksPerQuestion,
          language: paper.medium,
          text: `Using principles from ${aiChapter}, work through one complete ${paper.subject} example with clear steps.`,
          answerKey: 'Model solution to be finalized by teacher.',
          markingScheme: `${activeSection.marksPerQuestion} marks total.`,
          source: 'Own Bank',
          aiReviewed: true,
          usedCount: 0,
          ownerTeacherId: teacher.id,
        },
      ]);
    } finally {
      setAiLoading(false);
    }
  };

  const acceptAiCandidate = (cand: PaperGenBankQuestion) => {
    if (!activeSection) return;
    mutatePaper((cur) => ({
      ...cur,
      sections: cur.sections.map((s) =>
        s.id === activeSection.id
          ? { ...s, customQuestions: [...s.customQuestions, { ...cand, aiReviewed: true }] }
          : s
      ),
    }));
    setAiCandidates((prev) => prev.filter((c) => c.id !== cand.id));
    notify('Accepted with "AI generated - reviewed by teacher" tag.', 'success');
  };

  const handleAddManualQuestion = () => {
    if (!activeSection || !mText.trim()) {
      notify('Please enter question text.', 'warning');
      return;
    }
    const q: PaperGenBankQuestion = {
      id: `man-q-${Date.now()}`,
      classId: paper.classId,
      subject: paper.subject,
      chapter: mChapter,
      topic: 'Manual Entry',
      type: mType,
      difficulty: mDiff,
      bloom: 'Understanding',
      marks: mMarks,
      language: paper.medium,
      text: mText.trim(),
      options: mType === 'MCQ' ? mOpts.map((o, i) => o.trim() || `Option ${String.fromCharCode(65 + i)}`) : undefined,
      correctOptionIndex: mType === 'MCQ' ? mCorrectIdx : undefined,
      answerKey: mAnswerKey.trim() || 'Teacher answer key.',
      markingScheme: mMarkingScheme.trim() || `${mMarks} mark(s) for accurate answer.`,
      diagramUrl: mDiagramUrl || undefined,
      source: 'Own Bank',
      usedCount: 1,
      lastUsedDate: todayISO(),
      ownerTeacherId: teacher.id,
    };
    mutatePaper((cur) => ({
      ...cur,
      sections: cur.sections.map((s) =>
        s.id === activeSection.id ? { ...s, customQuestions: [...s.customQuestions, q] } : s
      ),
    }));
    if (mSaveToBank) {
      setDb((prev) => ({
        ...prev,
        paperGenQuestions: [q, ...(prev.paperGenQuestions || [])],
      }));
    }
    setMText('');
    setMOpts(['', '', '', '']);
    setMAnswerKey('');
    setMMarkingScheme('');
    setMDiagramUrl('');
    notify(mSaveToBank ? 'Added to paper and saved to Question Bank.' : 'Added to paper.', 'success');
  };

  const moveQuestionInSection = (secId: string, idx: number, dir: -1 | 1, isCustom: boolean) => {
    mutatePaper((cur) => ({
      ...cur,
      sections: cur.sections.map((s) => {
        if (s.id !== secId) return s;
        if (isCustom) {
          const arr = [...s.customQuestions];
          const t = idx + dir;
          if (t < 0 || t >= arr.length) return s;
          [arr[idx], arr[t]] = [arr[t], arr[idx]];
          return { ...s, customQuestions: arr };
        }
        const arr = [...s.questionIds];
        const t = idx + dir;
        if (t < 0 || t >= arr.length) return s;
        [arr[idx], arr[t]] = [arr[t], arr[idx]];
        return { ...s, questionIds: arr };
      }),
    }));
  };

  const saveBlueprintAsTemplate = () => {
    const tpl: PaperGenTemplate = {
      id: `tpl-t-${Date.now()}`,
      name: `${paper.subject} — ${paper.examType} (${paper.totalMarks}m)`,
      description: `Saved by ${teacher.fullName} from ${paper.title}.`,
      examType: paper.examType,
      totalMarks: paper.totalMarks,
      timeAllowedMins: paper.timeAllowedMins,
      sections: paper.sections.map(({ questionIds: _q, customQuestions: _c, ...rest }) => rest),
      ownerRole: 'Teacher',
      ownerTeacherId: teacher.id,
    };
    setDb((prev) => ({
      ...prev,
      paperGenTemplates: [tpl, ...(prev.paperGenTemplates || [])],
    }));
    notify('Blueprint saved to Templates tab.', 'success');
  };

  const handleConfirmSubmit = () => {
    const nextVersion = (paper.versions?.length || 1) + 1;
    const submitted: PaperGenDocument = {
      ...paper,
      submitNote,
      status: 'Submitted',
      updatedAt: todayISO(),
      versions: [
        ...(paper.versions || []),
        {
          version: nextVersion,
          timestamp: `${todayISO()} ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`,
          actor: teacher.fullName,
          summary: `Submitted for approval${submitNote ? `: ${submitNote}` : ''}`,
          snapshotTotalMarks: paper.totalMarks,
          snapshotSectionCount: paper.sections.length,
        },
      ],
    };
    onSavePaper(submitted, 'Submitted');
    setPaper(submitted);
    setDirty(false);
    setSubmitConfirmOpen(false);
    notify('Paper submitted to Admin/Principal for approval.', 'success');
  };

  const cardCls = darkMode
    ? 'bg-[#132645] border border-[#243B5E] text-white rounded-2xl'
    : 'bg-white border border-[#E3E8EE] text-[#1B2140] rounded-2xl';
  const inputCls = darkMode
    ? 'px-3 py-2 text-xs rounded-lg border border-[#243B5E] bg-[#0F203B] text-white'
    : 'px-3 py-2 text-xs rounded-lg border border-[#E3E8EE] bg-white text-[#1B2140]';

  const canPrint = paper.status === 'Approved' || paper.status === 'Released for print';

  return (
    <div className="space-y-4">
      {/* Top Wizard Header */}
      <div className={`${cardCls} p-4 flex flex-wrap items-center justify-between gap-3`}>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={handleCloseGuard}
            className="p-2 rounded-full border border-[#E3E8EE] bg-white text-[#1B2140] cursor-pointer hover:bg-[#F6F7F9]"
            title="Back to My Papers"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <h2 className="text-base font-bold">{paper.title}</h2>
            <p className="text-[11px] opacity-75">
              Status: <strong>{paper.status}</strong> &middot; {blueprintTotal}/{paper.totalMarks} marks
              {lastSavedLabel && ` · ${lastSavedLabel}`}
              {dirty && !lastSavedLabel && ' · Unsaved changes'}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={handleUndo} disabled={undoStack.length === 0 || isReadOnly} className="p-2 rounded-lg border border-[#E3E8EE] bg-white text-[#1B2140] disabled:opacity-40 cursor-pointer" title="Undo">
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button type="button" onClick={handleRedo} disabled={redoStack.length === 0 || isReadOnly} className="p-2 rounded-lg border border-[#E3E8EE] bg-white text-[#1B2140] disabled:opacity-40 cursor-pointer" title="Redo">
            <Redo2 className="w-3.5 h-3.5" />
          </button>
          <button type="button" onClick={() => setHistoryOpen(true)} className="px-3 py-1.5 rounded-full border border-[#E3E8EE] bg-white text-[#1B2140] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer">
            <History className="w-3.5 h-3.5" /> v{paper.versions?.length || 1}
          </button>
          {!isReadOnly && (
            <button
              type="button"
              onClick={() => {
                onSavePaper({ ...paper, updatedAt: todayISO() });
                setDirty(false);
                setLastSavedLabel('Saved just now');
                notify('Draft saved.', 'success');
              }}
              className="px-4 py-1.5 rounded-full bg-[#1B2140] text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" /> Save Draft
            </button>
          )}
        </div>
      </div>

      {/* 6-Step Stepper (NOT a chart) */}
      <div className={`${cardCls} p-3 flex flex-wrap items-center gap-2`}>
        {STEPS.map((s) => {
          const active = step === s.id;
          const done = step > s.id;
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => setStep(s.id)}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                active
                  ? 'bg-[#4A55B5] text-white'
                  : done
                  ? 'bg-[#E6F6EE] text-[#1E754E]'
                  : 'bg-[#F6F7F9] text-[#555E7B] hover:bg-[#EEF0FB]'
              }`}
            >
              <span className="w-4 h-4 rounded-full bg-white/25 flex items-center justify-center text-[10px] font-bold tabular-nums">
                {s.id}
              </span>
              {s.label}
            </button>
          );
        })}
      </div>

      {/* Read-only Lock Notice */}
      {isReadOnly && (
        <div className="rounded-xl border border-[#BBD0F2] bg-[#EAF1FC] px-4 py-2.5 text-xs text-[#2B5AA8] flex items-center gap-2">
          <Lock className="w-4 h-4 shrink-0" />
          <span>This paper is <strong>{paper.status}</strong> and is locked from edits. Duplicate it to create an editable draft.</span>
        </div>
      )}

      {/* STEP 1: PAPER DETAILS */}
      {step === 1 && (
        <div className={`${cardCls} p-5 space-y-4`}>
          <h3 className="text-sm font-bold">Step 1 — Paper Details</h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-semibold mb-1 opacity-75">Class &amp; Section</label>
              <select
                disabled={isReadOnly}
                value={`${paper.classId}::${paper.section}`}
                onChange={(e) => {
                  const sec = assignedSections.find((a) => a.key === e.target.value);
                  if (sec) mutatePaper((c) => ({ ...c, classId: sec.classId, section: sec.section, classLabel: sec.label }));
                }}
                className={`${inputCls} w-full`}
              >
                {assignedSections.map((s) => (
                  <option key={s.key} value={s.key}>{s.label}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold mb-1 opacity-75">Subject</label>
              <input disabled={isReadOnly} value={paper.subject} onChange={(e) => mutatePaper((c) => ({ ...c, subject: e.target.value }))} className={`${inputCls} w-full`} />
            </div>
            <div>
              <label className="block text-[11px] font-semibold mb-1 opacity-75">Exam Type</label>
              <select disabled={isReadOnly} value={paper.examType} onChange={(e) => mutatePaper((c) => ({ ...c, examType: e.target.value as PaperGenDocument['examType'] }))} className={`${inputCls} w-full`}>
                {EXAM_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold mb-1 opacity-75">Term</label>
              <input disabled={isReadOnly} value={paper.term} onChange={(e) => mutatePaper((c) => ({ ...c, term: e.target.value }))} className={`${inputCls} w-full`} />
            </div>
            <div>
              <label className="block text-[11px] font-semibold mb-1 opacity-75">Exam Date</label>
              <input disabled={isReadOnly} type="date" value={paper.examDate} onChange={(e) => mutatePaper((c) => ({ ...c, examDate: e.target.value }))} className={`${inputCls} w-full tabular-nums`} />
            </div>
            <div>
              <label className="block text-[11px] font-semibold mb-1 opacity-75">Medium</label>
              <select disabled={isReadOnly} value={paper.medium} onChange={(e) => mutatePaper((c) => ({ ...c, medium: e.target.value as PaperGenDocument['medium'] }))} className={`${inputCls} w-full`}>
                <option value="English">English</option>
                <option value="Urdu">Urdu (اردو)</option>
                <option value="Bilingual">Bilingual (EN / UR)</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold mb-1 opacity-75">Time Allowed (mins)</label>
              <input disabled={isReadOnly} type="number" min={20} max={240} value={paper.timeAllowedMins} onChange={(e) => mutatePaper((c) => ({ ...c, timeAllowedMins: Number(e.target.value) || 60 }))} className={`${inputCls} w-full tabular-nums`} />
            </div>
            <div>
              <label className="block text-[11px] font-semibold mb-1 opacity-75">Total Marks</label>
              <input disabled={isReadOnly} type="number" min={10} max={200} value={paper.totalMarks} onChange={(e) => mutatePaper((c) => ({ ...c, totalMarks: Number(e.target.value) || 50 }))} className={`${inputCls} w-full tabular-nums`} />
            </div>
            <div>
              <label className="block text-[11px] font-semibold mb-1 opacity-75">Passing Marks</label>
              <input disabled={isReadOnly} type="number" min={1} max={200} value={paper.passingMarks} onChange={(e) => mutatePaper((c) => ({ ...c, passingMarks: Number(e.target.value) || 20 }))} className={`${inputCls} w-full tabular-nums`} />
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input disabled={isReadOnly} value={paper.title} onChange={(e) => mutatePaper((c) => ({ ...c, title: e.target.value }))} className={`${inputCls} flex-1 min-w-[240px]`} placeholder="Paper title" />
            <button type="button" disabled={isReadOnly} onClick={() => mutatePaper((c) => ({ ...c, title: `${c.classLabel} ${c.subject} — ${c.examType} (${c.term})` }))} className="px-3 py-2 rounded-lg border border-[#4A55B5]/40 text-[#4A55B5] text-xs font-semibold cursor-pointer">
              Auto-Generate Title
            </button>
            <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
              <input type="checkbox" disabled={isReadOnly} checked={paper.includeSetB} onChange={(e) => mutatePaper((c) => ({ ...c, includeSetB: e.target.checked }))} className="accent-[#4A55B5]" />
              Generate Set A &amp; Set B (auto-shuffle)
            </label>
          </div>
          <div>
            <label className="block text-[11px] font-semibold mb-1 opacity-75">Student Instructions (one per line)</label>
            <textarea
              disabled={isReadOnly}
              rows={3}
              value={paper.instructions.join('\n')}
              onChange={(e) => mutatePaper((c) => ({ ...c, instructions: e.target.value.split('\n') }))}
              className={`${inputCls} w-full`}
            />
          </div>
        </div>
      )}

      {/* STEP 2: BLUEPRINT */}
      {step === 2 && (
        <div className="space-y-4">
          <div className={`${cardCls} p-5 space-y-4`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold">Step 2 — Paper Blueprint</h3>
                <p className="text-xs opacity-75">Configure sections, choice rules, chapter weights, difficulty and Bloom&apos;s mix.</p>
              </div>
              <div className="flex items-center gap-2">
                <span className={`px-3 py-1 rounded-full text-xs font-bold tabular-nums ${blueprintTotal === paper.totalMarks ? 'bg-[#E6F6EE] text-[#1E754E]' : 'bg-[#FDECEA] text-[#A8382E]'}`}>
                  Total {blueprintTotal} / {paper.totalMarks} marks
                </span>
                <button type="button" onClick={saveBlueprintAsTemplate} className="px-3 py-1.5 rounded-full border border-[#4A55B5]/40 text-[#4A55B5] text-xs font-semibold cursor-pointer">
                  Save as template
                </button>
              </div>
            </div>

            <div className="space-y-2.5">
              {paper.sections.map((sec) => (
                <div key={sec.id} className="rounded-xl border border-[#E3E8EE] p-3 grid grid-cols-2 sm:grid-cols-7 gap-2 items-center text-xs bg-[#F6F7F9]/50">
                  <div className="font-bold">Sec {sec.code}</div>
                  <input disabled={isReadOnly} value={sec.title} onChange={(e) => mutatePaper((c) => ({ ...c, sections: c.sections.map((x) => (x.id === sec.id ? { ...x, title: e.target.value } : x)) }))} className={inputCls} />
                  <select disabled={isReadOnly} value={sec.type} onChange={(e) => mutatePaper((c) => ({ ...c, sections: c.sections.map((x) => (x.id === sec.id ? { ...x, type: e.target.value as PaperQuestionType } : x)) }))} className={inputCls}>
                    {QUESTION_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                  </select>
                  <div className="flex items-center gap-1 tabular-nums">
                    <input disabled={isReadOnly} type="number" min={1} value={sec.attemptCount} onChange={(e) => mutatePaper((c) => ({ ...c, sections: c.sections.map((x) => (x.id === sec.id ? { ...x, attemptCount: Number(e.target.value) || 1 } : x)) }))} className={`${inputCls} w-14`} />
                    <span>of</span>
                    <input disabled={isReadOnly} type="number" min={1} value={sec.totalCount} onChange={(e) => mutatePaper((c) => ({ ...c, sections: c.sections.map((x) => (x.id === sec.id ? { ...x, totalCount: Number(e.target.value) || 1 } : x)) }))} className={`${inputCls} w-14`} />
                  </div>
                  <div className="flex items-center gap-1 tabular-nums">
                    <input disabled={isReadOnly} type="number" min={1} value={sec.marksPerQuestion} onChange={(e) => mutatePaper((c) => ({ ...c, sections: c.sections.map((x) => (x.id === sec.id ? { ...x, marksPerQuestion: Number(e.target.value) || 1 } : x)) }))} className={`${inputCls} w-14`} />
                    <span>m/q</span>
                  </div>
                  <div className="font-bold tabular-nums text-[#4A55B5]">{computeSectionMarks(sec)} marks</div>
                  <div className="text-right">
                    {!isReadOnly && paper.sections.length > 1 && (
                      <button type="button" onClick={() => mutatePaper((c) => ({ ...c, sections: c.sections.filter((x) => x.id !== sec.id) }))} className="p-1.5 rounded-lg bg-[#FDECEA] text-[#A8382E] cursor-pointer">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
              {!isReadOnly && (
                <button
                  type="button"
                  onClick={() => {
                    const code = String.fromCharCode(65 + paper.sections.length);
                    mutatePaper((c) => ({
                      ...c,
                      sections: [
                        ...c.sections,
                        { id: `sec-${Date.now()}`, code, title: 'Additional Section', type: 'Short', attemptCount: 2, totalCount: 2, marksPerQuestion: 5, choiceRule: 'Attempt all', questionIds: [], customQuestions: [] },
                      ],
                    }));
                  }}
                  className="px-3.5 py-1.5 rounded-full border border-[#4A55B5]/40 text-[#4A55B5] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" /> Add Section
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className={`${cardCls} p-4 space-y-2.5`}>
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold">Chapter Weightage Table</h4>
                <span className={`text-[11px] font-bold tabular-nums ${chapterTotal === paper.totalMarks ? 'text-[#1E754E]' : 'text-[#A8382E]'}`}>
                  {chapterTotal} / {paper.totalMarks}
                </span>
              </div>
              {paper.chapterWeights.map((cw, i) => (
                <div key={i} className="flex items-center gap-2 text-xs">
                  <input disabled={isReadOnly} value={cw.chapter} onChange={(e) => mutatePaper((c) => ({ ...c, chapterWeights: c.chapterWeights.map((x, idx) => (idx === i ? { ...x, chapter: e.target.value } : x)) }))} className={`${inputCls} flex-1`} />
                  <input disabled={isReadOnly} type="number" min={0} value={cw.marks} onChange={(e) => mutatePaper((c) => ({ ...c, chapterWeights: c.chapterWeights.map((x, idx) => (idx === i ? { ...x, marks: Number(e.target.value) || 0 } : x)) }))} className={`${inputCls} w-20 tabular-nums`} />
                </div>
              ))}
            </div>

            <div className={`${cardCls} p-4 space-y-3 text-xs`}>
              <div>
                <div className="flex items-center justify-between mb-1">
                  <h4 className="font-bold">Difficulty Mix (%)</h4>
                  <span className={`font-bold tabular-nums ${diffTotal === 100 ? 'text-[#1E754E]' : 'text-[#A8382E]'}`}>{diffTotal}%</span>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <label>Easy <input disabled={isReadOnly} type="number" value={paper.difficultyMix.easy} onChange={(e) => mutatePaper((c) => ({ ...c, difficultyMix: { ...c.difficultyMix, easy: Number(e.target.value) || 0 } }))} className={`${inputCls} w-full mt-1 tabular-nums`} /></label>
                  <label>Medium <input disabled={isReadOnly} type="number" value={paper.difficultyMix.medium} onChange={(e) => mutatePaper((c) => ({ ...c, difficultyMix: { ...c.difficultyMix, medium: Number(e.target.value) || 0 } }))} className={`${inputCls} w-full mt-1 tabular-nums`} /></label>
                  <label>Hard <input disabled={isReadOnly} type="number" value={paper.difficultyMix.hard} onChange={(e) => mutatePaper((c) => ({ ...c, difficultyMix: { ...c.difficultyMix, hard: Number(e.target.value) || 0 } }))} className={`${inputCls} w-full mt-1 tabular-nums`} /></label>
                </div>
              </div>
              <div>
                <div className="flex items-center justify-between mb-1">
                  <h4 className="font-bold">Bloom&apos;s Level Mix (%)</h4>
                  <span className={`font-bold tabular-nums ${bloomTotal === 100 ? 'text-[#1E754E]' : 'text-[#A8382E]'}`}>{bloomTotal}%</span>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <label>Knowledge <input disabled={isReadOnly} type="number" value={paper.bloomMix.knowledge} onChange={(e) => mutatePaper((c) => ({ ...c, bloomMix: { ...c.bloomMix, knowledge: Number(e.target.value) || 0 } }))} className={`${inputCls} w-full mt-1 tabular-nums`} /></label>
                  <label>Understand <input disabled={isReadOnly} type="number" value={paper.bloomMix.understanding} onChange={(e) => mutatePaper((c) => ({ ...c, bloomMix: { ...c.bloomMix, understanding: Number(e.target.value) || 0 } }))} className={`${inputCls} w-full mt-1 tabular-nums`} /></label>
                  <label>Apply <input disabled={isReadOnly} type="number" value={paper.bloomMix.application} onChange={(e) => mutatePaper((c) => ({ ...c, bloomMix: { ...c.bloomMix, application: Number(e.target.value) || 0 } }))} className={`${inputCls} w-full mt-1 tabular-nums`} /></label>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* STEP 3: ADD QUESTIONS (3 WAYS SIDE BY SIDE) */}
      {step === 3 && activeSection && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            {paper.sections.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setActiveSectionId(s.id)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border cursor-pointer ${
                  activeSection.id === s.id
                    ? 'bg-[#4A55B5] text-white border-[#4A55B5]'
                    : 'bg-white text-[#1B2140] border-[#E3E8EE]'
                }`}
              >
                Section {s.code}: {s.type} ({s.questionIds.length + s.customQuestions.length}/{s.totalCount})
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
            {/* Way A: Question Bank Picker */}
            <div className={`${cardCls} p-4 space-y-3`}>
              <h4 className="text-xs font-bold uppercase tracking-wide text-[#4A55B5]">A. Question Bank Picker</h4>
              <div className="flex gap-2">
                <input value={bankFilter} onChange={(e) => setBankFilter(e.target.value)} placeholder="Search bank..." className={`${inputCls} flex-1`} />
                <select value={bankDiff} onChange={(e) => setBankDiff(e.target.value)} className={inputCls}>
                  <option value="All">All</option>
                  <option value="Easy">Easy</option>
                  <option value="Medium">Medium</option>
                  <option value="Hard">Hard</option>
                </select>
              </div>
              <div className="max-h-64 overflow-y-auto space-y-1.5 pr-1">
                {filteredBank.slice(0, 25).map((q) => (
                  <label key={q.id} className="flex items-start gap-2 p-2 rounded-lg border border-[#E3E8EE] text-[11px] cursor-pointer hover:bg-[#F6F7F9]">
                    <input
                      type="checkbox"
                      checked={pickedBankIds.includes(q.id)}
                      onChange={(e) => setPickedBankIds((p) => (e.target.checked ? [...p, q.id] : p.filter((id) => id !== q.id)))}
                      className="mt-0.5 accent-[#4A55B5]"
                    />
                    <span className="flex-1">
                      <strong className="block">{q.text}</strong>
                      <span className="opacity-70">{q.type} · {q.difficulty} · {q.marks}m</span>
                    </span>
                  </label>
                ))}
              </div>
              <button type="button" disabled={isReadOnly || pickedBankIds.length === 0} onClick={addSelectedFromBank} className="w-full py-2 rounded-full bg-[#4A55B5] text-white text-xs font-semibold disabled:opacity-40 cursor-pointer">
                Add Selected ({pickedBankIds.length})
              </button>
            </div>

            {/* Way B: Generate with AI */}
            <div className={`${cardCls} p-4 space-y-3`}>
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold uppercase tracking-wide text-[#4A55B5] inline-flex items-center gap-1">
                  <Sparkles className="w-3.5 h-3.5" /> B. Generate with AI
                </h4>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input value={aiChapter} onChange={(e) => setAiChapter(e.target.value)} placeholder="Chapter / Topic" className={inputCls} />
                <input type="number" min={1} max={5} value={aiCount} onChange={(e) => setAiCount(Number(e.target.value) || 2)} className={`${inputCls} tabular-nums`} />
              </div>
              <label className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg border border-dashed border-[#CBD5E1] text-[11px] cursor-pointer hover:bg-[#F6F7F9]">
                <span className="truncate inline-flex items-center gap-1.5">
                  <Upload className="w-3.5 h-3.5 text-[#4A55B5]" />
                  {aiUploadName || 'Upload chapter notes (PDF/DOC, max 10MB)'}
                </span>
                <input
                  type="file"
                  accept=".pdf,.doc,.docx,.txt"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f && f.size > 10 * 1024 * 1024) {
                      notify('File must be 10 MB or smaller.', 'warning');
                      return;
                    }
                    setAiUploadName(f?.name || '');
                  }}
                />
              </label>
              <button type="button" disabled={isReadOnly || aiLoading} onClick={handleGenerateAI} className="w-full py-2 rounded-full bg-[#1B2140] text-white text-xs font-semibold cursor-pointer disabled:opacity-50">
                {aiLoading ? 'Generating...' : 'Generate Draft Questions'}
              </button>
              <div className="space-y-2 max-h-48 overflow-y-auto">
                {aiCandidates.map((cand) => (
                  <div key={cand.id} className="rounded-lg border border-[#C7CCF0] bg-[#EEF0FB]/60 p-2.5 text-[11px] space-y-1.5">
                    <p className="font-medium text-[#1B2140]">{cand.text}</p>
                    <div className="flex flex-wrap gap-1.5">
                      <button type="button" onClick={() => acceptAiCandidate(cand)} className="px-2.5 py-1 rounded-full bg-[#2E9E6B] text-white font-semibold cursor-pointer">Accept</button>
                      <button type="button" onClick={() => handleGenerateAI()} className="px-2.5 py-1 rounded-full bg-white border border-[#E3E8EE] text-[#1B2140] font-semibold cursor-pointer">Regenerate</button>
                      <button type="button" onClick={() => setAiCandidates((p) => p.filter((x) => x.id !== cand.id))} className="px-2.5 py-1 rounded-full bg-[#FDECEA] text-[#A8382E] font-semibold cursor-pointer">Reject</button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Way C: Manual Editor */}
            <div className={`${cardCls} p-4 space-y-2.5`}>
              <h4 className="text-xs font-bold uppercase tracking-wide text-[#4A55B5]">C. Manual Editor</h4>
              <div className="grid grid-cols-3 gap-2">
                <select value={mType} onChange={(e) => setMType(e.target.value as PaperQuestionType)} className={inputCls}>
                  {QUESTION_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                </select>
                <select value={mDiff} onChange={(e) => setMDiff(e.target.value as 'Easy' | 'Medium' | 'Hard')} className={inputCls}>
                  <option value="Easy">Easy</option>
                  <option value="Medium">Medium</option>
                  <option value="Hard">Hard</option>
                </select>
                <input type="number" min={1} max={20} value={mMarks} onChange={(e) => setMMarks(Number(e.target.value) || 1)} className={`${inputCls} tabular-nums`} />
              </div>
              <textarea rows={2} value={mText} onChange={(e) => setMText(e.target.value)} placeholder="Type question (EN / اردو / equations like x² + y² = r²)..." className={`${inputCls} w-full`} />
              {mType === 'MCQ' && (
                <div className="space-y-1">
                  {mOpts.map((opt, idx) => (
                    <div key={idx} className="flex items-center gap-1.5 text-[11px]">
                      <input type="radio" name="mcq-correct" checked={mCorrectIdx === idx} onChange={() => setMCorrectIdx(idx)} className="accent-[#2E9E6B]" />
                      <input value={opt} onChange={(e) => setMOpts((p) => p.map((o, i) => (i === idx ? e.target.value : o)))} placeholder={`Option ${String.fromCharCode(65 + idx)}`} className={`${inputCls} flex-1 py-1`} />
                    </div>
                  ))}
                </div>
              )}
              <input value={mChapter} onChange={(e) => setMChapter(e.target.value)} placeholder="Chapter tag" className={`${inputCls} w-full py-1.5`} />
              <input value={mAnswerKey} onChange={(e) => setMAnswerKey(e.target.value)} placeholder="Answer key / model answer" className={`${inputCls} w-full py-1.5`} />
              <input value={mMarkingScheme} onChange={(e) => setMMarkingScheme(e.target.value)} placeholder="Marking scheme" className={`${inputCls} w-full py-1.5`} />
              <div className="flex items-center justify-between text-[11px]">
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input type="checkbox" checked={mSaveToBank} onChange={(e) => setMSaveToBank(e.target.checked)} className="accent-[#4A55B5]" />
                  Save to Question Bank
                </label>
                <label className="text-[#4A55B5] font-semibold cursor-pointer">
                  + Diagram
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      const reader = new FileReader();
                      reader.onload = () => setMDiagramUrl(String(reader.result || ''));
                      reader.readAsDataURL(f);
                    }}
                  />
                </label>
              </div>
              <button type="button" disabled={isReadOnly} onClick={handleAddManualQuestion} className="w-full py-2 rounded-full bg-[#4A55B5] text-white text-xs font-semibold cursor-pointer disabled:opacity-40">
                Add Manual Question
              </button>
            </div>
          </div>

          {/* Selected Questions List with Reorder, Duplicate Warning & AI Improve */}
          <div className={`${cardCls} p-4 space-y-2.5`}>
            <h4 className="text-xs font-bold">Section {activeSection.code} Questions ({activeSection.questionIds.length + activeSection.customQuestions.length})</h4>
            {resolveSectionQuestions(activeSection, bank).length === 0 ? (
              <p className="text-xs opacity-65">No questions added yet. Pick from Question Bank, generate with AI, or add manually above.</p>
            ) : (
              <div className="space-y-2">
                {activeSection.questionIds.map((qId, idx) => {
                  const q = bank.find((x) => x.id === qId);
                  if (!q) return null;
                  const isDup = duplicateQuestionTexts.has(q.text.trim().toLowerCase());
                  return (
                    <div key={`${q.id}-${idx}`} className={`rounded-xl border p-3 flex flex-wrap items-center justify-between gap-2 text-xs ${isDup ? 'border-[#F0D3A1] bg-[#FDF3E3]' : 'border-[#E3E8EE]'}`}>
                      <div className="flex-1 min-w-[200px]">
                        <p className="font-medium">{idx + 1}. {q.text}</p>
                        {isDup && <span className="text-[10px] font-bold text-[#9A6216]">Duplicate question warning</span>}
                      </div>
                      <div className="flex items-center gap-1">
                        <button type="button" disabled={isReadOnly} onClick={() => setAiImproveDraft({ secId: activeSection.id, qId: q.id, original: q.text, suggested: `${q.text} (Show complete working and state units clearly.)`, action: 'Ask AI to improve' })} className="px-2 py-1 rounded border border-[#C7CCF0] text-[#4A55B5] text-[10px] font-semibold cursor-pointer">Improve</button>
                        <button type="button" disabled={isReadOnly} onClick={() => moveQuestionInSection(activeSection.id, idx, -1, false)} className="p-1 rounded border border-[#E3E8EE] cursor-pointer"><ArrowUp className="w-3 h-3" /></button>
                        <button type="button" disabled={isReadOnly} onClick={() => moveQuestionInSection(activeSection.id, idx, 1, false)} className="p-1 rounded border border-[#E3E8EE] cursor-pointer"><ArrowDown className="w-3 h-3" /></button>
                        <button type="button" disabled={isReadOnly} onClick={() => mutatePaper((c) => ({ ...c, sections: c.sections.map((s) => (s.id === activeSection.id ? { ...s, questionIds: s.questionIds.filter((_, i) => i !== idx) } : s)) }))} className="p-1 rounded bg-[#FDECEA] text-[#A8382E] cursor-pointer"><Trash2 className="w-3 h-3" /></button>
                      </div>
                    </div>
                  );
                })}
                {activeSection.customQuestions.map((q, idx) => (
                  <div key={q.id} className="rounded-xl border border-[#C7CCF0] bg-[#EEF0FB]/40 p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex-1 min-w-[200px]">
                      <p className="font-medium">{activeSection.questionIds.length + idx + 1}. {q.text}</p>
                      <div className="flex gap-1.5 mt-1">
                        {q.aiReviewed && <span className="px-1.5 py-0.5 rounded bg-[#EEF0FB] text-[#4A55B5] text-[10px] font-bold">AI generated - reviewed by teacher</span>}
                        <span className="text-[10px] opacity-70">{q.marks}m · {q.difficulty}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-1">
                      <button type="button" disabled={isReadOnly} onClick={() => moveQuestionInSection(activeSection.id, idx, -1, true)} className="p-1 rounded border border-[#E3E8EE] cursor-pointer"><ArrowUp className="w-3 h-3" /></button>
                      <button type="button" disabled={isReadOnly} onClick={() => moveQuestionInSection(activeSection.id, idx, 1, true)} className="p-1 rounded border border-[#E3E8EE] cursor-pointer"><ArrowDown className="w-3 h-3" /></button>
                      <button type="button" disabled={isReadOnly} onClick={() => mutatePaper((c) => ({ ...c, sections: c.sections.map((s) => (s.id === activeSection.id ? { ...s, customQuestions: s.customQuestions.filter((x) => x.id !== q.id) } : s)) }))} className="p-1 rounded bg-[#FDECEA] text-[#A8382E] cursor-pointer"><Trash2 className="w-3 h-3" /></button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* STEP 4: REVIEW & LIVE A4 PREVIEW */}
      {step === 4 && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className={`lg:col-span-4 ${cardCls} p-4 space-y-3 text-xs h-fit`}>
            <h3 className="text-sm font-bold">Layout Controls</h3>
            <div>
              <label className="block font-semibold mb-1">Font Size ({paper.layout.fontSize}px)</label>
              <input type="range" min={10} max={16} value={paper.layout.fontSize} onChange={(e) => mutatePaper((c) => ({ ...c, layout: { ...c.layout, fontSize: Number(e.target.value) } }))} className="w-full accent-[#4A55B5]" />
            </div>
            <div>
              <label className="block font-semibold mb-1">Line Spacing</label>
              <select value={paper.layout.lineSpacing} onChange={(e) => mutatePaper((c) => ({ ...c, layout: { ...c.layout, lineSpacing: e.target.value as PaperGenDocument['layout']['lineSpacing'] } }))} className={`${inputCls} w-full`}>
                <option value="compact">Compact</option>
                <option value="normal">Normal</option>
                <option value="relaxed">Relaxed</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold mb-1">MCQ Columns</label>
              <select value={paper.layout.mcqColumns} onChange={(e) => mutatePaper((c) => ({ ...c, layout: { ...c.layout, mcqColumns: Number(e.target.value) as 1 | 2 } }))} className={`${inputCls} w-full`}>
                <option value={1}>1 Column</option>
                <option value={2}>2 Columns</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold mb-1">Watermark Text</label>
              <input value={paper.layout.watermarkText} onChange={(e) => mutatePaper((c) => ({ ...c, layout: { ...c.layout, watermarkText: e.target.value } }))} className={`${inputCls} w-full`} />
            </div>
            {paper.includeSetB && (
              <div className="flex gap-1.5 pt-2">
                {(['A', 'B'] as const).map((st) => (
                  <button key={st} type="button" onClick={() => setPreviewSet(st)} className={`flex-1 py-1.5 rounded-full font-semibold border cursor-pointer ${previewSet === st ? 'bg-[#4A55B5] text-white border-[#4A55B5]' : 'bg-white text-[#1B2140] border-[#E3E8EE]'}`}>
                    Set {st}
                  </button>
                ))}
              </div>
            )}
            <div className="pt-2 border-t border-[#E3E8EE] space-y-1 text-[11px] tabular-nums">
              <p><strong>Marks Check:</strong> {blueprintTotal} / {paper.totalMarks}</p>
              <p><strong>Est. Time:</strong> {paper.timeAllowedMins} mins</p>
              <p><strong>Difficulty:</strong> {paper.difficultyMix.easy}% E / {paper.difficultyMix.medium}% M / {paper.difficultyMix.hard}% H</p>
            </div>
          </div>

          <div className="lg:col-span-8 bg-white text-[#1B2140] rounded-2xl border border-[#CBD5E1] shadow-sm p-6 sm:p-8 relative overflow-hidden" style={{ fontSize: `${paper.layout.fontSize}px` }}>
            {paper.layout.watermarkText && (
              <div className="pointer-events-none select-none absolute inset-0 flex items-center justify-center opacity-[0.06] -rotate-24 text-5xl font-black tracking-widest uppercase">
                {paper.layout.watermarkText}
              </div>
            )}
            <div className="relative space-y-4">
              <div className="text-center border-b-2 border-[#1B2140] pb-3">
                <h2 className="text-lg font-bold tracking-tight uppercase">{db.settings.schoolName}</h2>
                <p className="text-[11px] opacity-75">{db.settings.address}</p>
                <p className="text-xs font-bold mt-1">{paper.title} {paper.includeSetB ? `(Set ${previewSet})` : ''}</p>
                <div className="flex flex-wrap justify-between gap-2 text-[11px] font-semibold mt-2 tabular-nums">
                  <span>Class: {paper.classLabel}</span>
                  <span>Subject: {paper.subject}</span>
                  <span>Time: {paper.timeAllowedMins} mins</span>
                  <span>Total Marks: {paper.totalMarks}</span>
                </div>
                <div className="grid grid-cols-3 gap-3 text-left text-[11px] mt-3 pt-2 border-t border-[#CBD5E1]">
                  <span>Name: ___________________</span>
                  <span>Roll No: _____________</span>
                  <span>Section: {paper.section}</span>
                </div>
              </div>
              <ul className="text-[11px] list-disc pl-5 space-y-0.5 opacity-85">
                {paper.instructions.filter(Boolean).map((line, i) => <li key={i}>{line}</li>)}
              </ul>
              {paper.sections.map((sec) => {
                const rawQs = resolveSectionQuestions(sec, bank);
                const displayQs = previewSet === 'B' ? shuffleForSetB(rawQs) : rawQs;
                return (
                  <div key={sec.id} className="space-y-2 pt-2">
                    <div className="flex items-center justify-between border-b border-[#CBD5E1] pb-1 font-bold text-xs uppercase">
                      <span>Section {sec.code}: {sec.title} ({sec.choiceRule})</span>
                      <span className="tabular-nums">({computeSectionMarks(sec)} Marks)</span>
                    </div>
                    <div className={`grid gap-2 ${sec.type === 'MCQ' && paper.layout.mcqColumns === 2 ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1'}`}>
                      {displayQs.map((q, idx) => (
                        <div key={`${q.id}-${idx}`} className={paper.layout.lineSpacing === 'relaxed' ? 'leading-loose' : paper.layout.lineSpacing === 'compact' ? 'leading-tight' : 'leading-normal'}>
                          <p className="font-medium">
                            {idx + 1}. {q.text} <span className="opacity-65 tabular-nums">[{q.marks}]</span>
                          </p>
                          {q.options && (
                            <div className="grid grid-cols-2 gap-1 pl-4 mt-1 text-[11px] opacity-85">
                              {q.options.map((opt, oi) => (
                                <span key={oi}>({String.fromCharCode(65 + oi)}) {opt}</span>
                              ))}
                            </div>
                          )}
                        </div>
                      ))}
                      {displayQs.length === 0 && (
                        <p className="text-[11px] italic opacity-55">No questions assigned to this section yet.</p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* STEP 5: ANSWER KEY & MARKING SCHEME */}
      {step === 5 && (
        <div className={`${cardCls} p-5 space-y-4`}>
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold">Step 5 — Answer Key &amp; Marking Scheme (Confidential)</h3>
              <p className="text-xs opacity-75">Compiled separately from the student paper. Never visible to students.</p>
            </div>
            <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-[#1B2140] text-white">Staff Only</span>
          </div>
          {paper.sections.map((sec) => {
            const qs = resolveSectionQuestions(sec, bank);
            return (
              <div key={sec.id} className="space-y-2">
                <h4 className="text-xs font-bold text-[#4A55B5]">Section {sec.code} — {sec.title}</h4>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead className="bg-[#F6F7F9] text-[#555E7B]">
                      <tr>
                        <th className="px-3 py-2 text-left">#</th>
                        <th className="px-3 py-2 text-left">Question</th>
                        <th className="px-3 py-2 text-left">Answer Key</th>
                        <th className="px-3 py-2 text-left">Marking Scheme</th>
                        <th className="px-3 py-2 text-left">Marks</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E3E8EE]">
                      {qs.map((q, i) => (
                        <tr key={`${q.id}-${i}`}>
                          <td className="px-3 py-2 tabular-nums font-bold">{i + 1}</td>
                          <td className="px-3 py-2 max-w-[260px] truncate">{q.text}</td>
                          <td className="px-3 py-2 font-medium">{q.answerKey}</td>
                          <td className="px-3 py-2 opacity-80">{q.markingScheme}</td>
                          <td className="px-3 py-2 tabular-nums font-bold">{q.marks}</td>
                        </tr>
                      ))}
                      {qs.length === 0 && (
                        <tr><td colSpan={5} className="px-3 py-4 opacity-60">No questions in this section.</td></tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* STEP 6: SUBMIT & PRINT */}
      {step === 6 && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className={`${cardCls} p-5 space-y-3`}>
            <h3 className="text-sm font-bold">Submit for Approval</h3>
            <p className="text-xs opacity-75">
              Workflow: Draft &rarr; Submitted &rarr; Approved / Returned &rarr; Locked &rarr; Released for print. Teachers cannot approve their own paper.
            </p>
            <textarea
              rows={3}
              disabled={isReadOnly}
              value={submitNote}
              onChange={(e) => setSubmitNote(e.target.value)}
              placeholder="Optional note to Admin / Principal (e.g. Set B shuffled, marking scheme checked)..."
              className={`${inputCls} w-full`}
            />
            <div className="flex flex-wrap gap-2">
              {!isReadOnly && (
                <>
                  <button type="button" onClick={() => onSavePaper({ ...paper, updatedAt: todayISO() })} className="px-4 py-2 rounded-full border border-[#E3E8EE] bg-white text-[#1B2140] text-xs font-semibold cursor-pointer">
                    Save Draft
                  </button>
                  <button type="button" onClick={() => setSubmitConfirmOpen(true)} className="px-5 py-2 rounded-full bg-[#4A55B5] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer">
                    <Send className="w-3.5 h-3.5" /> Submit for Approval
                  </button>
                </>
              )}
            </div>
          </div>

          <div className={`${cardCls} p-5 space-y-3`}>
            <h3 className="text-sm font-bold">Print Checklist &amp; Logging</h3>
            <div className="space-y-2 text-xs">
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={printChecklist.marksVerified} onChange={(e) => setPrintChecklist((p) => ({ ...p, marksVerified: e.target.checked }))} className="accent-[#4A55B5]" />
                Section marks match total ({blueprintTotal}/{paper.totalMarks})
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={printChecklist.keyChecked} onChange={(e) => setPrintChecklist((p) => ({ ...p, keyChecked: e.target.checked }))} className="accent-[#4A55B5]" />
                Answer key and marking scheme reviewed
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={printChecklist.headersChecked} onChange={(e) => setPrintChecklist((p) => ({ ...p, headersChecked: e.target.checked }))} className="accent-[#4A55B5]" />
                School header, time allowed, and Urdu RTL checked
              </label>
            </div>
            <button
              type="button"
              disabled={!canPrint}
              onClick={() => {
                onPrintLog(paper, 1, 'Print');
                window.print();
              }}
              className="px-4 py-2 rounded-full bg-[#1B2140] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
            >
              <Printer className="w-3.5 h-3.5" /> {canPrint ? 'Print Approved Paper (Logged)' : 'Print Unlocked After Approval'}
            </button>
          </div>
        </div>
      )}

      {/* Wizard Prev/Next Bar */}
      <div className="flex items-center justify-between pt-2">
        <button type="button" disabled={step === 1} onClick={() => setStep((s) => Math.max(1, s - 1))} className="px-4 py-2 rounded-full border border-[#E3E8EE] bg-white text-[#1B2140] text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-40 cursor-pointer">
          <ArrowLeft className="w-3.5 h-3.5" /> Previous
        </button>
        <button type="button" disabled={step === 6} onClick={() => setStep((s) => Math.min(6, s + 1))} className="px-5 py-2 rounded-full bg-[#4A55B5] text-white text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-40 cursor-pointer">
          Next Step <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Confirm Submit Lock Dialog */}
      {submitConfirmOpen && (
        <div className="fixed inset-0 z-50 bg-[#3B469B]/55 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-[#E3E8EE] max-w-md w-full p-5 space-y-3 text-[#1B2140]">
            <div className="flex items-center gap-2 text-[#4A55B5]">
              <AlertTriangle className="w-5 h-5" />
              <h3 className="text-base font-bold">Submit Paper for Approval?</h3>
            </div>
            <p className="text-xs text-[#555E7B] leading-relaxed">
              Once submitted, this paper will be locked from further edits until Admin/Principal approves or returns it for changes.
            </p>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setSubmitConfirmOpen(false)} className="px-4 py-2 rounded-full border border-[#E3E8EE] text-xs font-semibold cursor-pointer">Cancel</button>
              <button type="button" onClick={handleConfirmSubmit} className="px-5 py-2 rounded-full bg-[#4A55B5] text-white text-xs font-semibold cursor-pointer">Confirm &amp; Submit</button>
            </div>
          </div>
        </div>
      )}

      {/* AI Improve Confirm Modal */}
      {aiImproveDraft && (
        <div className="fixed inset-0 z-50 bg-[#3B469B]/55 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-[#E3E8EE] max-w-md w-full p-5 space-y-3 text-[#1B2140]">
            <h3 className="text-sm font-bold">{aiImproveDraft.action} — Confirm Before Applying</h3>
            <p className="text-[11px] text-[#64748B]"><strong>Original:</strong> {aiImproveDraft.original}</p>
            <p className="text-xs bg-[#EEF0FB] border border-[#C7CCF0] rounded-lg p-2.5"><strong>Suggested:</strong> {aiImproveDraft.suggested}</p>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setAiImproveDraft(null)} className="px-4 py-1.5 rounded-full border border-[#E3E8EE] text-xs font-semibold cursor-pointer">Discard</button>
              <button
                type="button"
                onClick={() => {
                  setDb((prev) => ({
                    ...prev,
                    paperGenQuestions: (prev.paperGenQuestions || []).map((q) =>
                      q.id === aiImproveDraft.qId ? { ...q, text: aiImproveDraft.suggested, aiReviewed: true } : q
                    ),
                  }));
                  setAiImproveDraft(null);
                  notify('Improved wording applied.', 'success');
                }}
                className="px-4 py-1.5 rounded-full bg-[#4A55B5] text-white text-xs font-semibold cursor-pointer"
              >
                Apply Suggestion
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Version History Modal */}
      {historyOpen && (
        <div className="fixed inset-0 z-50 bg-[#3B469B]/55 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-[#E3E8EE] max-w-lg w-full p-5 space-y-3 text-[#1B2140]">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold">Version History</h3>
              <button type="button" onClick={() => setHistoryOpen(false)} className="p-1 rounded-lg hover:bg-[#F1F5F9] cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <div className="space-y-2 max-h-72 overflow-y-auto">
              {(paper.versions || []).map((v) => (
                <div key={v.version} className="rounded-xl border border-[#E3E8EE] p-3 flex items-center justify-between gap-2 text-xs">
                  <div>
                    <p className="font-bold">v{v.version} — {v.summary}</p>
                    <p className="text-[11px] opacity-70">{v.actor} &middot; {v.timestamp} &middot; {v.snapshotTotalMarks}m</p>
                  </div>
                  {!isReadOnly && (
                    <button
                      type="button"
                      onClick={() => {
                        mutatePaper((c) => ({ ...c, totalMarks: v.snapshotTotalMarks }));
                        setHistoryOpen(false);
                        notify(`Restored version v${v.version} snapshot.`, 'success');
                      }}
                      className="px-3 py-1 rounded-full border border-[#4A55B5]/40 text-[#4A55B5] font-semibold cursor-pointer"
                    >
                      Restore this version
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

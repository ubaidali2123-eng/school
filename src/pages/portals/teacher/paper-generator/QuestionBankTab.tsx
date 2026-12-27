import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Edit3,
  Plus,
  RotateCcw,
  Search,
  Tag,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  PaperGenBankQuestion,
  PaperQuestionType,
  SchoolDatabase,
  Teacher,
} from '../../../../types/school';
import { QUESTION_TYPES } from './helpers';

export const QuestionBankTab: React.FC<{
  db: SchoolDatabase;
  setDb: React.Dispatch<React.SetStateAction<SchoolDatabase>>;
  teacher: Teacher;
  myClassIds: Set<string>;
  darkMode: boolean;
  notify: (msg: string, tone?: 'success' | 'info' | 'warning' | 'danger') => void;
}> = ({ db, setDb, teacher, myClassIds, darkMode, notify }) => {
  const [search, setSearch] = useState('');
  const [subjectFilter, setSubjectFilter] = useState('All');
  const [chapterFilter, setChapterFilter] = useState('All');
  const [typeFilter, setTypeFilter] = useState('All');
  const [diffFilter, setDiffFilter] = useState('All');
  const [sourceFilter, setSourceFilter] = useState('All');
  const [showDeletedUndo, setShowDeletedUndo] = useState<PaperGenBankQuestion | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkTag, setBulkTag] = useState('');
  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkText, setBulkText] = useState('');
  const [editing, setEditing] = useState<PaperGenBankQuestion | null>(null);

  const visibleBank = useMemo(() => {
    return (db.paperGenQuestions || []).filter(
      (q) => !q.deleted && (q.ownerTeacherId === teacher.id || q.source !== 'Own Bank' || myClassIds.has(q.classId))
    );
  }, [db.paperGenQuestions, teacher.id, myClassIds]);

  const subjects = useMemo(() => Array.from(new Set(visibleBank.map((q) => q.subject))), [visibleBank]);
  const chapters = useMemo(
    () =>
      Array.from(
        new Set(visibleBank.filter((q) => subjectFilter === 'All' || q.subject === subjectFilter).map((q) => q.chapter))
      ),
    [visibleBank, subjectFilter]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return visibleBank.filter((item) => {
      if (subjectFilter !== 'All' && item.subject !== subjectFilter) return false;
      if (chapterFilter !== 'All' && item.chapter !== chapterFilter) return false;
      if (typeFilter !== 'All' && item.type !== typeFilter) return false;
      if (diffFilter !== 'All' && item.difficulty !== diffFilter) return false;
      if (sourceFilter !== 'All' && item.source !== sourceFilter) return false;
      if (q && !`${item.text} ${item.chapter} ${item.topic} ${item.subject}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [visibleBank, search, subjectFilter, chapterFilter, typeFilter, diffFilter, sourceFilter]);

  const softDelete = (item: PaperGenBankQuestion) => {
    setDb((prev) => ({
      ...prev,
      paperGenQuestions: (prev.paperGenQuestions || []).map((q) =>
        q.id === item.id ? { ...q, deleted: true } : q
      ),
    }));
    setShowDeletedUndo(item);
    notify('Question moved to recycle bin. Click Undo to restore.', 'warning');
  };

  const undoDelete = () => {
    if (!showDeletedUndo) return;
    setDb((prev) => ({
      ...prev,
      paperGenQuestions: (prev.paperGenQuestions || []).map((q) =>
        q.id === showDeletedUndo.id ? { ...q, deleted: false } : q
      ),
    }));
    setShowDeletedUndo(null);
    notify('Question restored.', 'success');
  };

  const applyBulkTag = () => {
    const tag = bulkTag.trim();
    if (!tag || selectedIds.length === 0) return;
    const setIds = new Set(selectedIds);
    setDb((prev) => ({
      ...prev,
      paperGenQuestions: (prev.paperGenQuestions || []).map((q) =>
        setIds.has(q.id) ? { ...q, topic: tag } : q
      ),
    }));
    setSelectedIds([]);
    setBulkTag('');
    notify(`Updated topic tag on ${setIds.size} question(s).`, 'success');
  };

  const handleBulkImport = () => {
    const lines = bulkText
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length === 0) return;
    const defaultClassId = db.classes[0]?.id || 'cls-8';
    const created: PaperGenBankQuestion[] = lines.map((line, i) => ({
      id: `qb-imp-${Date.now()}-${i}`,
      classId: defaultClassId,
      subject: subjectFilter === 'All' ? 'Mathematics' : subjectFilter,
      chapter: chapterFilter === 'All' ? 'Chapter 1: Operations on Sets' : chapterFilter,
      topic: 'Imported Topic',
      type: 'Short',
      difficulty: 'Medium',
      bloom: 'Understanding',
      marks: 3,
      language: 'English',
      text: line,
      answerKey: 'Model answer pending teacher verification.',
      markingScheme: '1 mark method, 2 marks correct final answer.',
      source: 'Own Bank',
      usedCount: 0,
      ownerTeacherId: teacher.id,
    }));
    setDb((prev) => ({
      ...prev,
      paperGenQuestions: [...created, ...(prev.paperGenQuestions || [])],
    }));
    setBulkText('');
    setBulkOpen(false);
    notify(`Imported ${created.length} question(s) into Question Bank.`, 'success');
  };

  const saveQuestion = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setDb((prev) => {
      const list = prev.paperGenQuestions || [];
      const exists = list.some((q) => q.id === editing.id);
      return {
        ...prev,
        paperGenQuestions: exists ? list.map((q) => (q.id === editing.id ? editing : q)) : [editing, ...list],
      };
    });
    setEditing(null);
    notify('Question saved to Question Bank.', 'success');
  };

  const startNew = () => {
    setEditing({
      id: `qb-new-${Date.now()}`,
      classId: db.classes.find((c) => myClassIds.has(c.id))?.id || db.classes[0]?.id || 'cls-8',
      subject: subjects[0] || 'Mathematics',
      chapter: chapters[0] || 'Chapter 1',
      topic: 'Core Concept',
      type: 'Short',
      difficulty: 'Medium',
      bloom: 'Understanding',
      marks: 3,
      language: 'English',
      text: '',
      answerKey: '',
      markingScheme: '',
      source: 'Own Bank',
      usedCount: 0,
      ownerTeacherId: teacher.id,
    });
  };

  const cardCls = darkMode
    ? 'bg-[#132645] border border-[#243B5E] text-white rounded-[14px]'
    : 'bg-white border border-[#E3E8EE] text-[#1B2140] rounded-[14px]';

  return (
    <div className="space-y-4">
      {showDeletedUndo && (
        <div className="rounded-xl border border-[#F0D3A1] bg-[#FDF3E3] px-4 py-2.5 flex items-center justify-between gap-2 text-xs text-[#7C4D0E]">
          <span>Deleted &ldquo;{showDeletedUndo.text.slice(0, 60)}...&rdquo;</span>
          <button
            type="button"
            onClick={undoDelete}
            className="px-3 py-1 rounded-full bg-[#1B2140] text-white font-semibold inline-flex items-center gap-1 cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" /> Undo
          </button>
        </div>
      )}

      <div className={`${cardCls} p-4 space-y-3`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="relative flex-1 min-w-[200px] max-w-sm">
            <Search className="w-3.5 h-3.5 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search questions, chapters, topics..."
              className={`w-full pl-8 pr-3 py-2 text-xs rounded-lg border ${
                darkMode ? 'bg-[#0F203B] border-[#243B5E] text-white' : 'bg-[#F6F7F9] border-[#E3E8EE]'
              }`}
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setBulkOpen(true)}
              className="px-3.5 py-2 rounded-full border border-[#E3E8EE] bg-white text-[#1B2140] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" /> Bulk Import
            </button>
            <button
              type="button"
              onClick={startNew}
              className="px-4 py-2 rounded-full bg-[#4A55B5] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Add Question
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-xs">
          <select value={subjectFilter} onChange={(e) => setSubjectFilter(e.target.value)} className={`px-2.5 py-1.5 rounded-lg border ${darkMode ? 'bg-[#0F203B] border-[#243B5E]' : 'bg-white border-[#E3E8EE]'}`}>
            <option value="All">All Subjects</option>
            {subjects.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
          <select value={chapterFilter} onChange={(e) => setChapterFilter(e.target.value)} className={`px-2.5 py-1.5 rounded-lg border ${darkMode ? 'bg-[#0F203B] border-[#243B5E]' : 'bg-white border-[#E3E8EE]'}`}>
            <option value="All">All Chapters</option>
            {chapters.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} className={`px-2.5 py-1.5 rounded-lg border ${darkMode ? 'bg-[#0F203B] border-[#243B5E]' : 'bg-white border-[#E3E8EE]'}`}>
            <option value="All">All Types</option>
            {QUESTION_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
          <select value={diffFilter} onChange={(e) => setDiffFilter(e.target.value)} className={`px-2.5 py-1.5 rounded-lg border ${darkMode ? 'bg-[#0F203B] border-[#243B5E]' : 'bg-white border-[#E3E8EE]'}`}>
            <option value="All">All Difficulty</option>
            <option value="Easy">Easy</option>
            <option value="Medium">Medium</option>
            <option value="Hard">Hard</option>
          </select>
          <select value={sourceFilter} onChange={(e) => setSourceFilter(e.target.value)} className={`px-2.5 py-1.5 rounded-lg border ${darkMode ? 'bg-[#0F203B] border-[#243B5E]' : 'bg-white border-[#E3E8EE]'}`}>
            <option value="All">All Sources</option>
            <option value="Own Bank">Own Bank</option>
            <option value="Admin Shared">Admin Shared</option>
            <option value="Past Paper">Past Paper</option>
          </select>
        </div>

        {selectedIds.length > 0 && (
          <div className="rounded-lg bg-[#EEF0FB] border border-[#C7CCF0] px-3 py-2 flex flex-wrap items-center gap-2 text-xs text-[#1B2140]">
            <Tag className="w-3.5 h-3.5 text-[#4A55B5]" />
            <span className="font-semibold">{selectedIds.length} selected</span>
            <input
              type="text"
              value={bulkTag}
              onChange={(e) => setBulkTag(e.target.value)}
              placeholder="New topic tag..."
              className="px-2.5 py-1 rounded-md border border-[#C7CCF0] bg-white text-xs"
            />
            <button
              type="button"
              onClick={applyBulkTag}
              className="px-3 py-1 rounded-md bg-[#4A55B5] text-white font-semibold cursor-pointer"
            >
              Bulk Tag
            </button>
          </div>
        )}
      </div>

      <div className={`${cardCls} overflow-hidden`}>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className={darkMode ? 'bg-[#0F203B] text-[#94A3B8]' : 'bg-[#F6F7F9] text-[#555E7B]'}>
              <tr>
                <th className="w-8 px-3 py-3 text-left">
                  <input
                    type="checkbox"
                    checked={filtered.length > 0 && selectedIds.length === filtered.length}
                    onChange={(e) => setSelectedIds(e.target.checked ? filtered.map((f) => f.id) : [])}
                    className="accent-[#4A55B5]"
                  />
                </th>
                <th className="px-3 py-3 text-left font-semibold">Question</th>
                <th className="px-3 py-3 text-left font-semibold">Subject / Chapter</th>
                <th className="px-3 py-3 text-left font-semibold">Type / Diff</th>
                <th className="px-3 py-3 text-left font-semibold">Marks</th>
                <th className="px-3 py-3 text-left font-semibold">Used in</th>
                <th className="px-3 py-3 text-right font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E3E8EE]/60">
              {filtered.slice(0, 40).map((q) => (
                <tr key={q.id} className="hover:bg-[#F6F7F9]/50">
                  <td className="px-3 py-2.5 align-top">
                    <input
                      type="checkbox"
                      checked={selectedIds.includes(q.id)}
                      onChange={(e) =>
                        setSelectedIds((prev) =>
                          e.target.checked ? [...prev, q.id] : prev.filter((id) => id !== q.id)
                        )
                      }
                      className="accent-[#4A55B5]"
                    />
                  </td>
                  <td className="px-3 py-2.5 max-w-[360px]">
                    <p className="font-medium leading-snug">{q.text}</p>
                    <div className="flex flex-wrap gap-1.5 mt-1">
                      <span className="px-1.5 py-0.5 rounded bg-[#F1F5F9] text-[#4B5875] text-[10px] font-semibold">
                        {q.source}
                      </span>
                      {q.reviewedByHOD && (
                        <span className="px-1.5 py-0.5 rounded bg-[#E6F6EE] text-[#1E754E] text-[10px] font-bold inline-flex items-center gap-0.5">
                          <CheckCircle2 className="w-2.5 h-2.5" /> Reviewed by HOD
                        </span>
                      )}
                      {q.aiReviewed && (
                        <span className="px-1.5 py-0.5 rounded bg-[#EEF0FB] text-[#4A55B5] text-[10px] font-bold">
                          AI generated - reviewed by teacher
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-3 py-2.5 align-top">
                    <p className="font-semibold">{q.subject}</p>
                    <p className="text-[11px] opacity-70">{q.chapter}</p>
                  </td>
                  <td className="px-3 py-2.5 align-top">
                    <p className="font-semibold">{q.type}</p>
                    <p className="text-[11px] opacity-70">{q.difficulty} · {q.bloom}</p>
                  </td>
                  <td className="px-3 py-2.5 align-top tabular-nums font-bold">{q.marks}</td>
                  <td className="px-3 py-2.5 align-top tabular-nums">
                    <p className="font-semibold">{q.usedCount} paper(s)</p>
                    <p className="text-[10px] opacity-65">{q.lastUsedDate || 'Never used'}</p>
                  </td>
                  <td className="px-3 py-2.5 align-top text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => setEditing(q)}
                      className="p-1.5 rounded-lg border border-[#E3E8EE] bg-white text-[#1B2140] mr-1 cursor-pointer"
                      title="Edit"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => softDelete(q)}
                      className="p-1.5 rounded-lg border border-[#F2C0BB] bg-[#FDECEA] text-[#A8382E] cursor-pointer"
                      title="Delete"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center opacity-70">
                    No questions match your current filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <div className="px-4 py-2.5 border-t border-[#E3E8EE]/60 text-[11px] opacity-75 flex justify-between">
          <span>Showing {Math.min(40, filtered.length)} of {filtered.length} questions</span>
          <span>Total Bank Size: {visibleBank.length}</span>
        </div>
      </div>

      {/* Add/Edit Modal */}
      {editing && (
        <div className="fixed inset-0 z-50 bg-[#3B469B]/55 flex items-center justify-center p-4">
          <form onSubmit={saveQuestion} className="bg-white rounded-2xl border border-[#E3E8EE] w-full max-w-xl p-5 space-y-3 text-[#1B2140] max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold">Question Editor</h3>
              <button type="button" onClick={() => setEditing(null)} className="p-1 rounded-lg hover:bg-[#F1F5F9] cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
              <input value={editing.subject} onChange={(e) => setEditing({ ...editing, subject: e.target.value })} placeholder="Subject" className="px-2.5 py-2 rounded-lg border border-[#E3E8EE]" />
              <input value={editing.chapter} onChange={(e) => setEditing({ ...editing, chapter: e.target.value })} placeholder="Chapter" className="px-2.5 py-2 rounded-lg border border-[#E3E8EE]" />
              <input value={editing.topic} onChange={(e) => setEditing({ ...editing, topic: e.target.value })} placeholder="Topic" className="px-2.5 py-2 rounded-lg border border-[#E3E8EE]" />
              <select value={editing.type} onChange={(e) => setEditing({ ...editing, type: e.target.value as PaperQuestionType })} className="px-2.5 py-2 rounded-lg border border-[#E3E8EE]">
                {QUESTION_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
              <select value={editing.difficulty} onChange={(e) => setEditing({ ...editing, difficulty: e.target.value as PaperGenBankQuestion['difficulty'] })} className="px-2.5 py-2 rounded-lg border border-[#E3E8EE]">
                <option value="Easy">Easy</option>
                <option value="Medium">Medium</option>
                <option value="Hard">Hard</option>
              </select>
              <input type="number" min={1} max={20} value={editing.marks} onChange={(e) => setEditing({ ...editing, marks: Number(e.target.value) || 1 })} className="px-2.5 py-2 rounded-lg border border-[#E3E8EE] tabular-nums" />
            </div>
            <textarea required rows={3} value={editing.text} onChange={(e) => setEditing({ ...editing, text: e.target.value })} placeholder="Question text (English or Urdu)..." className="w-full px-3 py-2 text-xs rounded-lg border border-[#E3E8EE]" />
            <input value={editing.answerKey} onChange={(e) => setEditing({ ...editing, answerKey: e.target.value })} placeholder="Answer key / expected solution" className="w-full px-3 py-2 text-xs rounded-lg border border-[#E3E8EE]" />
            <input value={editing.markingScheme} onChange={(e) => setEditing({ ...editing, markingScheme: e.target.value })} placeholder="Marking scheme (e.g. 1 mark formula, 2 marks steps)" className="w-full px-3 py-2 text-xs rounded-lg border border-[#E3E8EE]" />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setEditing(null)} className="px-4 py-2 rounded-full border border-[#E3E8EE] text-xs font-semibold cursor-pointer">Cancel</button>
              <button type="submit" className="px-5 py-2 rounded-full bg-[#4A55B5] text-white text-xs font-semibold cursor-pointer">Save Question</button>
            </div>
          </form>
        </div>
      )}

      {/* Bulk Import Modal */}
      {bulkOpen && (
        <div className="fixed inset-0 z-50 bg-[#3B469B]/55 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-[#E3E8EE] w-full max-w-lg p-5 space-y-3 text-[#1B2140]">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold">Bulk Import Questions</h3>
              <button type="button" onClick={() => setBulkOpen(false)} className="p-1 rounded-lg hover:bg-[#F1F5F9] cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-[#555E7B]">Paste one question per line. Questions are tagged with your active subject/chapter filter.</p>
            <textarea rows={7} value={bulkText} onChange={(e) => setBulkText(e.target.value)} placeholder={'Define union of two sets.\nFind the square root of 625.\nCalculate 15% of PKR 2,400.'} className="w-full px-3 py-2 text-xs rounded-lg border border-[#E3E8EE]" />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setBulkOpen(false)} className="px-4 py-2 rounded-full border border-[#E3E8EE] text-xs font-semibold cursor-pointer">Cancel</button>
              <button type="button" onClick={handleBulkImport} className="px-5 py-2 rounded-full bg-[#4A55B5] text-white text-xs font-semibold cursor-pointer">Import Lines</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

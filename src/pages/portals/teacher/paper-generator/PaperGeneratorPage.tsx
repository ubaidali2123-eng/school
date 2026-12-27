import React, { useMemo, useState } from 'react';
import {
  Bell,
  Copy,
  Edit3,
  Eye,
  FileText,
  Lock,
  Plus,
  Printer,
  Search,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import {
  PaperGenDocument,
  PaperGenTemplate,
} from '../../../../types/school';
import { TeacherViewProps } from '../types';
import { todayISO } from '../../../../utils/formatters';
import {
  createBlankPaper,
  EXAM_TYPES,
  getPaperStatusStyle,
} from './helpers';
import { QuestionBankTab } from './QuestionBankTab';
import { SharedByAdminTab, TemplatesTab } from './TemplatesAndSharedTabs';
import { PaperWizard } from './PaperWizard';

export const PaperGeneratorPage: React.FC<TeacherViewProps> = ({
  db,
  setDb,
  teacher,
  assignedSections,
  darkMode,
  logActivity,
  notify,
}) => {
  const [activeTab, setActiveTab] = useState<'my-papers' | 'bank' | 'templates' | 'shared'>('my-papers');
  const [search, setSearch] = useState('');
  const [classFilter, setClassFilter] = useState('All');
  const [subjectFilter, setSubjectFilter] = useState('All');
  const [examFilter, setExamFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [wizardPaper, setWizardPaper] = useState<PaperGenDocument | null>(null);
  const [accessDenied, setAccessDenied] = useState(false);

  const myClassIds = useMemo(
    () => new Set(assignedSections.map((s) => s.classId)),
    [assignedSections]
  );

  // Strict teacher isolation: own papers only
  const myPapers = useMemo(
    () => (db.paperGenPapers || []).filter((p) => p.teacherId === teacher.id),
    [db.paperGenPapers, teacher.id]
  );

  const notifications = useMemo(
    () => (db.paperGenNotifications || []).filter((n) => n.teacherId === teacher.id),
    [db.paperGenNotifications, teacher.id]
  );
  const unreadNotifs = notifications.filter((n) => !n.read).length;

  const stats = {
    drafts: myPapers.filter((p) => p.status === 'Draft').length,
    submitted: myPapers.filter((p) => p.status === 'Submitted').length,
    approved: myPapers.filter((p) => p.status === 'Approved' || p.status === 'Released for print').length,
    returned: myPapers.filter((p) => p.status === 'Returned').length,
  };

  const subjects = useMemo(() => Array.from(new Set(myPapers.map((p) => p.subject))), [myPapers]);

  const filteredPapers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return myPapers.filter((p) => {
      if (classFilter !== 'All' && p.classId !== classFilter) return false;
      if (subjectFilter !== 'All' && p.subject !== subjectFilter) return false;
      if (examFilter !== 'All' && p.examType !== examFilter) return false;
      if (statusFilter !== 'All' && p.status !== statusFilter) return false;
      if (q && !`${p.title} ${p.subject} ${p.classLabel} ${p.examType}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [myPapers, search, classFilter, subjectFilter, examFilter, statusFilter]);

  const handleSavePaper = (paper: PaperGenDocument, status?: PaperGenDocument['status']) => {
    const nextPaper = status ? { ...paper, status } : paper;
    setDb((prev) => {
      const list = prev.paperGenPapers || [];
      const exists = list.some((p) => p.id === nextPaper.id);
      return {
        ...prev,
        paperGenPapers: exists ? list.map((p) => (p.id === nextPaper.id ? nextPaper : p)) : [nextPaper, ...list],
      };
    });
    if (status === 'Submitted') {
      logActivity('Paper Submitted', `${teacher.fullName} submitted "${nextPaper.title}" for approval.`);
    }
  };

  const handleOpenPaper = (paper: PaperGenDocument) => {
    if (paper.teacherId !== teacher.id) {
      setAccessDenied(true);
      return;
    }
    if (paper.status === 'Locked') {
      notify('Locked paper contents are hidden until released for print.', 'warning');
      return;
    }
    setWizardPaper(paper);
  };

  const handleDuplicate = (paper: PaperGenDocument) => {
    const copy: PaperGenDocument = {
      ...paper,
      id: `pg-paper-${Date.now()}`,
      title: `${paper.title} (Copy)`,
      status: 'Draft',
      createdAt: todayISO(),
      updatedAt: todayISO(),
      versions: [
        {
          version: 1,
          timestamp: `${todayISO()}`,
          actor: teacher.fullName,
          summary: `Duplicated from ${paper.title}`,
          snapshotTotalMarks: paper.totalMarks,
          snapshotSectionCount: paper.sections.length,
        },
      ],
    };
    setDb((prev) => ({ ...prev, paperGenPapers: [copy, ...(prev.paperGenPapers || [])] }));
    notify('Paper duplicated as editable Draft.', 'success');
  };

  const handleDeleteDraft = (paper: PaperGenDocument) => {
    if (paper.status !== 'Draft') {
      notify('Only Draft papers can be deleted.', 'warning');
      return;
    }
    setDb((prev) => ({
      ...prev,
      paperGenPapers: (prev.paperGenPapers || []).filter((p) => p.id !== paper.id),
    }));
    notify('Draft deleted.', 'success');
  };

  const handlePrintLog = (paper: PaperGenDocument, copies: number, action: 'Print' | 'PDF Download') => {
    setDb((prev) => ({
      ...prev,
      paperGenPrintLogs: [
        {
          id: `pl-${Date.now()}`,
          paperId: paper.id,
          paperTitle: paper.title,
          user: teacher.fullName,
          date: `${todayISO()} ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`,
          copies,
          action,
        },
        ...(prev.paperGenPrintLogs || []),
      ],
    }));
    logActivity('Paper Print Logged', `${teacher.fullName} ran ${action} (${copies} copy) for "${paper.title}".`);
  };

  const handleCreateBlank = (overrideSubject?: string) => {
    const sec = assignedSections[0];
    const next = createBlankPaper(
      teacher,
      sec?.classId || db.classes[0]?.id || 'cls-8',
      sec?.section || 'A',
      sec?.label || 'Class 8 - A',
      overrideSubject || sec?.subjects[0] || 'Mathematics'
    );
    setWizardPaper(next);
  };

  const handleCreateFromTemplate = (tpl: PaperGenTemplate) => {
    const sec = assignedSections[0];
    const base = createBlankPaper(
      teacher,
      sec?.classId || db.classes[0]?.id || 'cls-8',
      sec?.section || 'A',
      sec?.label || 'Class 8 - A',
      sec?.subjects[0] || 'Mathematics'
    );
    setWizardPaper({
      ...base,
      title: `${base.classLabel} ${base.subject} — ${tpl.name}`,
      examType: tpl.examType,
      totalMarks: tpl.totalMarks,
      timeAllowedMins: tpl.timeAllowedMins,
      sections: tpl.sections.map((s) => ({ ...s, questionIds: [], customQuestions: [] })),
    });
  };

  const markAllRead = () => {
    setDb((prev) => ({
      ...prev,
      paperGenNotifications: (prev.paperGenNotifications || []).map((n) =>
        n.teacherId === teacher.id ? { ...n, read: true } : n
      ),
    }));
  };

  if (accessDenied) {
    return (
      <div className="bg-white rounded-2xl border border-[#E3E8EE] p-10 text-center space-y-3 text-[#1B2140]">
        <ShieldAlert className="w-9 h-9 text-[#D4574B] mx-auto" />
        <h3 className="text-lg font-bold">Access not allowed</h3>
        <p className="text-xs text-[#555E7B]">Teachers can view and manage only their own exam papers.</p>
        <button type="button" onClick={() => setAccessDenied(false)} className="px-4 py-2 rounded-full bg-[#4A55B5] text-white text-xs font-semibold cursor-pointer">
          Back to My Papers
        </button>
      </div>
    );
  }

  if (wizardPaper) {
    return (
      <PaperWizard
        db={db}
        setDb={setDb}
        teacher={teacher}
        assignedSections={assignedSections}
        initialPaper={wizardPaper}
        darkMode={darkMode}
        onClose={() => setWizardPaper(null)}
        onSavePaper={handleSavePaper}
        onPrintLog={handlePrintLog}
        notify={notify}
      />
    );
  }

  const cardCls = darkMode
    ? 'bg-[#132645] border border-[#243B5E] text-white rounded-2xl'
    : 'bg-white border border-[#E3E8EE] text-[#1B2140] rounded-2xl';

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className={`${cardCls} p-5 flex flex-wrap items-center justify-between gap-3`}>
        <div>
          <h2 className="text-xl font-bold tracking-tight">Paper Generator</h2>
          <p className="text-xs opacity-75 mt-0.5">Create, review and submit exam papers</p>
        </div>
        <button
          type="button"
          onClick={() => handleCreateBlank()}
          className="px-5 py-2.5 rounded-full bg-[#4A55B5] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer hover:opacity-95"
        >
          <Plus className="w-4 h-4" /> Create Paper
        </button>
      </div>

      {/* 4 Soft-Colored Number Cards (layered fan-out non-pink hover) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Drafts', val: stats.drafts, bg: 'linear-gradient(135deg, #F1F5F9 0%, #FFFFFF 100%)', border: '#CBD5E1', color: '#4B5875' },
          { label: 'Submitted', val: stats.submitted, bg: 'linear-gradient(135deg, #EAF1FC 0%, #FFFFFF 100%)', border: '#BBD0F2', color: '#2B5AA8' },
          { label: 'Approved', val: stats.approved, bg: 'linear-gradient(135deg, #E6F6EE 0%, #FFFFFF 100%)', border: '#BCE5D1', color: '#1E754E' },
          { label: 'Returned for changes', val: stats.returned, bg: 'linear-gradient(135deg, #FDF3E3 0%, #FFFFFF 100%)', border: '#F0D3A1', color: '#9A6216' },
        ].map((kpi) => (
          <div
            key={kpi.label}
            className="fan-card-shell spotlight-card rounded-2xl border p-4 text-[#1B2140]"
            style={{ background: kpi.bg, borderColor: kpi.border }}
          >
            <p className="text-[11px] font-semibold opacity-75">{kpi.label}</p>
            <p className="text-2xl font-bold tabular-nums mt-1" style={{ color: kpi.color }}>
              {kpi.val}
            </p>
          </div>
        ))}
      </div>

      {/* Notifications Strip */}
      {unreadNotifs > 0 && (
        <div className="rounded-xl border border-[#C7CCF0] bg-[#EEF0FB] px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-[#1B2140]">
          <div className="flex items-center gap-2">
            <Bell className="w-4 h-4 text-[#4A55B5] shrink-0" />
            <span>
              <strong>{unreadNotifs} update(s):</strong> {notifications.find((n) => !n.read)?.title} — {notifications.find((n) => !n.read)?.message}
            </span>
          </div>
          <button type="button" onClick={markAllRead} className="px-3 py-1 rounded-full bg-white border border-[#C7CCF0] font-semibold text-[#4A55B5] cursor-pointer">
            Mark read
          </button>
        </div>
      )}

      {/* Tabs */}
      <div className="flex flex-wrap items-center gap-2">
        {[
          { id: 'my-papers' as const, label: `My Papers (${myPapers.length})` },
          { id: 'bank' as const, label: `Question Bank (${(db.paperGenQuestions || []).filter((q) => !q.deleted).length})` },
          { id: 'templates' as const, label: `Templates (${(db.paperGenTemplates || []).length})` },
          { id: 'shared' as const, label: `Shared by Admin (${(db.paperGenShared || []).length})` },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setActiveTab(t.id)}
            className={`px-4 py-2 rounded-full text-xs font-semibold border cursor-pointer transition-colors ${
              activeTab === t.id
                ? 'bg-[#1B2140] text-white border-[#1B2140]'
                : 'bg-white text-[#1B2140] border-[#E3E8EE] hover:bg-[#F6F7F9]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Tab Body */}
      {activeTab === 'my-papers' && (
        <div className="space-y-4">
          <div className={`${cardCls} p-4 flex flex-wrap items-center gap-2 text-xs`}>
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-3.5 h-3.5 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search my papers..."
                className={`w-full pl-8 pr-3 py-2 rounded-lg border ${darkMode ? 'bg-[#0F203B] border-[#243B5E]' : 'bg-[#F6F7F9] border-[#E3E8EE]'}`}
              />
            </div>
            <select value={classFilter} onChange={(e) => setClassFilter(e.target.value)} className={`px-2.5 py-2 rounded-lg border ${darkMode ? 'bg-[#0F203B] border-[#243B5E]' : 'bg-white border-[#E3E8EE]'}`}>
              <option value="All">All Classes</option>
              {assignedSections.map((s) => <option key={s.classId} value={s.classId}>{s.className}</option>)}
            </select>
            <select value={subjectFilter} onChange={(e) => setSubjectFilter(e.target.value)} className={`px-2.5 py-2 rounded-lg border ${darkMode ? 'bg-[#0F203B] border-[#243B5E]' : 'bg-white border-[#E3E8EE]'}`}>
              <option value="All">All Subjects</option>
              {subjects.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
            <select value={examFilter} onChange={(e) => setExamFilter(e.target.value)} className={`px-2.5 py-2 rounded-lg border ${darkMode ? 'bg-[#0F203B] border-[#243B5E]' : 'bg-white border-[#E3E8EE]'}`}>
              <option value="All">All Exam Types</option>
              {EXAM_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className={`px-2.5 py-2 rounded-lg border ${darkMode ? 'bg-[#0F203B] border-[#243B5E]' : 'bg-white border-[#E3E8EE]'}`}>
              <option value="All">All Statuses</option>
              {['Draft', 'Submitted', 'Approved', 'Returned', 'Locked', 'Released for print'].map((st) => (
                <option key={st} value={st}>{st}</option>
              ))}
            </select>
          </div>

          <div className={`${cardCls} overflow-hidden`}>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead className={darkMode ? 'bg-[#0F203B] text-[#94A3B8]' : 'bg-[#F6F7F9] text-[#555E7B]'}>
                  <tr>
                    <th className="px-4 py-3 text-left font-semibold">Paper Title</th>
                    <th className="px-4 py-3 text-left font-semibold">Class &amp; Section</th>
                    <th className="px-4 py-3 text-left font-semibold">Subject</th>
                    <th className="px-4 py-3 text-left font-semibold">Exam Type</th>
                    <th className="px-4 py-3 text-left font-semibold">Marks</th>
                    <th className="px-4 py-3 text-left font-semibold">Date</th>
                    <th className="px-4 py-3 text-left font-semibold">Status</th>
                    <th className="px-4 py-3 text-right font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E3E8EE]/60">
                  {filteredPapers.map((p) => {
                    const isLocked = p.status === 'Locked';
                    const canEdit = p.status === 'Draft' || p.status === 'Returned';
                    const canPrint = p.status === 'Approved' || p.status === 'Released for print';
                    return (
                      <tr key={p.id} className="hover:bg-[#F6F7F9]/50">
                        <td className="px-4 py-3 font-semibold">
                          <span className="inline-flex items-center gap-1.5">
                            {isLocked && <Lock className="w-3.5 h-3.5 text-[#1B2140]" />}
                            {p.title}
                          </span>
                          {p.reviewerComment && (
                            <p className="text-[10px] font-normal text-[#9A6216] mt-0.5">Note: {p.reviewerComment}</p>
                          )}
                        </td>
                        <td className="px-4 py-3">{p.classLabel}</td>
                        <td className="px-4 py-3">{p.subject}</td>
                        <td className="px-4 py-3">{p.examType}</td>
                        <td className="px-4 py-3 tabular-nums font-bold">{p.totalMarks}</td>
                        <td className="px-4 py-3 tabular-nums">{p.examDate}</td>
                        <td className="px-4 py-3">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold whitespace-nowrap ${getPaperStatusStyle(p.status)}`}>
                            {p.status}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <button type="button" onClick={() => handleOpenPaper(p)} className="p-1.5 rounded-lg border border-[#E3E8EE] bg-white text-[#1B2140] mr-1 cursor-pointer" title={canEdit ? 'Edit' : 'Open / Preview'}>
                            {canEdit ? <Edit3 className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                          </button>
                          <button type="button" onClick={() => handleDuplicate(p)} className="p-1.5 rounded-lg border border-[#E3E8EE] bg-white text-[#1B2140] mr-1 cursor-pointer" title="Duplicate">
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                          {canPrint && (
                            <button type="button" onClick={() => { handlePrintLog(p, 1, 'Print'); notify('Print logged.', 'success'); }} className="p-1.5 rounded-lg border border-[#C7CCF0] bg-[#EEF0FB] text-[#4A55B5] mr-1 cursor-pointer" title="Print">
                              <Printer className="w-3.5 h-3.5" />
                            </button>
                          )}
                          {p.status === 'Draft' && (
                            <button type="button" onClick={() => handleDeleteDraft(p)} className="p-1.5 rounded-lg border border-[#F2C0BB] bg-[#FDECEA] text-[#A8382E] cursor-pointer" title="Delete Draft">
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                  {filteredPapers.length === 0 && (
                    <tr>
                      <td colSpan={8} className="px-4 py-10 text-center space-y-3">
                        <FileText className="w-7 h-7 mx-auto opacity-40" />
                        <p className="opacity-75">No papers match your filters. Start quickly with a template:</p>
                        <div className="flex flex-wrap justify-center gap-2">
                          {(db.paperGenTemplates || []).slice(0, 3).map((tpl) => (
                            <button key={tpl.id} type="button" onClick={() => handleCreateFromTemplate(tpl)} className="px-3.5 py-1.5 rounded-full border border-[#4A55B5]/40 text-[#4A55B5] font-semibold cursor-pointer">
                              + {tpl.name}
                            </button>
                          ))}
                        </div>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'bank' && (
        <QuestionBankTab db={db} setDb={setDb} teacher={teacher} myClassIds={myClassIds} darkMode={darkMode} notify={notify} />
      )}

      {activeTab === 'templates' && (
        <TemplatesTab db={db} teacher={teacher} darkMode={darkMode} onUseTemplate={handleCreateFromTemplate} />
      )}

      {activeTab === 'shared' && (
        <SharedByAdminTab db={db} darkMode={darkMode} onQuickCreateFromShared={(subj) => handleCreateBlank(subj)} />
      )}
    </div>
  );
};

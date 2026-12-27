import React, { useState } from 'react';
import { AlertTriangle, Plus, FileText, History } from 'lucide-react';
import { useSchool } from '../../context/SchoolContext';
import { ExamPaperPlan, ExamPaperRecord } from '../../types/school';
import { Modal, StatusLabel } from '../../components/CommonUI';
import { todayISO } from '../../utils/formatters';

export const PaperPlanningTab: React.FC = () => {
  const { db, setDb, currentAcademicYear, logActivity } = useSchool();
  const activeClasses = db.classes.filter((c) => !c.archived);

  // Create Plan modal
  const [planOpen, setPlanOpen] = useState(false);
  const [planTitle, setPlanTitle] = useState('');
  const [planType, setPlanType] = useState('Final');
  const [startDate, setStartDate] = useState(todayISO());
  const [endDate, setEndDate] = useState(todayISO());
  const [paperDueDate, setPaperDueDate] = useState(todayISO());
  const [selectedClassIds, setSelectedClassIds] = useState<string[]>(['cls-8', 'cls-9', 'cls-10']);

  // Assign Setter row modal
  const [assignClassId, setAssignClassId] = useState('cls-8');
  const [assignSubject, setAssignSubject] = useState('Mathematics');
  const [assignTeacherId, setAssignTeacherId] = useState(db.teachers[0]?.id || '');
  const [assignDueDate, setAssignDueDate] = useState(todayISO());

  const plans = db.paperPlans || [];
  const today = todayISO();

  const handleCreatePlan = (e: React.FormEvent) => {
    e.preventDefault();
    if (!planTitle.trim() || selectedClassIds.length === 0) return;
    const newPlan: ExamPaperPlan = {
      id: `pp-${Date.now()}`,
      title: planTitle.trim(),
      examType: planType,
      academicYearId: currentAcademicYear?.id || 'ay-2026',
      startDate,
      endDate,
      paperDueDate,
      classIds: selectedClassIds,
      status: 'Active',
    };
    setDb((prev) => ({ ...prev, paperPlans: [newPlan, ...(prev.paperPlans || [])] }));
    logActivity('Exam Plan Created', `Created exam paper plan "${newPlan.title}"`);
    setPlanOpen(false);
    setPlanTitle('');
  };

  const handleAssignSetter = (e: React.FormEvent) => {
    e.preventDefault();
    const activePlan = plans[0];
    const existing = db.examPapers.find(
      (p) => p.classId === assignClassId && p.subject.toLowerCase() === assignSubject.toLowerCase()
    );
    if (existing) {
      setDb((prev) => ({
        ...prev,
        examPapers: prev.examPapers.map((p) =>
          p.id === existing.id
            ? { ...p, setterTeacherId: assignTeacherId, dueDate: assignDueDate }
            : p
        ),
      }));
      logActivity('Paper Setter Updated', `Assigned ${assignSubject} (${assignClassId}) to teacher`);
      return;
    }

    const newPaper: ExamPaperRecord = {
      id: `ep-${Date.now()}`,
      examId: db.exams[0]?.id || 'ex-1',
      paperPlanId: activePlan?.id || 'pp-winter-2026',
      classId: assignClassId,
      subject: assignSubject,
      setterTeacherId: assignTeacherId,
      status: 'Not Started',
      setVariant: 'Set A',
      dueDate: assignDueDate,
      durationMins: db.paperSettings?.defaultDurationMins || 120,
      totalMarks: db.paperSettings?.defaultTotalMarks || 100,
      printCount: 0,
      questionsText: '',
    };
    setDb((prev) => ({ ...prev, examPapers: [newPaper, ...prev.examPapers] }));
    logActivity('Paper Assignment Added', `Assigned ${assignSubject} paper for ${assignClassId}`);
  };

  return (
    <div className="space-y-5">
      {/* Exam Plans Header */}
      <div className="surface-card p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold">Examination Paper Plans</h3>
          <p className="text-xs text-[var(--text-secondary)]">
            Manage paper submission deadlines, target classes, and setter assignments.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setPlanOpen(true)}
          className="btn-primary px-3.5 py-2 text-xs font-semibold inline-flex items-center gap-1.5"
        >
          <Plus className="w-3.5 h-3.5" /> New Exam Plan
        </button>
      </div>

      {/* Plans Table */}
      <div className="surface-card overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="table-header-row border-b border-[var(--border-subtle)] text-left text-xs">
              <th className="py-3 px-4">Plan Title</th>
              <th className="py-3 px-4">Exam Type</th>
              <th className="py-3 px-4">Exam Window</th>
              <th className="py-3 px-4">Paper Due Date</th>
              <th className="py-3 px-4">Classes</th>
              <th className="py-3 px-4">Status</th>
            </tr>
          </thead>
          <tbody>
            {plans.map((pl) => (
              <tr key={pl.id} className="table-body-row">
                <td className="py-3 px-4 font-semibold">{pl.title}</td>
                <td className="py-3 px-4 text-xs">{pl.examType}</td>
                <td className="py-3 px-4 font-mono-num text-xs">{pl.startDate} to {pl.endDate}</td>
                <td className="py-3 px-4 font-mono-num text-xs font-semibold">{pl.paperDueDate}</td>
                <td className="py-3 px-4 text-xs">
                  {pl.classIds.map((cid) => db.classes.find((c) => c.id === cid)?.name || cid).join(', ')}
                </td>
                <td className="py-3 px-4">
                  <StatusLabel tone={pl.status === 'Active' ? 'success' : 'info'} text={pl.status} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Assign Setter Form */}
      <form onSubmit={handleAssignSetter} className="surface-card p-4 space-y-3 text-xs">
        <h4 className="text-sm font-semibold">Assign or Reassign Paper Setter</h4>
        <div className="grid grid-cols-1 sm:grid-cols-5 gap-2.5 items-end">
          <div>
            <label className="block font-semibold mb-1">Class</label>
            <select value={assignClassId} onChange={(e) => setAssignClassId(e.target.value)} className="themed-input w-full px-2.5 py-1.5">
              {activeClasses.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block font-semibold mb-1">Subject</label>
            <input value={assignSubject} onChange={(e) => setAssignSubject(e.target.value)} className="themed-input w-full px-2.5 py-1.5" />
          </div>
          <div>
            <label className="block font-semibold mb-1">Setter Teacher</label>
            <select value={assignTeacherId} onChange={(e) => setAssignTeacherId(e.target.value)} className="themed-input w-full px-2.5 py-1.5">
              {db.teachers.filter((t) => t.status !== 'Archived').map((t) => (
                <option key={t.id} value={t.id}>{t.fullName}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block font-semibold mb-1">Due Date</label>
            <input type="date" value={assignDueDate} onChange={(e) => setAssignDueDate(e.target.value)} className="themed-input w-full px-2.5 py-1.5" />
          </div>
          <button type="submit" className="btn-primary py-1.5 px-3 font-semibold">
            Save Assignment
          </button>
        </div>
      </form>

      {/* Setter Matrix & Overdue Alerts */}
      <div className="surface-card overflow-x-auto">
        <div className="px-4 py-3 border-b border-[var(--border-subtle)]">
          <h4 className="text-sm font-semibold">Setter Progress &amp; Deadline Monitor</h4>
        </div>
        <table className="w-full text-sm">
          <thead>
            <tr className="table-header-row border-b border-[var(--border-subtle)] text-left text-xs">
              <th className="py-2.5 px-4">Class</th>
              <th className="py-2.5 px-4">Subject</th>
              <th className="py-2.5 px-4">Assigned Setter</th>
              <th className="py-2.5 px-4">Due Date</th>
              <th className="py-2.5 px-4">Workflow Status</th>
              <th className="py-2.5 px-4">Deadline Flag</th>
            </tr>
          </thead>
          <tbody>
            {db.examPapers.map((p) => {
              const setter = db.teachers.find((t) => t.id === p.setterTeacherId);
              const cls = db.classes.find((c) => c.id === p.classId);
              const pendingSubmission =
                p.status === 'Not Started' || p.status === 'In Progress' || p.status === 'Revision Requested';
              const isOverdue = pendingSubmission && p.dueDate && p.dueDate < today;

              return (
                <tr key={p.id} className="table-body-row">
                  <td className="py-2.5 px-4 font-medium">{cls?.name || p.classId}</td>
                  <td className="py-2.5 px-4">{p.subject}</td>
                  <td className="py-2.5 px-4 text-xs">{setter?.fullName || 'Unassigned'}</td>
                  <td className="py-2.5 px-4 font-mono-num text-xs">{p.dueDate || '—'}</td>
                  <td className="py-2.5 px-4">
                    <StatusLabel
                      tone={
                        p.status === 'Released' || p.status === 'Approved' || p.status === 'Printed'
                          ? 'success'
                          : p.status === 'Locked' || p.status === 'Submitted'
                            ? 'info'
                            : p.status === 'Revision Requested'
                              ? 'danger'
                              : 'warning'
                      }
                      text={p.status}
                    />
                  </td>
                  <td className="py-2.5 px-4 text-xs">
                    {isOverdue ? (
                      <span className="inline-flex items-center gap-1 font-semibold" style={{ color: 'var(--status-danger)' }}>
                        <AlertTriangle className="w-3.5 h-3.5" /> Overdue
                      </span>
                    ) : (
                      <span className="text-[var(--text-secondary)]">On track</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <Modal open={planOpen} onClose={() => setPlanOpen(false)} title="Create Exam Paper Plan" maxWidth="max-w-lg">
        <form onSubmit={handleCreatePlan} className="space-y-3 text-xs">
          <div>
            <label className="block font-semibold mb-1">Plan Title *</label>
            <input required value={planTitle} onChange={(e) => setPlanTitle(e.target.value)} placeholder="e.g., Spring Final Examination 2027" className="themed-input w-full px-3 py-2 text-sm" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold mb-1">Exam Type</label>
              <select value={planType} onChange={(e) => setPlanType(e.target.value)} className="themed-input w-full px-3 py-2">
                {db.examTypes.map((et) => (
                  <option key={et.id} value={et.name}>{et.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold mb-1">Paper Submission Due</label>
              <input type="date" value={paperDueDate} onChange={(e) => setPaperDueDate(e.target.value)} className="themed-input w-full px-3 py-2" />
            </div>
            <div>
              <label className="block font-semibold mb-1">Exam Start Date</label>
              <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="themed-input w-full px-3 py-2" />
            </div>
            <div>
              <label className="block font-semibold mb-1">Exam End Date</label>
              <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="themed-input w-full px-3 py-2" />
            </div>
          </div>
          <div>
            <label className="block font-semibold mb-1">Classes Included</label>
            <div className="flex flex-wrap gap-2">
              {activeClasses.map((c) => {
                const on = selectedClassIds.includes(c.id);
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() =>
                      setSelectedClassIds((prev) =>
                        on ? prev.filter((x) => x !== c.id) : [...prev, c.id]
                      )
                    }
                    className="px-2.5 py-1 rounded-[8px] border font-semibold"
                    style={
                      on
                        ? { backgroundColor: 'var(--btn-primary-bg)', color: '#FFFFFF', borderColor: 'var(--btn-primary-bg)' }
                        : { backgroundColor: '#FFFFFF', color: 'var(--text-main)', borderColor: 'var(--border-control)' }
                    }
                  >
                    {c.name}
                  </button>
                );
              })}
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setPlanOpen(false)} className="btn-secondary px-4 py-2 font-semibold">Cancel</button>
            <button type="submit" className="btn-primary px-4 py-2 font-semibold">Create Plan</button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export const PapersBuilderTab: React.FC = () => {
  const { db, setDb, session, logActivity } = useSchool();
  const activeClasses = db.classes.filter((c) => !c.archived);

  const [filterClassId, setFilterClassId] = useState('All');
  const [selectedId, setSelectedId] = useState<string>(db.examPapers[0]?.id || '');
  const [revHistoryPaper, setRevHistoryPaper] = useState<ExamPaperRecord | null>(null);

  // Builder state synced to selected paper or new paper
  const selectedPaper = db.examPapers.find((p) => p.id === selectedId) || null;
  const [setVariant, setSetVariant] = useState<'Set A' | 'Set B' | 'Set C'>('Set A');
  const [durationMins, setDurationMins] = useState(120);
  const [totalMarks, setTotalMarks] = useState(100);
  const [fileName, setFileName] = useState('');
  const [checklistOk, setChecklistOk] = useState(false);
  const [questionsText, setQuestionsText] = useState('');
  const [feedback, setFeedback] = useState('');

  const loadPaperIntoEditor = (p: ExamPaperRecord) => {
    setSelectedId(p.id);
    setSetVariant(p.setVariant || 'Set A');
    setDurationMins(p.durationMins || 120);
    setTotalMarks(p.totalMarks || 100);
    setFileName(p.fileName || '');
    setChecklistOk(Boolean(p.syllabusChecklistOk));
    setQuestionsText(p.questionsText || '');
    setFeedback('');
  };

  const handleSavePaper = (targetStatus: 'In Progress' | 'Submitted') => {
    if (!selectedPaper) return;
    if (targetStatus === 'Submitted' && !checklistOk) {
      setFeedback('Please confirm the Syllabus & Formatting Checklist before submitting for moderation.');
      return;
    }
    const stamp = `${todayISO()} ${new Date().toTimeString().slice(0, 5)}`;
    setDb((prev) => ({
      ...prev,
      examPapers: prev.examPapers.map((p) =>
        p.id === selectedPaper.id
          ? {
              ...p,
              setVariant,
              durationMins,
              totalMarks,
              fileName: fileName.trim(),
              syllabusChecklistOk: checklistOk,
              questionsText,
              status: targetStatus,
              revisions: [
                {
                  id: `rev-${Date.now()}`,
                  version: (p.revisions?.length || 0) + 1,
                  timestamp: stamp,
                  actor: session?.displayName || 'Admin',
                  role: session?.subRoleLabel || 'Admin',
                  action: targetStatus === 'Submitted' ? 'Submitted for Moderation' : 'Saved Draft',
                  remarks: `${setVariant} · ${totalMarks} marks`,
                },
                ...(p.revisions || []),
              ],
            }
          : p
      ),
    }));
    logActivity(
      `Paper ${targetStatus}`,
      `${selectedPaper.subject} (${setVariant}) updated to ${targetStatus}`
    );
    setFeedback(
      targetStatus === 'Submitted'
        ? 'Question paper submitted to Admin / Principal for moderation.'
        : 'Draft saved.'
    );
  };

  const filtered = db.examPapers.filter((p) => filterClassId === 'All' || p.classId === filterClassId);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      <div className="lg:col-span-5 surface-card overflow-hidden">
        <div className="p-3.5 border-b border-[var(--border-subtle)] flex items-center justify-between gap-2">
          <span className="text-sm font-semibold">Question Papers ({filtered.length})</span>
          <select
            value={filterClassId}
            onChange={(e) => setFilterClassId(e.target.value)}
            className="themed-input px-2.5 py-1 text-xs"
          >
            <option value="All">All Classes</option>
            {activeClasses.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
        </div>
        <div className="divide-y divide-[var(--border-subtle)] max-h-[540px] overflow-y-auto">
          {filtered.map((p) => {
            const cls = db.classes.find((c) => c.id === p.classId);
            const setter = db.teachers.find((t) => t.id === p.setterTeacherId);
            const active = selectedPaper?.id === p.id;
            return (
              <div
                key={p.id}
                onClick={() => loadPaperIntoEditor(p)}
                className={`p-3.5 cursor-pointer transition-colors ${active ? 'bg-[#F3F3F0]' : 'hover:bg-[#F9F9F7]'}`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold">
                      {cls?.name} · {p.subject}
                    </p>
                    <p className="text-[11px] text-[var(--text-secondary)] mt-0.5">
                      {p.setVariant || 'Set A'} · Setter: {setter?.fullName || 'Unassigned'}
                    </p>
                  </div>
                  <StatusLabel
                    tone={p.status === 'Approved' || p.status === 'Released' ? 'success' : p.status === 'Locked' ? 'info' : 'warning'}
                    text={p.status}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="lg:col-span-7 surface-card p-5 space-y-4">
        {selectedPaper ? (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-3">
              <div>
                <h3 className="text-base font-semibold flex items-center gap-2">
                  <FileText className="w-4 h-4" />
                  {db.classes.find((c) => c.id === selectedPaper.classId)?.name} — {selectedPaper.subject}
                </h3>
                <p className="text-xs text-[var(--text-secondary)]">
                  Status: {selectedPaper.status} · Due: {selectedPaper.dueDate || '—'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRevHistoryPaper(selectedPaper)}
                className="btn-secondary px-3 py-1.5 text-xs font-semibold inline-flex items-center gap-1"
              >
                <History className="w-3.5 h-3.5" /> Revisions ({selectedPaper.revisions?.length || 0})
              </button>
            </div>

            {feedback && (
              <div className="p-2.5 rounded-[8px] border text-xs font-medium" style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)' }}>
                {feedback}
              </div>
            )}

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div>
                <label className="block font-semibold mb-1">Paper Set</label>
                <select value={setVariant} onChange={(e) => setSetVariant(e.target.value as 'Set A' | 'Set B' | 'Set C')} className="themed-input w-full px-2.5 py-1.5">
                  <option value="Set A">Set A</option>
                  <option value="Set B">Set B</option>
                  <option value="Set C">Set C</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold mb-1">Duration (mins)</label>
                <input type="number" min={30} value={durationMins} onChange={(e) => setDurationMins(Number(e.target.value))} className="themed-input w-full px-2.5 py-1.5 font-mono-num" />
              </div>
              <div>
                <label className="block font-semibold mb-1">Total Marks</label>
                <input type="number" min={10} value={totalMarks} onChange={(e) => setTotalMarks(Number(e.target.value))} className="themed-input w-full px-2.5 py-1.5 font-mono-num" />
              </div>
              <div>
                <label className="block font-semibold mb-1">Attachment (Optional)</label>
                <input value={fileName} onChange={(e) => setFileName(e.target.value)} placeholder="e.g., paper_setA.pdf" className="themed-input w-full px-2.5 py-1.5" />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">Question Paper Content &amp; Mark Distribution</label>
              <textarea
                rows={8}
                value={questionsText}
                onChange={(e) => setQuestionsText(e.target.value)}
                placeholder="Enter sections, questions, and marks..."
                className="themed-input w-full px-3 py-2 text-xs font-mono"
              />
            </div>

            <label className="flex items-center gap-2 text-xs cursor-pointer">
              <input
                type="checkbox"
                checked={checklistOk}
                onChange={(e) => setChecklistOk(e.target.checked)}
              />
              <span>I verify all questions align with the approved syllabus, marks total equals {totalMarks}, and formatting is ready.</span>
            </label>

            <div className="flex flex-wrap justify-end gap-2 pt-2 border-t border-[var(--border-subtle)]">
              <button
                type="button"
                onClick={() => handleSavePaper('In Progress')}
                className="btn-secondary px-4 py-2 text-xs font-semibold"
              >
                Save Draft
              </button>
              <button
                type="button"
                onClick={() => handleSavePaper('Submitted')}
                className="btn-primary px-4 py-2 text-xs font-semibold"
              >
                Submit for Moderation
              </button>
            </div>
          </>
        ) : (
          <p className="text-xs text-[var(--text-secondary)]">Select a paper from the list to edit.</p>
        )}
      </div>

      <Modal open={!!revHistoryPaper} onClose={() => setRevHistoryPaper(null)} title="Paper Revision History" maxWidth="max-w-lg">
        {revHistoryPaper && (
          <div className="divide-y divide-[var(--border-subtle)] text-xs">
            {(revHistoryPaper.revisions || []).length === 0 ? (
              <p className="text-[var(--text-secondary)] py-4 text-center">No revisions recorded yet.</p>
            ) : (
              revHistoryPaper.revisions!.map((rev) => (
                <div key={rev.id} className="py-2.5 space-y-0.5">
                  <div className="flex justify-between font-semibold">
                    <span>v{rev.version} · {rev.action}</span>
                    <span className="font-mono-num text-[var(--text-secondary)]">{rev.timestamp}</span>
                  </div>
                  <p className="text-[var(--text-secondary)]">
                    By {rev.actor} ({rev.role}) — {rev.remarks}
                  </p>
                </div>
              ))
            )}
          </div>
        )}
      </Modal>
    </div>
  );
};

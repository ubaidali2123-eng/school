import React, { useState } from 'react';
import { Lock, Send, Save, CheckCircle2, FileText, Download } from 'lucide-react';
import { useSchool } from '../../context/SchoolContext';
import { ExamPaperRecord, Teacher } from '../../types/school';
import { StatusLabel, EmptyState, Modal } from '../../components/CommonUI';
import { exportQuestionPaperPDF } from '../../utils/pdfExporter';

const EDITABLE_STATUSES = new Set<ExamPaperRecord['status']>([
  'Not Started',
  'In Progress',
  'Revision Requested',
  'Drafted',
  'Planned',
]);

export const TeacherPaperView: React.FC<{ teacher: Teacher }> = ({ teacher }) => {
  const { db, setDb, logActivity } = useSchool();
  const [editingPaperId, setEditingPaperId] = useState<string | null>(null);
  const [draftText, setDraftText] = useState('');
  const [draftSet, setDraftSet] = useState<'Set A' | 'Set B' | 'Set C'>('Set A');
  const [draftDuration, setDraftDuration] = useState(120);
  const [draftMarks, setDraftMarks] = useState(100);
  const [checklistOk, setChecklistOk] = useState(false);
  const [feedbackMsg, setFeedbackMsg] = useState('');

  // Strict scope: Teachers ONLY see papers assigned to them for setting (never locked papers of other subjects)
  const myPapers = db.examPapers.filter((p) => p.setterTeacherId === teacher.id);

  // Strict scope: Teachers ONLY see script checking assignments assigned to them
  const myChecking = (db.checkerAssignments || []).filter((c) => c.checkerTeacherId === teacher.id);

  const openEditor = (p: ExamPaperRecord) => {
    setEditingPaperId(p.id);
    setDraftText(p.questionsText);
    setDraftSet(p.setVariant || 'Set A');
    setDraftDuration(p.durationMins || 120);
    setDraftMarks(p.totalMarks || 100);
    setChecklistOk(Boolean(p.syllabusChecklistOk));
    setFeedbackMsg('');
  };

  const editingPaper = myPapers.find((p) => p.id === editingPaperId) || null;

  const saveOrSubmitPaper = (submitForApproval: boolean) => {
    if (!editingPaper) return;
    if (submitForApproval && !checklistOk) {
      setFeedbackMsg('Please confirm the syllabus & marking-scheme checklist before submitting.');
      return;
    }
    if (!draftText.trim()) {
      setFeedbackMsg('Question paper content cannot be empty.');
      return;
    }
    const nextStatus: ExamPaperRecord['status'] = submitForApproval ? 'Submitted' : 'In Progress';
    const now = new Date().toLocaleString('en-GB', { hour12: true });

    setDb((prev) => ({
      ...prev,
      examPapers: prev.examPapers.map((p) => {
        if (p.id !== editingPaper.id) return p;
        const nextRevs = [
          ...(p.revisions || []),
          {
            id: `rev-${Date.now()}`,
            version: (p.revisions?.length || 0) + 1,
            timestamp: now,
            actor: teacher.fullName,
            role: 'Teacher',
            action: submitForApproval ? 'Submitted for Approval' : 'Saved Draft',
            remarks: submitForApproval ? 'Ready for Exam Cell review' : 'Teacher updated draft',
          },
        ];
        return {
          ...p,
          questionsText: draftText,
          setVariant: draftSet,
          durationMins: draftDuration,
          totalMarks: draftMarks,
          syllabusChecklistOk: checklistOk,
          status: nextStatus,
          revisions: nextRevs,
        };
      }),
    }));

    logActivity(
      submitForApproval ? 'Paper Submitted' : 'Paper Draft Saved',
      `${teacher.fullName} ${submitForApproval ? 'submitted' : 'saved'} ${editingPaper.subject} (${editingPaper.setVariant || draftSet})`
    );
    setEditingPaperId(null);
    setFeedbackMsg(
      submitForApproval
        ? 'Question paper submitted to Exam Cell for review and approval.'
        : 'Draft saved successfully.'
    );
  };

  const updateCheckingProgress = (id: string, nextChecked: number, total: number) => {
    const safeVal = Math.max(0, Math.min(total, nextChecked));
    setDb((prev) => ({
      ...prev,
      checkerAssignments: (prev.checkerAssignments || []).map((c) =>
        c.id === id
          ? {
              ...c,
              checkedScripts: safeVal,
              status: safeVal >= total ? 'Completed' : safeVal > 0 ? 'In Progress' : 'Assigned',
            }
          : c
      ),
    }));
  };

  return (
    <div className="space-y-6">
      {feedbackMsg && (
        <div
          className="px-4 py-2.5 rounded-[10px] border text-sm font-medium"
          style={{
            backgroundColor: 'var(--portal-accent-soft)',
            borderColor: 'var(--portal-accent)',
            color: 'var(--text-main)',
          }}
        >
          {feedbackMsg}
        </div>
      )}

      {/* Section 1: My Paper Setting Assignments */}
      <div className="surface-card p-5 space-y-4">
        <div>
          <h2 className="text-base font-semibold">My Assigned Question Papers</h2>
          <p className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>
            Prepare and submit only your assigned subject papers. Once approved and locked by Exam Cell, papers become read-only for security.
          </p>
        </div>

        {myPapers.length === 0 ? (
          <EmptyState
            title="No paper assignments yet"
            description="Exam Cell has not assigned any question paper tasks to your account yet."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="table-header-row text-left text-xs">
                  <th className="py-2.5 px-3">Class &amp; Subject</th>
                  <th className="py-2.5 px-3">Set</th>
                  <th className="py-2.5 px-3">Due Date</th>
                  <th className="py-2.5 px-3">Marks / Time</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {myPapers.map((p) => {
                  const className = db.classes.find((c) => c.id === p.classId)?.name || p.classId;
                  const canEdit = EDITABLE_STATUSES.has(p.status);
                  return (
                    <tr key={p.id} className="table-body-row">
                      <td className="py-3 px-3">
                        <p className="font-semibold text-[var(--text-main)]">
                          {className} · {p.subject}
                        </p>
                        {p.moderationRemarks && (
                          <p className="text-xs mt-0.5" style={{ color: 'var(--status-warning)' }}>
                            Moderation Note: {p.moderationRemarks}
                          </p>
                        )}
                      </td>
                      <td className="py-3 px-3 text-xs">{p.setVariant || 'Set A'}</td>
                      <td className="py-3 px-3 font-mono-num text-xs">{p.dueDate || '—'}</td>
                      <td className="py-3 px-3 font-mono-num text-xs">
                        {p.totalMarks || 100} marks · {p.durationMins || 120}m
                      </td>
                      <td className="py-3 px-3">
                        <StatusLabel
                          tone={
                            p.status === 'Approved' || p.status === 'Locked' || p.status === 'Released'
                              ? 'success'
                              : p.status === 'Revision Requested'
                              ? 'danger'
                              : 'warning'
                          }
                          text={p.status}
                        />
                      </td>
                      <td className="py-3 px-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              void exportQuestionPaperPDF({
                                school: db.settings,
                                className,
                                subject: p.subject,
                                setVariant: p.setVariant,
                                totalMarks: p.totalMarks,
                                durationMins: p.durationMins,
                                questionsText: p.questionsText,
                                watermark: `SETTER COPY · ${teacher.fullName} · ${p.status}`,
                              })
                            }
                            className="btn-secondary px-2.5 py-1.5 text-xs font-semibold inline-flex items-center gap-1"
                          >
                            <Download className="w-3.5 h-3.5" /> PDF
                          </button>
                          {canEdit ? (
                            <button
                              type="button"
                              onClick={() => openEditor(p)}
                              className="btn-primary px-3 py-1.5 text-xs font-semibold inline-flex items-center gap-1"
                            >
                              <FileText className="w-3.5 h-3.5" />
                              {p.status === 'Revision Requested' ? 'Revise & Resubmit' : 'Edit / Submit'}
                            </button>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-xs font-medium text-[var(--text-secondary)]">
                              <Lock className="w-3.5 h-3.5" /> Read-Only ({p.status})
                            </span>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Section 2: My Assigned Answer Script Checking */}
      <div className="surface-card p-5 space-y-4">
        <div>
          <h2 className="text-base font-semibold">My Assigned Script Checking</h2>
          <p className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>
            Track script bundles assigned to you for evaluation and mark completion progress.
          </p>
        </div>

        {myChecking.length === 0 ? (
          <EmptyState
            title="No script checking bundles assigned"
            description="Bundles assigned to you after exam day will appear here."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="table-header-row text-left text-xs">
                  <th className="py-2.5 px-3">Class &amp; Subject</th>
                  <th className="py-2.5 px-3">Due Date</th>
                  <th className="py-2.5 px-3">Checked Scripts</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-3 text-right">Update</th>
                </tr>
              </thead>
              <tbody>
                {myChecking.map((c) => (
                  <tr key={c.id} className="table-body-row">
                    <td className="py-3 px-3 font-semibold">
                      {db.classes.find((cls) => cls.id === c.classId)?.name || c.classId} · {c.subject}
                    </td>
                    <td className="py-3 px-3 font-mono-num text-xs">{c.dueDate}</td>
                    <td className="py-3 px-3 font-mono-num text-xs">
                      {c.checkedScripts} / {c.totalScripts}
                    </td>
                    <td className="py-3 px-3">
                      <StatusLabel
                        tone={c.status === 'Marks Synced' || c.status === 'Completed' ? 'success' : 'warning'}
                        text={c.status}
                      />
                    </td>
                    <td className="py-3 px-3 text-right">
                      {c.status !== 'Marks Synced' ? (
                        <div className="inline-flex items-center gap-2">
                          <input
                            type="number"
                            min={0}
                            max={c.totalScripts}
                            value={c.checkedScripts}
                            onChange={(e) => updateCheckingProgress(c.id, Number(e.target.value), c.totalScripts)}
                            className="themed-input w-20 px-2 py-1 text-xs font-mono-num"
                          />
                          {c.status !== 'Completed' && (
                            <button
                              type="button"
                              onClick={() => updateCheckingProgress(c.id, c.totalScripts, c.totalScripts)}
                              className="btn-secondary px-2.5 py-1 text-xs font-semibold inline-flex items-center gap-1"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" /> Complete
                            </button>
                          )}
                        </div>
                      ) : (
                        <span className="text-xs text-[var(--text-secondary)]">Synced to Results</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Editor Modal */}
      {editingPaper && (
        <Modal
          open={Boolean(editingPaper)}
          onClose={() => setEditingPaperId(null)}
          title={`Paper Editor · ${db.classes.find((c) => c.id === editingPaper.classId)?.name || ''} ${editingPaper.subject}`}
          maxWidth="max-w-2xl"
        >
          <div className="space-y-4">
            {editingPaper.moderationRemarks && (
              <div
                className="p-3 rounded-[10px] border text-xs"
                style={{ backgroundColor: 'var(--status-warning-soft)', borderColor: '#EBD39D', color: '#8A5A00' }}
              >
                <strong>Moderation Feedback:</strong> {editingPaper.moderationRemarks}
              </div>
            )}

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Paper Set</label>
                <select
                  value={draftSet}
                  onChange={(e) => setDraftSet(e.target.value as 'Set A' | 'Set B' | 'Set C')}
                  className="themed-input w-full px-3 py-2 text-xs"
                >
                  <option value="Set A">Set A</option>
                  <option value="Set B">Set B</option>
                  <option value="Set C">Set C</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Total Marks</label>
                <input
                  type="number"
                  min={10}
                  max={200}
                  value={draftMarks}
                  onChange={(e) => setDraftMarks(Number(e.target.value))}
                  className="themed-input w-full px-3 py-2 text-xs font-mono-num"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Duration (mins)</label>
                <input
                  type="number"
                  min={15}
                  max={240}
                  value={draftDuration}
                  onChange={(e) => setDraftDuration(Number(e.target.value))}
                  className="themed-input w-full px-3 py-2 text-xs font-mono-num"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">Questions &amp; Marking Distribution</label>
              <textarea
                rows={10}
                value={draftText}
                onChange={(e) => setDraftText(e.target.value)}
                className="themed-input w-full px-3 py-2 text-xs font-mono"
                placeholder="Write questions clearly with marks per question..."
              />
            </div>

            <label className="flex items-start gap-2.5 p-3 rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-xs cursor-pointer">
              <input
                type="checkbox"
                checked={checklistOk}
                onChange={(e) => setChecklistOk(e.target.checked)}
                className="mt-0.5"
              />
              <span>
                I confirm all questions match the approved syllabus, marks total equals <strong>{draftMarks}</strong>, and instructions are proofread.
              </span>
            </label>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-[var(--border-subtle)]">
              <button
                type="button"
                onClick={() => saveOrSubmitPaper(false)}
                className="btn-secondary px-4 py-2 text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <Save className="w-3.5 h-3.5" /> Save Draft
              </button>
              <button
                type="button"
                onClick={() => saveOrSubmitPaper(true)}
                className="btn-primary px-4 py-2 text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <Send className="w-3.5 h-3.5" /> Submit for Approval
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};

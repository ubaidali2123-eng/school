import React, { useState } from 'react';
import { Send, Printer, Eye, Download } from 'lucide-react';
import { useSchool } from '../../context/SchoolContext';
import { ExamPaperRecord, RecheckRequest, Student } from '../../types/school';
import { StatusLabel, Modal } from '../../components/CommonUI';
import { todayISO } from '../../utils/formatters';
import { exportQuestionPaperPDF } from '../../utils/pdfExporter';

export const ParentRecheckAndPastPapers: React.FC<{ student: Student }> = ({ student }) => {
  const { db, setDb, logActivity } = useSchool();

  const publishedExamIds = new Set(db.exams.filter((e) => e.status === 'Published').map((e) => e.id));
  const myPublishedMarks = db.examMarks.filter(
    (m) => m.studentId === student.id && publishedExamIds.has(m.examId)
  );

  const [selectedMarkId, setSelectedMarkId] = useState(myPublishedMarks[0]?.id || '');
  const [reason, setReason] = useState('');
  const [statusNote, setStatusNote] = useState('');
  const [viewingPaper, setViewingPaper] = useState<ExamPaperRecord | null>(null);

  const myRechecks = (db.recheckRequests || []).filter((r) => r.studentId === student.id);

  // Only show papers explicitly released as Past Papers for this student's class (never locked upcoming papers)
  const pastPapersEnabled = db.paperSettings?.enablePastPapersForStudents !== false;
  const releasedPastPapers = pastPapersEnabled
    ? db.examPapers.filter((p) => p.classId === student.classId && p.pastPaperReleased === true)
    : [];

  const handleSubmitRecheck = (e: React.FormEvent) => {
    e.preventDefault();
    const mark = myPublishedMarks.find((m) => m.id === (selectedMarkId || myPublishedMarks[0]?.id));
    if (!mark || !reason.trim()) return;

    const alreadyPending = myRechecks.some(
      (r) => r.examId === mark.examId && r.subject === mark.subject && (r.status === 'Pending' || r.status === 'In Review')
    );
    if (alreadyPending) {
      setStatusNote(`A recheck request for ${mark.subject} is already in progress.`);
      return;
    }

    const req: RecheckRequest = {
      id: `rc-${Date.now()}`,
      examId: mark.examId,
      classId: student.classId,
      studentId: student.id,
      studentName: student.fullName,
      subject: mark.subject,
      oldMarks: mark.obtainedMarks,
      totalMarks: mark.totalMarks,
      reason: reason.trim(),
      status: 'Pending',
      parentNotified: true,
      requestedAt: todayISO(),
    };

    setDb((prev) => ({ ...prev, recheckRequests: [req, ...(prev.recheckRequests || [])] }));
    logActivity('Recheck Requested', `${student.fullName} requested recheck for ${mark.subject}`);
    setReason('');
    setStatusNote(`Recheck request submitted for ${mark.subject}. Exam Cell will review and notify you.`);
  };

  return (
    <div className="space-y-6">
      {/* Paper Recheck Request & Tracking */}
      <div className="surface-card p-5 space-y-4">
        <div>
          <h2 className="text-base font-semibold text-[var(--text-main)]">Paper Recheck Requests</h2>
          <p className="text-xs text-[var(--text-secondary)]">
            Request a tally or script recheck for any published exam subject.
          </p>
        </div>

        {statusNote && (
          <div
            className="px-3.5 py-2 rounded-[10px] border text-xs font-medium"
            style={{ backgroundColor: 'var(--portal-accent-soft)', borderColor: 'var(--portal-accent)', color: 'var(--text-main)' }}
          >
            {statusNote}
          </div>
        )}

        {myPublishedMarks.length > 0 && (
          <form onSubmit={handleSubmitRecheck} className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
            <div className="md:col-span-4">
              <label className="block text-xs font-semibold mb-1">Published Subject</label>
              <select
                value={selectedMarkId || myPublishedMarks[0]?.id || ''}
                onChange={(e) => setSelectedMarkId(e.target.value)}
                className="themed-input w-full px-3 py-2 text-xs"
              >
                {myPublishedMarks.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.subject} ({m.obtainedMarks} / {m.totalMarks})
                  </option>
                ))}
              </select>
            </div>
            <div className="md:col-span-6">
              <label className="block text-xs font-semibold mb-1">Reason for Recheck *</label>
              <input
                required
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="e.g., Requesting recount of Section B marks"
                className="themed-input w-full px-3 py-2 text-xs"
              />
            </div>
            <div className="md:col-span-2">
              <button
                type="submit"
                className="btn-primary w-full py-2 px-3 text-xs font-semibold inline-flex items-center justify-center gap-1.5"
              >
                <Send className="w-3.5 h-3.5" /> Submit
              </button>
            </div>
          </form>
        )}

        {myRechecks.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="table-header-row text-left">
                  <th className="py-2 px-3">Subject</th>
                  <th className="py-2 px-3">Original</th>
                  <th className="py-2 px-3">Revised</th>
                  <th className="py-2 px-3">Reason &amp; Remarks</th>
                  <th className="py-2 px-3">Status</th>
                </tr>
              </thead>
              <tbody>
                {myRechecks.map((r) => (
                  <tr key={r.id} className="table-body-row">
                    <td className="py-2.5 px-3 font-semibold">{r.subject}</td>
                    <td className="py-2.5 px-3 font-mono-num">
                      {r.oldMarks} / {r.totalMarks}
                    </td>
                    <td className="py-2.5 px-3 font-mono-num font-bold">
                      {typeof r.newMarks === 'number' ? `${r.newMarks} / ${r.totalMarks}` : '—'}
                    </td>
                    <td className="py-2.5 px-3">
                      <p>{r.reason}</p>
                      {r.reviewerRemarks && (
                        <p className="text-[var(--text-secondary)] mt-0.5">Reviewer: {r.reviewerRemarks}</p>
                      )}
                    </td>
                    <td className="py-2.5 px-3">
                      <StatusLabel
                        tone={
                          r.status === 'Updated' ? 'success' : r.status === 'No Change' ? 'info' : 'warning'
                        }
                        text={r.status}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Released Past Papers */}
      {pastPapersEnabled && (
        <div className="surface-card p-5 space-y-3">
          <div>
            <h2 className="text-base font-semibold text-[var(--text-main)]">Released Past Papers</h2>
            <p className="text-xs text-[var(--text-secondary)]">
              Previous exam question papers officially released for practice by Examination Cell.
            </p>
          </div>
          {releasedPastPapers.length === 0 ? (
            <p className="text-xs text-[var(--text-secondary)]">
              No past papers have been released for your class yet.
            </p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {releasedPastPapers.map((p) => (
                <div
                  key={p.id}
                  className="p-3.5 rounded-[10px] border border-[var(--border-subtle)] bg-white flex items-center justify-between gap-3"
                >
                  <div>
                    <p className="text-sm font-semibold">{p.subject}</p>
                    <p className="text-xs text-[var(--text-secondary)]">
                      {p.setVariant || 'Set A'} · {p.totalMarks || 100} marks · {p.durationMins || 120} mins
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        void exportQuestionPaperPDF({
                          school: db.settings,
                          className: db.classes.find((c) => c.id === p.classId)?.name || p.classId,
                          subject: p.subject,
                          setVariant: p.setVariant,
                          totalMarks: p.totalMarks,
                          durationMins: p.durationMins,
                          questionsText: p.questionsText,
                        })
                      }
                      className="btn-primary px-2.5 py-1.5 text-xs font-semibold inline-flex items-center gap-1"
                    >
                      <Download className="w-3.5 h-3.5" /> PDF
                    </button>
                    <button
                      type="button"
                      onClick={() => setViewingPaper(p)}
                      className="btn-secondary px-3 py-1.5 text-xs font-semibold inline-flex items-center gap-1"
                    >
                      <Eye className="w-3.5 h-3.5" /> View Paper
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {viewingPaper && (
        <Modal
          open={Boolean(viewingPaper)}
          onClose={() => setViewingPaper(null)}
          title={`Past Paper · ${viewingPaper.subject}`}
          maxWidth="max-w-2xl"
        >
          <div className="space-y-4">
            <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-3">
              <div className="flex items-center gap-3">
                <img
                  src={db.settings.logoUrl}
                  alt={db.settings.schoolName}
                  className="w-10 h-10 object-contain"
                  referrerPolicy="no-referrer"
                />
                <div>
                  <p className="text-sm font-bold">{db.settings.schoolName}</p>
                  <p className="text-xs text-[var(--text-secondary)]">
                    {db.classes.find((c) => c.id === viewingPaper.classId)?.name} · {viewingPaper.subject} ({viewingPaper.setVariant || 'Set A'})
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 no-print">
                <button
                  type="button"
                  onClick={() =>
                    void exportQuestionPaperPDF({
                      school: db.settings,
                      className: db.classes.find((c) => c.id === viewingPaper.classId)?.name || viewingPaper.classId,
                      subject: viewingPaper.subject,
                      setVariant: viewingPaper.setVariant,
                      totalMarks: viewingPaper.totalMarks,
                      durationMins: viewingPaper.durationMins,
                      questionsText: viewingPaper.questionsText,
                    })
                  }
                  className="btn-secondary px-3 py-1.5 text-xs font-semibold inline-flex items-center gap-1"
                >
                  <Download className="w-3.5 h-3.5" /> Download PDF
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="btn-primary px-3 py-1.5 text-xs font-semibold inline-flex items-center gap-1"
                >
                  <Printer className="w-3.5 h-3.5" /> Print
                </button>
              </div>
            </div>
            <pre className="text-xs whitespace-pre-wrap font-mono p-4 rounded-lg border border-[var(--border-subtle)] bg-[#F9F9F7]">
              {viewingPaper.questionsText}
            </pre>
          </div>
        </Modal>
      )}
    </div>
  );
};

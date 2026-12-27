import React, { useState } from 'react';
import { Lock, Unlock, Printer, CheckCircle2, RotateCcw, Download } from 'lucide-react';
import { useSchool } from '../../context/SchoolContext';
import { ExamPaperRecord } from '../../types/school';
import { Modal, StatusLabel, EmptyState } from '../../components/CommonUI';
import { todayISO } from '../../utils/formatters';
import { exportQuestionPaperPDF } from '../../utils/pdfExporter';

export const PaperApprovalsTab: React.FC = () => {
  const { db, setDb, session, logActivity } = useSchool();
  const [remarksByPaper, setRemarksByPaper] = useState<Record<string, string>>({});

  const queue = db.examPapers.filter(
    (p) => p.status === 'Submitted' || p.status === 'Revision Requested' || p.status === 'Drafted'
  );

  const moderate = (p: ExamPaperRecord, nextStatus: 'Approved' | 'Revision Requested') => {
    const stamp = `${todayISO()} ${new Date().toTimeString().slice(0, 5)}`;
    const note = (remarksByPaper[p.id] || '').trim() || (nextStatus === 'Approved' ? 'Approved by Exam Cell' : 'Please revise questions');
    const clsName = db.classes.find((c) => c.id === p.classId)?.name || p.classId;

    setDb((prev) => ({
      ...prev,
      examPapers: prev.examPapers.map((x) =>
        x.id === p.id
          ? {
              ...x,
              status: nextStatus,
              moderationRemarks: note,
              revisions: [
                {
                  id: `rev-${Date.now()}`,
                  version: (x.revisions?.length || 0) + 1,
                  timestamp: stamp,
                  actor: session?.displayName || 'Admin',
                  role: session?.subRoleLabel || 'Admin',
                  action: nextStatus,
                  remarks: note,
                },
                ...(x.revisions || []),
              ],
            }
          : x
      ),
      paperAccessLogs: [
        {
          id: `pal-${Date.now()}`,
          paperId: p.id,
          paperLabel: `${clsName} — ${p.subject} (${p.setVariant || 'Set A'})`,
          actor: session?.displayName || 'Admin',
          role: session?.subRoleLabel || 'Admin',
          action: 'Updated',
          timestamp: stamp,
          note: `${nextStatus}: ${note}`,
        },
        ...(prev.paperAccessLogs || []),
      ],
    }));
    logActivity(`Paper ${nextStatus}`, `${clsName} ${p.subject} — ${note}`);
  };

  return (
    <div className="space-y-4">
      {queue.length === 0 ? (
        <EmptyState title="Moderation queue is clear" description="All submitted papers have been reviewed and approved." />
      ) : (
        queue.map((p) => {
          const cls = db.classes.find((c) => c.id === p.classId);
          const setter = db.teachers.find((t) => t.id === p.setterTeacherId);
          return (
            <div key={p.id} className="surface-card p-5 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h4 className="text-base font-semibold">
                    {cls?.name} · {p.subject} ({p.setVariant || 'Set A'})
                  </h4>
                  <p className="text-xs text-[var(--text-secondary)]">
                    Setter: {setter?.fullName} · {p.totalMarks || 100} marks · {p.durationMins || 120} mins · Checklist:{' '}
                    <strong>{p.syllabusChecklistOk ? 'Verified' : 'Incomplete'}</strong>
                  </p>
                </div>
                <StatusLabel tone={p.status === 'Revision Requested' ? 'danger' : 'warning'} text={p.status} />
              </div>

              <pre className="p-3.5 rounded-[10px] border text-xs font-mono whitespace-pre-wrap bg-white" style={{ borderColor: 'var(--border-subtle)' }}>
                {p.questionsText || 'No question text entered yet.'}
              </pre>

              <div className="flex flex-col sm:flex-row gap-2 pt-1">
                <input
                  value={remarksByPaper[p.id] ?? p.moderationRemarks ?? ''}
                  onChange={(e) => setRemarksByPaper((prev) => ({ ...prev, [p.id]: e.target.value }))}
                  placeholder="Moderation remarks or revision instructions..."
                  className="themed-input flex-1 px-3 py-2 text-xs"
                />
                <button
                  type="button"
                  onClick={() => moderate(p, 'Revision Requested')}
                  className="btn-secondary px-3.5 py-2 text-xs font-semibold inline-flex items-center gap-1"
                  style={{ color: 'var(--status-danger)' }}
                >
                  <RotateCcw className="w-3.5 h-3.5" /> Request Revision
                </button>
                <button
                  type="button"
                  onClick={() => moderate(p, 'Approved')}
                  className="btn-success px-3.5 py-2 text-xs font-semibold inline-flex items-center gap-1"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" /> Approve Paper
                </button>
              </div>
            </div>
          );
        })
      )}
    </div>
  );
};

export const PaperLockedReleaseTab: React.FC = () => {
  const { db, setDb, session, logActivity } = useSchool();
  const [unlockTarget, setUnlockTarget] = useState<ExamPaperRecord | null>(null);
  const [unlockReason, setUnlockReason] = useState('');
  const [previewPaper, setPreviewPaper] = useState<ExamPaperRecord | null>(null);

  const stampNow = () => `${todayISO()} ${new Date().toTimeString().slice(0, 5)}`;

  const lockOrRelease = (p: ExamPaperRecord, nextStatus: 'Locked' | 'Released') => {
    const ts = stampNow();
    const clsName = db.classes.find((c) => c.id === p.classId)?.name || p.classId;
    setDb((prev) => ({
      ...prev,
      examPapers: prev.examPapers.map((x) =>
        x.id === p.id
          ? {
              ...x,
              status: nextStatus,
              lockedBy: session?.displayName || 'Admin',
              lockedAt: ts,
            }
          : x
      ),
      paperAccessLogs: [
        {
          id: `pal-${Date.now()}`,
          paperId: p.id,
          paperLabel: `${clsName} — ${p.subject} (${p.setVariant || 'Set A'})`,
          actor: session?.displayName || 'Admin',
          role: session?.subRoleLabel || 'Admin',
          action: nextStatus === 'Released' ? 'Released' : 'Updated',
          timestamp: ts,
          note: `Marked ${nextStatus}`,
        },
        ...(prev.paperAccessLogs || []),
      ],
    }));
    logActivity(`Paper ${nextStatus}`, `${clsName} ${p.subject} marked ${nextStatus}`);
  };

  const handleConfirmUnlock = (e: React.FormEvent) => {
    e.preventDefault();
    if (!unlockTarget || !unlockReason.trim()) return;
    const ts = stampNow();
    const clsName = db.classes.find((c) => c.id === unlockTarget.classId)?.name || unlockTarget.classId;

    setDb((prev) => ({
      ...prev,
      examPapers: prev.examPapers.map((x) =>
        x.id === unlockTarget.id ? { ...x, status: 'Approved', moderationRemarks: `Unlocked: ${unlockReason.trim()}` } : x
      ),
      paperAccessLogs: [
        {
          id: `pal-${Date.now()}`,
          paperId: unlockTarget.id,
          paperLabel: `${clsName} — ${unlockTarget.subject}`,
          actor: session?.displayName || 'Admin',
          role: session?.subRoleLabel || 'Admin',
          action: 'Unlocked',
          timestamp: ts,
          note: unlockReason.trim(),
        },
        ...(prev.paperAccessLogs || []),
      ],
    }));
    logActivity('Locked Paper Unlocked', `${clsName} ${unlockTarget.subject} — Reason: ${unlockReason.trim()}`);
    setUnlockTarget(null);
    setUnlockReason('');
  };

  const openWatermarkedPreview = (p: ExamPaperRecord) => {
    const ts = stampNow();
    const clsName = db.classes.find((c) => c.id === p.classId)?.name || p.classId;
    setDb((prev) => ({
      ...prev,
      paperAccessLogs: [
        {
          id: `pal-${Date.now()}`,
          paperId: p.id,
          paperLabel: `${clsName} — ${p.subject}`,
          actor: session?.displayName || 'Admin',
          role: session?.subRoleLabel || 'Admin',
          action: 'Viewed',
          timestamp: ts,
          note: 'Opened watermarked master print preview',
        },
        ...(prev.paperAccessLogs || []),
      ],
    }));
    setPreviewPaper(p);
  };

  const eligible = db.examPapers.filter(
    (p) => p.status === 'Approved' || p.status === 'Locked' || p.status === 'Printed' || p.status === 'Released'
  );

  return (
    <div className="space-y-5">
      <div className="surface-card overflow-x-auto">
        <div className="px-4 py-3 border-b border-[var(--border-subtle)]">
          <h3 className="text-sm font-semibold">Locked Papers &amp; Scheduled Release Controls</h3>
          <p className="text-xs text-[var(--text-secondary)]">
            Locked papers cannot be edited by faculty. Unlocking requires a logged audit reason.
          </p>
        </div>
        <table className="w-full text-sm">
          <thead>
            <tr className="table-header-row border-b border-[var(--border-subtle)] text-left text-xs">
              <th className="py-2.5 px-4">Class &amp; Subject</th>
              <th className="py-2.5 px-4">Set</th>
              <th className="py-2.5 px-4">Scheduled Release</th>
              <th className="py-2.5 px-4">Lock Owner</th>
              <th className="py-2.5 px-4">Status</th>
              <th className="py-2.5 px-4 text-right">Security Actions</th>
            </tr>
          </thead>
          <tbody>
            {eligible.map((p) => {
              const cls = db.classes.find((c) => c.id === p.classId);
              return (
                <tr key={p.id} className="table-body-row">
                  <td className="py-2.5 px-4 font-semibold">{cls?.name} · {p.subject}</td>
                  <td className="py-2.5 px-4 text-xs">{p.setVariant || 'Set A'}</td>
                  <td className="py-2.5 px-4">
                    <input
                      type="datetime-local"
                      value={p.releaseAt || ''}
                      onChange={(e) =>
                        setDb((prev) => ({
                          ...prev,
                          examPapers: prev.examPapers.map((x) =>
                            x.id === p.id ? { ...x, releaseAt: e.target.value } : x
                          ),
                        }))
                      }
                      className="themed-input px-2 py-1 text-xs font-mono-num"
                    />
                  </td>
                  <td className="py-2.5 px-4 text-xs text-[var(--text-secondary)]">
                    {p.lockedBy ? `${p.lockedBy} (${p.lockedAt || ''})` : '—'}
                  </td>
                  <td className="py-2.5 px-4">
                    <StatusLabel tone={p.status === 'Released' ? 'success' : 'info'} text={p.status} />
                  </td>
                  <td className="py-2.5 px-4 text-right whitespace-nowrap space-x-1.5">
                    {p.status === 'Approved' && (
                      <button
                        type="button"
                        onClick={() => lockOrRelease(p, 'Locked')}
                        className="btn-primary px-2.5 py-1 text-[11px] font-semibold inline-flex items-center gap-1"
                      >
                        <Lock className="w-3 h-3" /> Lock
                      </button>
                    )}
                    {p.status === 'Locked' && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setUnlockTarget(p);
                            setUnlockReason('');
                          }}
                          className="btn-secondary px-2.5 py-1 text-[11px] font-semibold inline-flex items-center gap-1"
                        >
                          <Unlock className="w-3 h-3" /> Unlock
                        </button>
                        <button
                          type="button"
                          onClick={() => lockOrRelease(p, 'Released')}
                          className="btn-success px-2.5 py-1 text-[11px] font-semibold"
                        >
                          Release for Exam
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      onClick={() => openWatermarkedPreview(p)}
                      className="btn-secondary px-2.5 py-1 text-[11px] font-semibold inline-flex items-center gap-1"
                    >
                      <Printer className="w-3 h-3" /> Master Preview
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Audit Log */}
      <div className="surface-card overflow-x-auto">
        <div className="px-4 py-3 border-b border-[var(--border-subtle)]">
          <h3 className="text-sm font-semibold">Paper Security &amp; Access Audit Trail</h3>
        </div>
        <table className="w-full text-xs">
          <thead>
            <tr className="table-header-row border-b border-[var(--border-subtle)] text-left">
              <th className="py-2.5 px-4">Timestamp</th>
              <th className="py-2.5 px-4">Paper</th>
              <th className="py-2.5 px-4">Actor</th>
              <th className="py-2.5 px-4">Action</th>
              <th className="py-2.5 px-4">Details</th>
            </tr>
          </thead>
          <tbody>
            {(db.paperAccessLogs || []).slice(0, 20).map((lg) => (
              <tr key={lg.id} className="table-body-row">
                <td className="py-2 px-4 font-mono-num">{lg.timestamp}</td>
                <td className="py-2 px-4 font-medium">{lg.paperLabel}</td>
                <td className="py-2 px-4">{lg.actor} ({lg.role})</td>
                <td className="py-2 px-4 font-semibold">{lg.action}</td>
                <td className="py-2 px-4 text-[var(--text-secondary)]">{lg.note || '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Modal open={!!unlockTarget} onClose={() => setUnlockTarget(null)} title="Unlock Locked Question Paper" maxWidth="max-w-md">
        <form onSubmit={handleConfirmUnlock} className="space-y-3 text-xs">
          <p className="text-[var(--text-secondary)]">Provide an audit reason for unlocking this question paper:</p>
          <textarea
            required
            rows={3}
            value={unlockReason}
            onChange={(e) => setUnlockReason(e.target.value)}
            placeholder="e.g., Fix typo in Question 3 numerical value..."
            className="themed-input w-full px-3 py-2 text-sm"
          />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setUnlockTarget(null)} className="btn-secondary px-4 py-2 font-semibold">Cancel</button>
            <button type="submit" disabled={!unlockReason.trim()} className="btn-primary px-4 py-2 font-semibold disabled:opacity-40">Unlock Paper</button>
          </div>
        </form>
      </Modal>

      <Modal open={!!previewPaper} onClose={() => setPreviewPaper(null)} title="Confidential Master Question Paper" maxWidth="max-w-2xl">
        {previewPaper && (
          <div className="bg-white text-[#1E2229] space-y-5 p-2">
            <div className="flex items-center justify-between border-b border-[#1E2229] pb-3">
              <div className="flex items-center gap-3">
                <img src={db.settings.logoUrl} alt={db.settings.schoolName} className="w-12 h-12 object-contain" referrerPolicy="no-referrer" />
                <div>
                  <h2 className="text-base font-bold">{db.settings.schoolName}</h2>
                  <p className="text-xs text-[#6B7078]">
                    {db.classes.find((c) => c.id === previewPaper.classId)?.name} · {previewPaper.subject} ({previewPaper.setVariant || 'Set A'})
                  </p>
                </div>
              </div>
              <div className="text-right text-xs">
                <p><strong>Max Marks:</strong> {previewPaper.totalMarks || 100}</p>
                <p><strong>Time Allowed:</strong> {previewPaper.durationMins || 120} mins</p>
                <div className="flex items-center justify-end gap-1.5 mt-1 no-print">
                  <button
                    type="button"
                    onClick={() =>
                      void exportQuestionPaperPDF({
                        school: db.settings,
                        className: db.classes.find((c) => c.id === previewPaper.classId)?.name || previewPaper.classId,
                        subject: previewPaper.subject,
                        setVariant: previewPaper.setVariant,
                        totalMarks: previewPaper.totalMarks,
                        durationMins: previewPaper.durationMins,
                        questionsText: previewPaper.questionsText,
                        watermark:
                          db.paperSettings?.autoWatermarkOnPrint !== false
                            ? `CONFIDENTIAL · ${db.settings.schoolName} · Printed by ${session?.displayName || 'Exam Cell'} · ${stampNow()}`
                            : undefined,
                      })
                    }
                    className="btn-secondary px-3 py-1 text-xs inline-flex items-center gap-1"
                  >
                    <Download className="w-3 h-3" /> Download PDF
                  </button>
                  <button type="button" onClick={() => window.print()} className="btn-primary px-3 py-1 text-xs inline-flex items-center gap-1">
                    <Printer className="w-3 h-3" /> Print
                  </button>
                </div>
              </div>
            </div>

            <pre className="text-xs font-mono whitespace-pre-wrap leading-relaxed min-h-[200px]">
              {previewPaper.questionsText}
            </pre>

            {db.paperSettings?.autoWatermarkOnPrint !== false && (
              <div className="border-t border-dashed border-[#D9D9D3] pt-2 text-[11px] text-[#6B7078] flex justify-between font-mono-num">
                <span>CONFIDENTIAL · {db.settings.schoolName}</span>
                <span>Printed by: {session?.displayName || 'Exam Cell'} · {stampNow()}</span>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
};

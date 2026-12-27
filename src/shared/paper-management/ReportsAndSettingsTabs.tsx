import React from 'react';
import { Download } from 'lucide-react';
import { useSchool } from '../../context/SchoolContext';
import { PaperSettings } from '../../types/school';
import { exportToCSV } from '../../utils/formatters';

export const PaperReportsTab: React.FC = () => {
  const { db } = useSchool();

  const statuses = [
    'Not Started',
    'In Progress',
    'Submitted',
    'Revision Requested',
    'Approved',
    'Locked',
    'Printed',
    'Released',
    'Checked',
    'Archived',
  ];

  const statusCounts = statuses.map((st) => ({
    status: st,
    count: db.examPapers.filter((p) => p.status === st).length,
  }));

  const totalPrintedCopies = (db.paperPrintRecords || []).reduce((s, r) => s + r.copiesPrinted, 0);

  return (
    <div className="space-y-5">
      <div className="surface-card p-4 flex items-center justify-between">
        <div>
          <h3 className="text-sm font-semibold">Examination Cell Tabular Reports</h3>
          <p className="text-xs text-[var(--text-secondary)]">
            Readiness status across {db.examPapers.length} papers · {totalPrintedCopies} sealed copies printed.
          </p>
        </div>
        <button
          type="button"
          onClick={() =>
            exportToCSV(
              'paper_readiness_report',
              ['Class', 'Subject', 'Set', 'Setter', 'Due Date', 'Status', 'Printed Copies'],
              db.examPapers.map((p) => [
                db.classes.find((c) => c.id === p.classId)?.name || p.classId,
                p.subject,
                p.setVariant || 'Set A',
                db.teachers.find((t) => t.id === p.setterTeacherId)?.fullName || 'Unassigned',
                p.dueDate || '-',
                p.status,
                p.printCount,
              ])
            )
          }
          className="btn-secondary px-3 py-1.5 text-xs font-semibold inline-flex items-center gap-1"
        >
          <Download className="w-3.5 h-3.5" /> Export Readiness CSV
        </button>
      </div>

      {/* Status Breakdown Table (Zero charts) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="surface-card overflow-x-auto">
          <div className="px-4 py-3 border-b border-[var(--border-subtle)]">
            <h4 className="text-sm font-semibold">Workflow Stage Count</h4>
          </div>
          <table className="w-full text-xs">
            <thead>
              <tr className="table-header-row border-b border-[var(--border-subtle)] text-left">
                <th className="py-2.5 px-4">Stage</th>
                <th className="py-2.5 px-4 text-right">Papers Count</th>
              </tr>
            </thead>
            <tbody>
              {statusCounts.map((row) => (
                <tr key={row.status} className="table-body-row">
                  <td className="py-2 px-4 font-medium">{row.status}</td>
                  <td className="py-2 px-4 text-right font-mono-num font-bold">{row.count}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="surface-card overflow-x-auto">
          <div className="px-4 py-3 border-b border-[var(--border-subtle)]">
            <h4 className="text-sm font-semibold">Checking &amp; Recheck Summary</h4>
          </div>
          <table className="w-full text-xs">
            <thead>
              <tr className="table-header-row border-b border-[var(--border-subtle)] text-left">
                <th className="py-2.5 px-4">Metric</th>
                <th className="py-2.5 px-4 text-right">Count</th>
              </tr>
            </thead>
            <tbody>
              <tr className="table-body-row">
                <td className="py-2 px-4">Assigned Checking Tasks</td>
                <td className="py-2 px-4 text-right font-mono-num font-bold">{(db.checkerAssignments || []).length}</td>
              </tr>
              <tr className="table-body-row">
                <td className="py-2 px-4">Completed / Marks Synced</td>
                <td className="py-2 px-4 text-right font-mono-num font-bold">
                  {(db.checkerAssignments || []).filter((c) => c.status === 'Completed' || c.status === 'Marks Synced').length}
                </td>
              </tr>
              <tr className="table-body-row">
                <td className="py-2 px-4">Recheck Requests Pending</td>
                <td className="py-2 px-4 text-right font-mono-num font-bold">
                  {(db.recheckRequests || []).filter((r) => r.status === 'Pending' || r.status === 'In Review').length}
                </td>
              </tr>
              <tr className="table-body-row">
                <td className="py-2 px-4">Recheck Marks Updated</td>
                <td className="py-2 px-4 text-right font-mono-num font-bold">
                  {(db.recheckRequests || []).filter((r) => r.status === 'Updated').length}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export const PaperSettingsTab: React.FC = () => {
  const { db, setDb } = useSchool();
  const s: PaperSettings = db.paperSettings || {
    defaultTotalMarks: 100,
    defaultDurationMins: 120,
    allowSetsABC: true,
    requireModerationBeforeLock: true,
    autoWatermarkOnPrint: true,
    enablePastPapersForStudents: true,
    lateSubmissionAlertHours: 24,
  };

  const update = (patch: Partial<PaperSettings>) => {
    setDb((prev) => ({
      ...prev,
      paperSettings: { ...s, ...patch },
    }));
  };

  return (
    <div className="surface-card p-5 space-y-4 max-w-3xl text-xs">
      <h3 className="text-base font-semibold text-[var(--text-main)]">Paper Management &amp; Security Policy</h3>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div>
          <label className="block font-semibold mb-1">Default Total Marks</label>
          <input
            type="number"
            value={s.defaultTotalMarks}
            onChange={(e) => update({ defaultTotalMarks: Number(e.target.value) })}
            className="themed-input w-full px-3 py-2 font-mono-num"
          />
        </div>
        <div>
          <label className="block font-semibold mb-1">Default Duration (Mins)</label>
          <input
            type="number"
            value={s.defaultDurationMins}
            onChange={(e) => update({ defaultDurationMins: Number(e.target.value) })}
            className="themed-input w-full px-3 py-2 font-mono-num"
          />
        </div>
        <div>
          <label className="block font-semibold mb-1">Late Submission Alert (Hours)</label>
          <input
            type="number"
            value={s.lateSubmissionAlertHours}
            onChange={(e) => update({ lateSubmissionAlertHours: Number(e.target.value) })}
            className="themed-input w-full px-3 py-2 font-mono-num"
          />
        </div>
      </div>

      <div className="space-y-2.5 pt-2 border-t border-[var(--border-subtle)]">
        <label className="flex items-center gap-2.5 cursor-pointer">
          <input type="checkbox" checked={s.allowSetsABC} onChange={(e) => update({ allowSetsABC: e.target.checked })} />
          <span>Allow Set A / Set B / Set C paper variants</span>
        </label>
        <label className="flex items-center gap-2.5 cursor-pointer">
          <input type="checkbox" checked={s.requireModerationBeforeLock} onChange={(e) => update({ requireModerationBeforeLock: e.target.checked })} />
          <span>Require Admin / Principal approval before locking</span>
        </label>
        <label className="flex items-center gap-2.5 cursor-pointer">
          <input type="checkbox" checked={s.autoWatermarkOnPrint} onChange={(e) => update({ autoWatermarkOnPrint: e.target.checked })} />
          <span>Automatically print confidentiality watermark with staff name &amp; timestamp</span>
        </label>
        <label className="flex items-center gap-2.5 cursor-pointer">
          <input type="checkbox" checked={s.enablePastPapersForStudents} onChange={(e) => update({ enablePastPapersForStudents: e.target.checked })} />
          <span>Allow Students &amp; Parents to view Released Past Papers in Student Portal</span>
        </label>
      </div>
    </div>
  );
};

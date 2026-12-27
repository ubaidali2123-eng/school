import React, { useState } from 'react';
import { ShieldAlert } from 'lucide-react';
import { useSchool } from '../../context/SchoolContext';
import { PaperPlanningTab, PapersBuilderTab } from './PlanningAndPapersTabs';
import { PaperApprovalsTab, PaperLockedReleaseTab } from './ApprovalsAndLockTabs';
import { PaperPrintingTab, ExamDayOperationsTab } from './PrintingAndExamDayTabs';
import { PaperCheckingTab, PaperRecheckTab, PaperArchiveTab } from './CheckingRecheckArchiveTabs';
import { PaperReportsTab, PaperSettingsTab } from './ReportsAndSettingsTabs';

type PaperTab =
  | 'planning'
  | 'papers'
  | 'approvals'
  | 'locked-release'
  | 'printing'
  | 'exam-day'
  | 'checking'
  | 'recheck'
  | 'archive'
  | 'reports'
  | 'settings';

const PAPER_TABS: { id: PaperTab; label: string }[] = [
  { id: 'planning', label: 'Planning' },
  { id: 'papers', label: 'Papers' },
  { id: 'approvals', label: 'Approvals' },
  { id: 'locked-release', label: 'Locked and Release' },
  { id: 'printing', label: 'Printing' },
  { id: 'exam-day', label: 'Exam Day' },
  { id: 'checking', label: 'Checking' },
  { id: 'recheck', label: 'Recheck' },
  { id: 'archive', label: 'Archive' },
  { id: 'reports', label: 'Reports' },
  { id: 'settings', label: 'Settings' },
];

export const PaperManagementAdmin: React.FC = () => {
  const { db, session, hasPermission } = useSchool();
  const [activeTab, setActiveTab] = useState<PaperTab>('planning');

  const canManagePapers =
    session?.portal === 'admin' &&
    (hasPermission('manage_exams') || hasPermission('manage_academics'));

  if (!canManagePapers) {
    return (
      <div className="surface-card p-6 flex items-start gap-3">
        <ShieldAlert className="w-5 h-5 shrink-0 mt-0.5" style={{ color: 'var(--status-danger)' }} />
        <div>
          <h3 className="text-sm font-semibold">Access Restricted</h3>
          <p className="text-xs mt-1" style={{ color: 'var(--text-secondary)' }}>
            Only authorized Exam Cell or Academic administrators can manage the full paper lifecycle.
          </p>
        </div>
      </div>
    );
  }

  const pendingApprovalsCount = db.examPapers.filter((p) => p.status === 'Submitted').length;
  const lockedCount = db.examPapers.filter((p) => p.status === 'Locked' || p.status === 'Printed').length;
  const pendingRechecksCount = (db.recheckRequests || []).filter(
    (r) => r.status === 'Pending' || r.status === 'In Review'
  ).length;
  const archivedCount = db.examPapers.filter((p) => p.status === 'Archived').length;

  return (
    <div className="space-y-5">
      {/* Compact Flat Summary Boxes (Zero charts, zero gradients) */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="surface-card p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
            Total Papers
          </p>
          <p className="text-2xl font-bold font-mono-num mt-1">{db.examPapers.length}</p>
        </div>
        <div className="surface-card p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
            Pending Approval
          </p>
          <p className="text-2xl font-bold font-mono-num mt-1">{pendingApprovalsCount}</p>
        </div>
        <div className="surface-card p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
            Locked / Printed
          </p>
          <p className="text-2xl font-bold font-mono-num mt-1">{lockedCount}</p>
        </div>
        <div className="surface-card p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
            Open Rechecks · Archived
          </p>
          <p className="text-2xl font-bold font-mono-num mt-1">
            {pendingRechecksCount} <span className="text-sm font-normal text-[var(--text-secondary)]">/ {archivedCount}</span>
          </p>
        </div>
      </div>

      {/* 11-Tab Horizontal Bar */}
      <div className="surface-card p-1.5 flex flex-wrap gap-1">
        {PAPER_TABS.map((t) => {
          const active = activeTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className="px-3 py-2 rounded-[8px] text-xs font-semibold transition-colors"
              style={
                active
                  ? { backgroundColor: 'var(--btn-primary-bg)', color: '#FFFFFF' }
                  : { color: 'var(--text-secondary)' }
              }
            >
              {t.label}
              {t.id === 'approvals' && pendingApprovalsCount > 0 ? ` (${pendingApprovalsCount})` : ''}
              {t.id === 'recheck' && pendingRechecksCount > 0 ? ` (${pendingRechecksCount})` : ''}
            </button>
          );
        })}
      </div>

      {activeTab === 'planning' && <PaperPlanningTab />}
      {activeTab === 'papers' && <PapersBuilderTab />}
      {activeTab === 'approvals' && <PaperApprovalsTab />}
      {activeTab === 'locked-release' && <PaperLockedReleaseTab />}
      {activeTab === 'printing' && <PaperPrintingTab />}
      {activeTab === 'exam-day' && <ExamDayOperationsTab />}
      {activeTab === 'checking' && <PaperCheckingTab />}
      {activeTab === 'recheck' && <PaperRecheckTab />}
      {activeTab === 'archive' && <PaperArchiveTab />}
      {activeTab === 'reports' && <PaperReportsTab />}
      {activeTab === 'settings' && <PaperSettingsTab />}
    </div>
  );
};

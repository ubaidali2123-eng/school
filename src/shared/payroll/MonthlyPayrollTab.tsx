import React, { useState } from 'react';
import { CheckCircle2, Download, Lock, Unlock, Printer } from 'lucide-react';
import { useSchool } from '../../context/SchoolContext';
import { PayrollRunRow } from '../../types/school';
import { formatPKR, todayISO, exportToCSV, exportToExcelXLS } from '../../utils/formatters';
import { exportTablePDF } from '../../utils/pdfExporter';
import { Modal, StatusLabel, EmptyState } from '../../components/CommonUI';
import { PersonAvatar } from '../../components/Avatar';
import {
  computeAllowancesSum,
  computeAttendanceDeduction,
  computeTaxFromSlabs,
} from './payrollCalculations';
import { SalarySlipPrint } from './SalarySlipPrint';

export const MonthlyPayrollTab: React.FC = () => {
  const { db, setDb, session, logActivity } = useSchool();
  const [month, setMonth] = useState('2026-12');
  const [statusFilter, setStatusFilter] = useState<'All' | PayrollRunRow['status']>('All');
  const [search, setSearch] = useState('');
  const [slipRow, setSlipRow] = useState<PayrollRunRow | null>(null);

  // Unlock reason modal
  const [unlockTarget, setUnlockTarget] = useState<PayrollRunRow | null>(null);
  const [unlockReason, setUnlockReason] = useState('');

  // Pay confirmation modal (select method)
  const [payTarget, setPayTarget] = useState<PayrollRunRow | null>(null);
  const [payMethod, setPayMethod] = useState<'Bank' | 'Cash' | 'JazzCash' | 'Easypaisa'>('Bank');

  const monthRows = db.payrollRuns.filter((r) => r.month === month);
  const filteredRows = monthRows.filter((r) => {
    if (statusFilter !== 'All' && r.status !== statusFilter) return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      return r.staffName.toLowerCase().includes(q) || r.role.toLowerCase().includes(q);
    }
    return true;
  });

  const totalPayroll = monthRows.reduce((s, r) => s + r.netPayable, 0);
  const paidRows = monthRows.filter((r) => r.status === 'Paid');
  const paidSum = paidRows.reduce((s, r) => s + r.netPayable, 0);
  const pendingSum = Math.max(0, totalPayroll - paidSum);

  const generateMonthSheet = () => {
    const existingIds = new Set(monthRows.map((r) => r.staffId));
    const settings = db.payrollSettings;

    const newRows: PayrollRunRow[] = db.salarySetups
      .filter((s) => !s.archived && s.status !== 'Left' && !existingIds.has(s.staffId))
      .map((s) => {
        const allowTotal = computeAllowancesSum(s);
        const attMonth = db.teacherAttendance.filter(
          (a) => a.teacherId === s.staffId && a.date.startsWith(month)
        );
        const lateDays = attMonth.filter((a) => a.status === 'Late').length;
        const leaveDays = attMonth.filter((a) => a.status === 'On Leave').length;
        const absentDays = 0;
        const presentDays = Math.max(0, (settings.daysInMonth || 30) - 4 - lateDays - leaveDays - absentDays);

        const attDed = computeAttendanceDeduction(absentDays, lateDays, leaveDays, s.basicSalary, settings);
        const bonusAdj = (db.payrollAdjustments || [])
          .filter(
            (adj) =>
              adj.month === month &&
              adj.staffId === s.staffId &&
              (adj.category === 'Bonus' || adj.category === 'Arrears' || adj.category === 'Overtime')
          )
          .reduce((sum, a) => sum + a.amount, 0);

        const activeLoan = (db.advanceRequests || []).find(
          (a) => a.staffId === s.staffId && a.status === 'Approved' && a.balanceRemaining > 0
        );
        const loanDed = activeLoan
          ? Math.min(activeLoan.monthlyInstallment || s.advanceLoanInstallment, activeLoan.balanceRemaining)
          : s.advanceLoanInstallment || 0;

        const gross = s.basicSalary + allowTotal + bonusAdj;
        const taxDed = computeTaxFromSlabs(gross, settings);
        const eobiDed =
          settings.eobiPct && settings.eobiPct > 0
            ? Math.round((s.basicSalary * settings.eobiPct) / 100)
            : settings.eobiFixed || 0;
        const pfDed =
          s.providentFund !== undefined
            ? s.providentFund
            : Math.round((s.basicSalary * (settings.pfPct || 0)) / 100);
        const otherDed = (s.otherDeduction || 0) + (s.deductions || 0);

        const totalDed = attDed + loanDed + taxDed + eobiDed + pfDed + otherDed;
        const net = Math.max(0, gross - totalDed);

        return {
          id: `pr-${month}-${s.staffId}`,
          month,
          staffId: s.staffId,
          staffName: s.staffName,
          role: s.role,
          basic: s.basicSalary,
          allowances: allowTotal,
          houseRent: s.houseRent,
          medical: s.medical,
          transport: s.transport,
          costOfLiving: s.costOfLiving,
          inchargeAllowance: s.inchargeAllowance,
          extraDuty: s.extraDuty,
          attendanceDeduction: attDed,
          loanDeduction: loanDed,
          taxEobiDeduction: taxDed + eobiDed,
          eobiDeduction: eobiDed,
          pfDeduction: pfDed,
          taxDeduction: taxDed,
          otherDeduction: otherDed,
          presentDays,
          lateDays,
          absentDays,
          leaveDays,
          bonus: bonusAdj,
          netPayable: net,
          status: 'Draft',
          paymentMethod: s.paymentMethod || 'Bank',
        };
      });

    if (newRows.length > 0) {
      setDb((prev) => ({ ...prev, payrollRuns: [...prev.payrollRuns, ...newRows] }));
      logActivity('Payroll Generated', `Generated ${newRows.length} payroll entries for ${month}`);
    }
  };

  const updateRowStatus = (row: PayrollRunRow, nextStatus: PayrollRunRow['status']) => {
    setDb((prev) => ({
      ...prev,
      payrollRuns: prev.payrollRuns.map((r) =>
        r.id === row.id ? { ...r, status: nextStatus } : r
      ),
    }));
    logActivity(`Payroll ${nextStatus}`, `${row.staffName} (${row.month}) marked ${nextStatus}`);
  };

  const handleConfirmUnlock = (e: React.FormEvent) => {
    e.preventDefault();
    if (!unlockTarget || !unlockReason.trim()) return;
    const stamp = `${todayISO()} ${new Date().toTimeString().slice(0, 5)}`;
    setDb((prev) => ({
      ...prev,
      payrollRuns: prev.payrollRuns.map((r) =>
        r.id === unlockTarget.id
          ? {
              ...r,
              status: 'Approved',
              unlockReason: unlockReason.trim(),
              unlockedBy: session?.displayName || 'Admin',
              unlockedAt: stamp,
            }
          : r
      ),
    }));
    logActivity(
      'Payroll Unlocked',
      `Unlocked ${unlockTarget.staffName} (${unlockTarget.month}) — Reason: ${unlockReason.trim()}`
    );
    setUnlockTarget(null);
    setUnlockReason('');
  };

  const markRowPaid = (row: PayrollRunRow, method: 'Bank' | 'Cash' | 'JazzCash' | 'Easypaisa') => {
    const today = todayISO();
    setDb((prev) => {
      const nextAdvances = (prev.advanceRequests || []).map((adv) => {
        if (adv.staffId === row.staffId && adv.status === 'Approved' && adv.balanceRemaining > 0 && row.loanDeduction > 0) {
          const nextBal = Math.max(0, adv.balanceRemaining - row.loanDeduction);
          return {
            ...adv,
            balanceRemaining: nextBal,
            status: nextBal === 0 ? ('Settled' as const) : adv.status,
          };
        }
        return adv;
      });

      return {
        ...prev,
        payrollRuns: prev.payrollRuns.map((r) =>
          r.id === row.id ? { ...r, status: 'Paid', paidAt: today, paymentMethod: method } : r
        ),
        advanceRequests: nextAdvances,
      };
    });
    logActivity('Salary Paid', `Paid ${row.staffName} (${formatPKR(row.netPayable)}) for ${row.month} via ${method}`);
  };

  const approveAllDrafts = () => {
    const drafts = monthRows.filter((r) => r.status === 'Draft');
    if (drafts.length === 0) return;
    setDb((prev) => ({
      ...prev,
      payrollRuns: prev.payrollRuns.map((r) =>
        r.month === month && r.status === 'Draft' ? { ...r, status: 'Approved' } : r
      ),
    }));
    logActivity('Bulk Payroll Approved', `Approved ${drafts.length} draft salaries for ${month}`);
  };

  const payAllApproved = () => {
    const today = todayISO();
    const payable = monthRows.filter((r) => r.status === 'Approved' || r.status === 'Locked');
    if (payable.length === 0) return;
    setDb((prev) => ({
      ...prev,
      payrollRuns: prev.payrollRuns.map((r) =>
        r.month === month && (r.status === 'Approved' || r.status === 'Locked')
          ? { ...r, status: 'Paid', paidAt: today, paymentMethod: r.paymentMethod || 'Bank' }
          : r
      ),
    }));
    logActivity('Bulk Payroll Disbursed', `Marked ${payable.length} approved/locked salaries Paid for ${month}`);
  };

  const exportRows = (type: 'csv' | 'xls' | 'pdf') => {
    const headers = ['Staff Name', 'Role', 'Basic (PKR)', 'Allowances', 'Bonus', 'Deductions', 'Net Payable', 'Status', 'Method', 'Paid Date'];
    const data = filteredRows.map((r) => {
      const ded = r.attendanceDeduction + r.loanDeduction + r.taxEobiDeduction + (r.pfDeduction || 0) + (r.otherDeduction || 0);
      return [
        r.staffName,
        r.role,
        r.basic,
        r.allowances,
        r.bonus,
        ded,
        r.netPayable,
        r.status,
        r.paymentMethod || 'Bank',
        r.paidAt || '-',
      ];
    });
    if (type === 'csv') exportToCSV(`payroll_${month}`, headers, data);
    else if (type === 'xls') exportToExcelXLS(`payroll_${month}`, `${db.settings.schoolName} - Payroll (${month})`, headers, data);
    else {
      void exportTablePDF({
        filename: `payroll_${month}`,
        school: db.settings,
        title: `MONTHLY PAYROLL LEDGER (${month})`,
        subtitle: `Filter: ${statusFilter}${search.trim() ? ` · Search: "${search.trim()}"` : ''}`,
        headers,
        rows: data,
        orientation: 'landscape',
        summaryItems: [
          { label: 'Total Month Net', value: formatPKR(totalPayroll) },
          { label: 'Disbursed (Paid)', value: formatPKR(paidSum) },
          { label: 'Remaining Payable', value: formatPKR(pendingSum) },
          { label: 'Staff Paid', value: `${paidRows.length} / ${monthRows.length}` },
        ],
      });
    }
  };

  return (
    <div className="space-y-5">
      {/* 4 Flat White KPI Metric Boxes (zero charts/gradients) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="surface-card p-4">
          <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--text-secondary)]">
            Total Month Net
          </p>
          <p className="text-2xl font-bold font-mono-num text-[var(--text-main)] mt-1">
            {formatPKR(totalPayroll)}
          </p>
        </div>
        <div className="surface-card p-4">
          <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--text-secondary)]">
            Disbursed (Paid)
          </p>
          <p className="text-2xl font-bold font-mono-num text-[var(--status-success)] mt-1">
            {formatPKR(paidSum)}
          </p>
        </div>
        <div className="surface-card p-4">
          <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--text-secondary)]">
            Remaining Payable
          </p>
          <p className="text-2xl font-bold font-mono-num text-[var(--status-warning)] mt-1">
            {formatPKR(pendingSum)}
          </p>
        </div>
        <div className="surface-card p-4">
          <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--text-secondary)]">
            Staff Paid Count
          </p>
          <p className="text-2xl font-bold font-mono-num text-[var(--text-main)] mt-1">
            {paidRows.length} / {monthRows.length}
          </p>
        </div>
      </div>

      {/* Controls Bar */}
      <div className="surface-card p-4 flex flex-wrap items-center justify-between gap-3 no-print">
        <div className="flex flex-wrap items-center gap-2">
          <label className="text-xs font-semibold text-[var(--text-main)]">Month:</label>
          <input
            type="month"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            className="themed-input px-3 py-1.5 text-xs"
          />
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'All' | PayrollRunRow['status'])}
            className="themed-input px-3 py-1.5 text-xs"
          >
            <option value="All">All Statuses</option>
            <option value="Draft">Draft</option>
            <option value="Approved">Approved</option>
            <option value="Locked">Locked</option>
            <option value="Paid">Paid</option>
          </select>
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search staff..."
            className="themed-input px-3 py-1.5 text-xs w-44"
          />
          <button type="button" onClick={generateMonthSheet} className="btn-secondary px-3 py-1.5 text-xs font-semibold">
            Generate Sheet
          </button>
        </div>

        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={approveAllDrafts} className="btn-secondary px-3 py-1.5 text-xs font-semibold">
            Approve All Drafts
          </button>
          <button type="button" onClick={payAllApproved} className="btn-success px-3 py-1.5 text-xs font-semibold">
            Pay Approved
          </button>
          <button
            type="button"
            onClick={() => exportRows('csv')}
            className="btn-secondary px-3 py-1.5 text-xs font-semibold inline-flex items-center gap-1"
          >
            <Download className="w-3.5 h-3.5" /> CSV
          </button>
          <button
            type="button"
            onClick={() => exportRows('xls')}
            className="btn-success px-3 py-1.5 text-xs font-semibold inline-flex items-center gap-1"
          >
            <Download className="w-3.5 h-3.5" /> Excel
          </button>
          <button
            type="button"
            onClick={() => exportRows('pdf')}
            className="btn-primary px-3 py-1.5 text-xs font-semibold inline-flex items-center gap-1"
          >
            <Download className="w-3.5 h-3.5" /> PDF
          </button>
        </div>
      </div>

      {/* Ledger Table */}
      {filteredRows.length === 0 ? (
        <EmptyState
          title={`No payroll rows for ${month}`}
          description="Click Generate Sheet to compute monthly salaries, attendance deductions, tax slabs, EOBI/PF, and advance installments."
          actionLabel="Generate Sheet"
          onAction={generateMonthSheet}
        />
      ) : (
        <div className="surface-card overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="table-header-row border-b border-[var(--border-subtle)] text-left text-xs">
                <th className="py-3 px-4">Staff Member</th>
                <th className="py-3 px-4">Role</th>
                <th className="py-3 px-4 text-right">Basic</th>
                <th className="py-3 px-4 text-right">Allowances + Bonus</th>
                <th className="py-3 px-4 text-right">Deductions</th>
                <th className="py-3 px-4 text-right">Net Payable</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredRows.map((r) => {
                const setup = db.salarySetups.find((s) => s.staffId === r.staffId);
                const teacher = db.teachers.find((t) => t.id === r.staffId);
                const photo = teacher?.photoUrl || setup?.photoUrl;
                const totalDed =
                  r.attendanceDeduction + r.loanDeduction + r.taxEobiDeduction + (r.pfDeduction || 0) + (r.otherDeduction || 0);

                return (
                  <tr key={r.id} className="table-body-row">
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2.5">
                        <PersonAvatar name={r.staffName} photoUrl={photo} size="sm" />
                        <div>
                          <p className="font-semibold text-[var(--text-main)]">{r.staffName}</p>
                          <p className="text-[11px] text-[var(--text-secondary)]">
                            {r.paidAt
                              ? `Paid ${r.paidAt} (${r.paymentMethod || 'Bank'})`
                              : r.unlockReason
                                ? `Unlocked: ${r.unlockReason}`
                                : `Attendance: ${r.presentDays ?? 26}P · ${r.lateDays ?? 0}L`}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-xs text-[var(--text-secondary)]">{r.role}</td>
                    <td className="py-3 px-4 text-right font-mono-num">{formatPKR(r.basic)}</td>
                    <td className="py-3 px-4 text-right font-mono-num text-[var(--status-success)]">
                      +{formatPKR(r.allowances + r.bonus)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono-num text-[var(--status-danger)]">
                      -{formatPKR(totalDed)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono-num font-bold">{formatPKR(r.netPayable)}</td>
                    <td className="py-3 px-4">
                      <StatusLabel
                        tone={r.status === 'Paid' ? 'success' : r.status === 'Locked' || r.status === 'Approved' ? 'info' : 'warning'}
                        text={r.status}
                      />
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap space-x-1.5">
                      {r.status === 'Draft' && (
                        <button
                          type="button"
                          onClick={() => updateRowStatus(r, 'Approved')}
                          className="btn-info px-2.5 py-1 text-[11px] font-semibold"
                        >
                          Approve
                        </button>
                      )}
                      {r.status === 'Approved' && (
                        <button
                          type="button"
                          onClick={() => updateRowStatus(r, 'Locked')}
                          className="btn-secondary px-2.5 py-1 text-[11px] font-semibold inline-flex items-center gap-1"
                        >
                          <Lock className="w-3 h-3" /> Lock
                        </button>
                      )}
                      {r.status === 'Locked' && (
                        <button
                          type="button"
                          onClick={() => {
                            setUnlockTarget(r);
                            setUnlockReason('');
                          }}
                          className="btn-secondary px-2.5 py-1 text-[11px] font-semibold inline-flex items-center gap-1"
                        >
                          <Unlock className="w-3 h-3" /> Unlock
                        </button>
                      )}
                      {r.status !== 'Paid' && (
                        <button
                          type="button"
                          onClick={() => {
                            setPayTarget(r);
                            setPayMethod(r.paymentMethod || setup?.paymentMethod || 'Bank');
                          }}
                          className="btn-success px-2.5 py-1 text-[11px] font-semibold inline-flex items-center gap-1"
                        >
                          <CheckCircle2 className="w-3 h-3" /> Pay
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setSlipRow(r)}
                        className="btn-secondary px-2.5 py-1 text-[11px] font-semibold inline-flex items-center gap-1"
                      >
                        <Printer className="w-3 h-3" /> Slip
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Unlock Reason Modal */}
      <Modal
        open={!!unlockTarget}
        onClose={() => setUnlockTarget(null)}
        title={`Unlock Locked Payroll · ${unlockTarget?.staffName || ''}`}
        maxWidth="max-w-md"
      >
        <form onSubmit={handleConfirmUnlock} className="space-y-4 text-xs">
          <p style={{ color: 'var(--text-secondary)' }}>
            Unlocking a locked salary record is audited. Enter the reason for unlocking:
          </p>
          <textarea
            required
            rows={3}
            value={unlockReason}
            onChange={(e) => setUnlockReason(e.target.value)}
            placeholder="e.g., Correcting overtime or approved leave adjustment..."
            className="themed-input w-full px-3 py-2 text-sm"
          />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setUnlockTarget(null)} className="btn-secondary px-4 py-2 font-semibold">
              Cancel
            </button>
            <button type="submit" disabled={!unlockReason.trim()} className="btn-primary px-4 py-2 font-semibold disabled:opacity-40">
              Confirm Unlock
            </button>
          </div>
        </form>
      </Modal>

      {/* Record Payment Modal */}
      <Modal
        open={!!payTarget}
        onClose={() => setPayTarget(null)}
        title={`Disburse Salary · ${payTarget?.staffName || ''}`}
        maxWidth="max-w-md"
      >
        {payTarget && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              markRowPaid(payTarget, payMethod);
              setPayTarget(null);
            }}
            className="space-y-4 text-xs"
          >
            <div className="p-3 rounded-[10px] border flex items-center justify-between" style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-subtle)' }}>
              <span>Net Salary ({payTarget.month})</span>
              <strong className="text-base font-mono-num">{formatPKR(payTarget.netPayable)}</strong>
            </div>
            <div>
              <label className="block font-semibold mb-1">Payment Method</label>
              <select
                value={payMethod}
                onChange={(e) => setPayMethod(e.target.value as 'Bank' | 'Cash' | 'JazzCash' | 'Easypaisa')}
                className="themed-input w-full px-3 py-2 text-sm"
              >
                <option value="Bank">Bank Transfer</option>
                <option value="Cash">Cash Disbursement</option>
                <option value="JazzCash">JazzCash</option>
                <option value="Easypaisa">Easypaisa</option>
              </select>
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setPayTarget(null)} className="btn-secondary px-4 py-2 font-semibold">
                Cancel
              </button>
              <button type="submit" className="btn-success px-4 py-2 font-semibold">
                Confirm Paid ({todayISO()})
              </button>
            </div>
          </form>
        )}
      </Modal>

      <SalarySlipPrint row={slipRow} onClose={() => setSlipRow(null)} />
    </div>
  );
};

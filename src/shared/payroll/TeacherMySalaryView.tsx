import React, { useState } from 'react';
import { Printer, Send } from 'lucide-react';
import { useSchool } from '../../context/SchoolContext';
import { PayrollRunRow, Teacher } from '../../types/school';
import { formatPKR, todayISO } from '../../utils/formatters';
import { StatusLabel, EmptyState } from '../../components/CommonUI';
import { SalarySlipPrint } from './SalarySlipPrint';

export const TeacherMySalaryView: React.FC<{ teacher: Teacher }> = ({ teacher }) => {
  const { db, setDb, logActivity } = useSchool();
  const [slipRow, setSlipRow] = useState<PayrollRunRow | null>(null);

  const [advType, setAdvType] = useState<'Advance' | 'Loan'>('Advance');
  const [advAmount, setAdvAmount] = useState(10000);
  const [advInstallment, setAdvInstallment] = useState(2000);
  const [advReason, setAdvReason] = useState('');
  const [submittedMsg, setSubmittedMsg] = useState('');

  // Teacher only sees own Approved, Locked, or Paid slips (never Draft)
  const mySlips = db.payrollRuns
    .filter((r) => r.staffId === teacher.id && r.status !== 'Draft')
    .sort((a, b) => b.month.localeCompare(a.month));

  const myAdvances = (db.advanceRequests || []).filter((a) => a.staffId === teacher.id);

  const handleRequestAdvance = (e: React.FormEvent) => {
    e.preventDefault();
    if (!advReason.trim() || advAmount <= 0) return;
    setDb((prev) => ({
      ...prev,
      advanceRequests: [
        {
          id: `adv-${Date.now()}`,
          staffId: teacher.id,
          staffName: teacher.fullName,
          type: advType,
          requestedAmount: advAmount,
          approvedAmount: 0,
          monthlyInstallment: Math.min(advAmount, Math.max(500, advInstallment)),
          balanceRemaining: 0,
          reason: advReason.trim(),
          status: 'Pending',
          requestedAt: todayISO(),
        },
        ...(prev.advanceRequests || []),
      ],
    }));
    logActivity('Advance Request Submitted', `${teacher.fullName} requested ${formatPKR(advAmount)} (${advType})`);
    setAdvReason('');
    setSubmittedMsg('Advance request submitted for Accounts/Admin approval.');
  };

  return (
    <div className="space-y-6">
      {submittedMsg && (
        <div
          className="px-4 py-2.5 rounded-[10px] border text-sm font-medium"
          style={{ backgroundColor: 'var(--portal-accent-soft)', borderColor: 'var(--portal-accent)', color: 'var(--text-main)' }}
        >
          {submittedMsg}
        </div>
      )}

      {/* Published / Paid Salary Slips */}
      <div className="surface-card overflow-x-auto">
        <div className="px-5 py-4 border-b border-[var(--border-subtle)]">
          <h2 className="text-base font-semibold">My Salary Slips</h2>
          <p className="text-xs text-[var(--text-secondary)]">
            Read-only record of your approved and paid monthly salary statements.
          </p>
        </div>
        {mySlips.length === 0 ? (
          <div className="p-6">
            <EmptyState
              title="No published salary slips yet"
              description="Salary slips appear here once approved or paid by Administration."
            />
          </div>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="table-header-row border-b border-[var(--border-subtle)] text-left text-xs">
                <th className="py-3 px-4">Month</th>
                <th className="py-3 px-4 text-right">Basic</th>
                <th className="py-3 px-4 text-right">Allowances + Bonus</th>
                <th className="py-3 px-4 text-right">Deductions</th>
                <th className="py-3 px-4 text-right">Net Payable</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Slip</th>
              </tr>
            </thead>
            <tbody>
              {mySlips.map((r) => {
                const ded = r.attendanceDeduction + r.loanDeduction + r.taxEobiDeduction + (r.pfDeduction || 0) + (r.otherDeduction || 0);
                return (
                  <tr key={r.id} className="table-body-row">
                    <td className="py-3 px-4 font-mono-num font-semibold">{r.month}</td>
                    <td className="py-3 px-4 text-right font-mono-num">{formatPKR(r.basic)}</td>
                    <td className="py-3 px-4 text-right font-mono-num text-[var(--status-success)]">
                      +{formatPKR(r.allowances + r.bonus)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono-num text-[var(--status-danger)]">
                      -{formatPKR(ded)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono-num font-bold">{formatPKR(r.netPayable)}</td>
                    <td className="py-3 px-4">
                      <StatusLabel tone={r.status === 'Paid' ? 'success' : 'info'} text={r.status} />
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => setSlipRow(r)}
                        className="btn-secondary px-2.5 py-1 text-xs font-semibold inline-flex items-center gap-1"
                      >
                        <Printer className="w-3.5 h-3.5" /> View / Print
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* Advance Request Form + History */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <form onSubmit={handleRequestAdvance} className="surface-card p-5 space-y-4">
          <h3 className="text-base font-semibold">Request Salary Advance or Loan</h3>
          <div className="grid grid-cols-3 gap-3 text-xs">
            <div>
              <label className="block font-semibold mb-1">Type</label>
              <select value={advType} onChange={(e) => setAdvType(e.target.value as 'Advance' | 'Loan')} className="themed-input w-full px-2.5 py-2">
                <option value="Advance">Advance</option>
                <option value="Loan">Loan</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold mb-1">Amount (PKR)</label>
              <input type="number" min={1000} value={advAmount} onChange={(e) => setAdvAmount(Number(e.target.value))} className="themed-input w-full px-2.5 py-2 font-mono-num" />
            </div>
            <div>
              <label className="block font-semibold mb-1">Installment / Mo</label>
              <input type="number" min={500} value={advInstallment} onChange={(e) => setAdvInstallment(Number(e.target.value))} className="themed-input w-full px-2.5 py-2 font-mono-num" />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Reason</label>
            <textarea
              rows={2}
              required
              value={advReason}
              onChange={(e) => setAdvReason(e.target.value)}
              placeholder="Explain reason for advance/loan request..."
              className="themed-input w-full px-3 py-2 text-sm"
            />
          </div>
          <button type="submit" className="btn-primary px-4 py-2 text-xs font-semibold inline-flex items-center gap-1.5">
            <Send className="w-3.5 h-3.5" /> Submit Advance Request
          </button>
        </form>

        <div className="surface-card p-5 space-y-3">
          <h3 className="text-base font-semibold">My Advance &amp; Loan History</h3>
          {myAdvances.length === 0 ? (
            <p className="text-xs text-[var(--text-secondary)]">No advance or loan requests submitted.</p>
          ) : (
            <div className="divide-y divide-[var(--border-subtle)]">
              {myAdvances.map((a) => (
                <div key={a.id} className="py-2.5 first:pt-0 last:pb-0 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold">
                      {a.type} · <span className="font-mono-num">{formatPKR(a.requestedAmount)}</span>
                    </p>
                    <p className="text-xs text-[var(--text-secondary)]">
                      {a.reason} · Remaining: <strong className="font-mono-num">{formatPKR(a.balanceRemaining)}</strong>
                    </p>
                  </div>
                  <StatusLabel
                    tone={a.status === 'Settled' || a.status === 'Approved' ? 'success' : a.status === 'Rejected' ? 'danger' : 'warning'}
                    text={a.status}
                  />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <SalarySlipPrint row={slipRow} onClose={() => setSlipRow(null)} />
    </div>
  );
};

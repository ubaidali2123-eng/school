import React, { useState } from 'react';
import { Plus } from 'lucide-react';
import { useSchool } from '../../context/SchoolContext';
import { SalaryAdvanceLoan } from '../../types/school';
import { formatPKR, todayISO } from '../../utils/formatters';
import { Modal, StatusLabel, EmptyState } from '../../components/CommonUI';

export const AdvancesLoansTab: React.FC = () => {
  const { db, setDb, logActivity } = useSchool();
  const [newOpen, setNewOpen] = useState(false);
  const [staffId, setStaffId] = useState(db.salarySetups[0]?.staffId || '');
  const [type, setType] = useState<'Advance' | 'Loan'>('Advance');
  const [amount, setAmount] = useState(15000);
  const [installment, setInstallment] = useState(2500);
  const [reason, setReason] = useState('');

  const requests = db.advanceRequests || [];

  const handleDecision = (req: SalaryAdvanceLoan, decision: 'Approved' | 'Rejected') => {
    const today = todayISO();
    setDb((prev) => ({
      ...prev,
      advanceRequests: (prev.advanceRequests || []).map((a) =>
        a.id === req.id
          ? {
              ...a,
              status: decision,
              approvedAmount: decision === 'Approved' ? req.requestedAmount : 0,
              balanceRemaining: decision === 'Approved' ? req.requestedAmount : 0,
              decidedAt: today,
            }
          : a
      ),
      salarySetups:
        decision === 'Approved'
          ? prev.salarySetups.map((s) =>
              s.staffId === req.staffId
                ? { ...s, advanceLoanInstallment: (s.advanceLoanInstallment || 0) + req.monthlyInstallment }
                : s
            )
          : prev.salarySetups,
    }));
    logActivity(`Advance/Loan ${decision}`, `${req.staffName} (${formatPKR(req.requestedAmount)})`);
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const staff = db.salarySetups.find((s) => s.staffId === staffId);
    if (!staff || amount <= 0) return;
    const today = todayISO();
    const rec: SalaryAdvanceLoan = {
      id: `adv-${Date.now()}`,
      staffId: staff.staffId,
      staffName: staff.staffName,
      type,
      requestedAmount: amount,
      approvedAmount: amount,
      monthlyInstallment: Math.min(amount, Math.max(500, installment)),
      balanceRemaining: amount,
      reason: reason.trim() || 'Admin issued advance/loan',
      status: 'Approved',
      requestedAt: today,
      decidedAt: today,
    };

    setDb((prev) => ({
      ...prev,
      advanceRequests: [rec, ...(prev.advanceRequests || [])],
      salarySetups: prev.salarySetups.map((s) =>
        s.staffId === staff.staffId
          ? { ...s, advanceLoanInstallment: (s.advanceLoanInstallment || 0) + rec.monthlyInstallment }
          : s
      ),
    }));
    logActivity('Loan Issued', `Issued ${type} of ${formatPKR(amount)} to ${staff.staffName}`);
    setNewOpen(false);
    setReason('');
  };

  return (
    <div className="space-y-4">
      <div className="surface-card p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold">Staff Advances &amp; Salary Loans</h3>
          <p className="text-xs text-[var(--text-secondary)]">
            Approved monthly installments automatically deduct on monthly payroll runs until balance reaches PKR 0.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setNewOpen(true)}
          className="btn-primary px-3.5 py-2 text-xs font-semibold inline-flex items-center gap-1.5"
        >
          <Plus className="w-3.5 h-3.5" />
          New Advance / Loan
        </button>
      </div>

      {requests.length === 0 ? (
        <EmptyState title="No advances or loans" description="Create an advance or approve teacher requests from this tab." />
      ) : (
        <div className="surface-card overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="table-header-row border-b border-[var(--border-subtle)] text-left text-xs">
                <th className="py-3 px-4">Staff</th>
                <th className="py-3 px-4">Type</th>
                <th className="py-3 px-4 text-right">Requested</th>
                <th className="py-3 px-4 text-right">Installment / Mo</th>
                <th className="py-3 px-4 text-right">Balance Remaining</th>
                <th className="py-3 px-4">Reason</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {requests.map((a) => (
                <tr key={a.id} className="table-body-row">
                  <td className="py-3 px-4 font-semibold">{a.staffName}</td>
                  <td className="py-3 px-4 text-xs">{a.type}</td>
                  <td className="py-3 px-4 text-right font-mono-num">{formatPKR(a.requestedAmount)}</td>
                  <td className="py-3 px-4 text-right font-mono-num">{formatPKR(a.monthlyInstallment)}</td>
                  <td className="py-3 px-4 text-right font-mono-num font-bold">{formatPKR(a.balanceRemaining)}</td>
                  <td className="py-3 px-4 text-xs text-[var(--text-secondary)] max-w-xs">{a.reason}</td>
                  <td className="py-3 px-4">
                    <StatusLabel
                      tone={a.status === 'Settled' || a.status === 'Approved' ? 'success' : a.status === 'Rejected' ? 'danger' : 'warning'}
                      text={a.status}
                    />
                  </td>
                  <td className="py-3 px-4 text-right whitespace-nowrap space-x-1.5">
                    {a.status === 'Pending' && (
                      <>
                        <button
                          type="button"
                          onClick={() => handleDecision(a, 'Approved')}
                          className="btn-success px-2.5 py-1 text-[11px] font-semibold"
                        >
                          Approve
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDecision(a, 'Rejected')}
                          className="btn-danger px-2.5 py-1 text-[11px] font-semibold"
                        >
                          Reject
                        </button>
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal open={newOpen} onClose={() => setNewOpen(false)} title="Issue Staff Advance / Loan" maxWidth="max-w-md">
        <form onSubmit={handleCreate} className="space-y-3 text-xs">
          <div>
            <label className="block font-semibold mb-1">Staff Member</label>
            <select value={staffId} onChange={(e) => setStaffId(e.target.value)} className="themed-input w-full px-3 py-2 text-sm">
              {db.salarySetups.filter((s) => !s.archived).map((s) => (
                <option key={s.staffId} value={s.staffId}>
                  {s.staffName} ({s.role})
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="block font-semibold mb-1">Type</label>
              <select value={type} onChange={(e) => setType(e.target.value as 'Advance' | 'Loan')} className="themed-input w-full px-2.5 py-2">
                <option value="Advance">Advance</option>
                <option value="Loan">Loan</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold mb-1">Amount (PKR)</label>
              <input type="number" min={500} value={amount} onChange={(e) => setAmount(Number(e.target.value))} className="themed-input w-full px-2.5 py-2 font-mono-num" />
            </div>
            <div>
              <label className="block font-semibold mb-1">Monthly Ded.</label>
              <input type="number" min={500} value={installment} onChange={(e) => setInstallment(Number(e.target.value))} className="themed-input w-full px-2.5 py-2 font-mono-num" />
            </div>
          </div>
          <div>
            <label className="block font-semibold mb-1">Reason / Purpose</label>
            <input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g., Medical or personal advance" className="themed-input w-full px-3 py-2 text-sm" />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setNewOpen(false)} className="btn-secondary px-4 py-2 font-semibold">Cancel</button>
            <button type="submit" className="btn-primary px-4 py-2 font-semibold">Approve &amp; Issue</button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

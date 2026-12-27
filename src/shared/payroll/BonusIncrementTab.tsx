import React, { useState } from 'react';
import { Plus } from 'lucide-react';
import { useSchool } from '../../context/SchoolContext';
import { PayrollAdjustment } from '../../types/school';
import { formatPKR, todayISO } from '../../utils/formatters';
import { computeAllowancesSum } from './payrollCalculations';

export const BonusIncrementTab: React.FC = () => {
  const { db, setDb, logActivity } = useSchool();
  const [month, setMonth] = useState('2026-12');
  const [staffId, setStaffId] = useState(db.salarySetups[0]?.staffId || '');
  const [category, setCategory] = useState<PayrollAdjustment['category']>('Bonus');
  const [amount, setAmount] = useState(2500);
  const [note, setNote] = useState('');

  const handleAddAdjustment = (e: React.FormEvent) => {
    e.preventDefault();
    const setup = db.salarySetups.find((s) => s.staffId === staffId);
    if (!setup || amount <= 0) return;
    const today = todayISO();

    const adj: PayrollAdjustment = {
      id: `padj-${Date.now()}`,
      month,
      staffId: setup.staffId,
      staffName: setup.staffName,
      category,
      amount,
      note: note.trim() || `${category} adjustment`,
      createdAt: today,
    };

    setDb((prev) => {
      let nextSetups = prev.salarySetups;
      let nextRuns = prev.payrollRuns;

      if (category === 'Increment') {
        const prevNet =
          setup.basicSalary + computeAllowancesSum(setup) - ((setup.providentFund || 0) + (setup.otherDeduction || setup.deductions || 0) + setup.advanceLoanInstallment);
        nextSetups = prev.salarySetups.map((s) =>
          s.staffId === setup.staffId
            ? {
                ...s,
                basicSalary: s.basicSalary + amount,
                incrementHistory: [
                  {
                    date: today,
                    previousNet: prevNet,
                    newNet: prevNet + amount,
                    note: adj.note,
                  },
                  ...s.incrementHistory,
                ],
              }
            : s
        );
      } else {
        // Apply Bonus / Arrears / Overtime to Draft rows in that month
        nextRuns = prev.payrollRuns.map((r) =>
          r.month === month && r.staffId === setup.staffId && r.status === 'Draft'
            ? {
                ...r,
                bonus: r.bonus + amount,
                netPayable: r.netPayable + amount,
              }
            : r
        );
      }

      return {
        ...prev,
        payrollAdjustments: [adj, ...(prev.payrollAdjustments || [])],
        salarySetups: nextSetups,
        payrollRuns: nextRuns,
      };
    });

    logActivity(`Payroll ${category}`, `Added ${formatPKR(amount)} (${category}) for ${setup.staffName}`);
    setNote('');
  };

  const adjustments = db.payrollAdjustments || [];
  const incrementsList = db.salarySetups.flatMap((s) =>
    (s.incrementHistory || []).map((ih, idx) => ({
      id: `${s.id}-ih-${idx}`,
      staffName: s.staffName,
      role: s.role,
      ...ih,
    }))
  );

  return (
    <div className="space-y-5">
      <form onSubmit={handleAddAdjustment} className="surface-card p-5 space-y-3 text-xs">
        <h3 className="text-sm font-semibold text-[var(--text-main)]">
          Record Bonus, Annual Increment, Arrears or Overtime
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
          <div>
            <label className="block font-semibold mb-1">Staff Member</label>
            <select value={staffId} onChange={(e) => setStaffId(e.target.value)} className="themed-input w-full px-3 py-2 text-xs">
              {db.salarySetups.filter((s) => !s.archived).map((s) => (
                <option key={s.staffId} value={s.staffId}>{s.staffName}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block font-semibold mb-1">Category</label>
            <select value={category} onChange={(e) => setCategory(e.target.value as PayrollAdjustment['category'])} className="themed-input w-full px-3 py-2 text-xs">
              <option value="Bonus">Bonus</option>
              <option value="Increment">Basic Salary Increment</option>
              <option value="Arrears">Arrears</option>
              <option value="Overtime">Overtime / Extra Duty</option>
            </select>
          </div>
          <div>
            <label className="block font-semibold mb-1">Effective Month</label>
            <input type="month" value={month} onChange={(e) => setMonth(e.target.value)} className="themed-input w-full px-3 py-2 text-xs" />
          </div>
          <div>
            <label className="block font-semibold mb-1">Amount (PKR)</label>
            <input type="number" min={100} value={amount} onChange={(e) => setAmount(Number(e.target.value))} className="themed-input w-full px-3 py-2 text-xs font-mono-num" />
          </div>
          <button type="submit" className="btn-primary py-2 px-4 text-xs font-semibold inline-flex items-center justify-center gap-1.5">
            <Plus className="w-3.5 h-3.5" /> Apply
          </button>
        </div>
        <div>
          <label className="block font-semibold mb-1">Reason / Remarks</label>
          <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g., Annual performance bonus or board result reward" className="themed-input w-full px-3 py-2 text-xs" />
        </div>
      </form>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="surface-card overflow-x-auto">
          <div className="px-4 py-3 border-b border-[var(--border-subtle)]">
            <h4 className="text-sm font-semibold">Monthly Adjustments Log</h4>
          </div>
          <table className="w-full text-xs">
            <thead>
              <tr className="table-header-row border-b border-[var(--border-subtle)] text-left">
                <th className="py-2.5 px-3">Month</th>
                <th className="py-2.5 px-3">Staff</th>
                <th className="py-2.5 px-3">Type</th>
                <th className="py-2.5 px-3 text-right">Amount</th>
              </tr>
            </thead>
            <tbody>
              {adjustments.map((a) => (
                <tr key={a.id} className="table-body-row">
                  <td className="py-2.5 px-3 font-mono-num">{a.month}</td>
                  <td className="py-2.5 px-3">
                    <p className="font-semibold">{a.staffName}</p>
                    <p className="text-[11px] text-[var(--text-secondary)]">{a.note}</p>
                  </td>
                  <td className="py-2.5 px-3">{a.category}</td>
                  <td className="py-2.5 px-3 text-right font-mono-num font-semibold text-[var(--status-success)]">
                    +{formatPKR(a.amount)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="surface-card overflow-x-auto">
          <div className="px-4 py-3 border-b border-[var(--border-subtle)]">
            <h4 className="text-sm font-semibold">Salary Revision &amp; Increment History</h4>
          </div>
          <table className="w-full text-xs">
            <thead>
              <tr className="table-header-row border-b border-[var(--border-subtle)] text-left">
                <th className="py-2.5 px-3">Date</th>
                <th className="py-2.5 px-3">Staff</th>
                <th className="py-2.5 px-3 text-right">Previous Net</th>
                <th className="py-2.5 px-3 text-right">New Net</th>
              </tr>
            </thead>
            <tbody>
              {incrementsList.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-6 text-center text-[var(--text-secondary)]">
                    No salary revisions logged yet.
                  </td>
                </tr>
              ) : (
                incrementsList.map((ih) => (
                  <tr key={ih.id} className="table-body-row">
                    <td className="py-2.5 px-3 font-mono-num">{ih.date}</td>
                    <td className="py-2.5 px-3">
                      <p className="font-semibold">{ih.staffName}</p>
                      <p className="text-[11px] text-[var(--text-secondary)]">{ih.note}</p>
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono-num">{formatPKR(ih.previousNet)}</td>
                    <td className="py-2.5 px-3 text-right font-mono-num font-semibold">{formatPKR(ih.newNet)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

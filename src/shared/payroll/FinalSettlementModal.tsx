import React, { useState, useEffect } from 'react';
import { useSchool } from '../../context/SchoolContext';
import { StaffSalarySetup, FinalSettlementRecord } from '../../types/school';
import { Modal } from '../../components/CommonUI';
import { formatPKR, todayISO } from '../../utils/formatters';
import { computeAllowancesSum } from './payrollCalculations';

interface FinalSettlementModalProps {
  staff: StaffSalarySetup | null;
  onClose: () => void;
}

export const FinalSettlementModal: React.FC<FinalSettlementModalProps> = ({ staff, onClose }) => {
  const { db, setDb, logActivity } = useSchool();
  const [lastWorkingDate, setLastWorkingDate] = useState(todayISO());
  const [daysWorked, setDaysWorked] = useState(15);
  const [noticeDeduction, setNoticeDeduction] = useState(0);
  const [bonusOrEncashment, setBonusOrEncashment] = useState(0);
  const [notes, setNotes] = useState('');

  const openLoans = staff
    ? (db.advanceRequests || []).filter(
        (a) => a.staffId === staff.staffId && a.status === 'Approved' && a.balanceRemaining > 0
      )
    : [];
  const defaultLoanRecovery = openLoans.reduce((s, l) => s + l.balanceRemaining, 0);
  const [loanRecovery, setLoanRecovery] = useState(defaultLoanRecovery);

  useEffect(() => {
    if (!staff) return;
    setLastWorkingDate(todayISO());
    setDaysWorked(15);
    setNoticeDeduction(0);
    setBonusOrEncashment(0);
    setLoanRecovery(defaultLoanRecovery);
    setNotes('Clearance completed across Academic, Library & Admin.');
  }, [staff, defaultLoanRecovery]);

  if (!staff) return null;

  const grossMonthly = staff.basicSalary + computeAllowancesSum(staff);
  const daysInMonth = Math.max(1, db.payrollSettings.daysInMonth || 30);
  const pendingDaysPay = Math.round((grossMonthly / daysInMonth) * Math.max(0, daysWorked));
  const netSettlement = Math.max(0, pendingDaysPay + bonusOrEncashment - noticeDeduction - loanRecovery);

  const handleSettle = (e: React.FormEvent) => {
    e.preventDefault();
    const record: FinalSettlementRecord = {
      id: `fs-${Date.now()}`,
      staffId: staff.staffId,
      staffName: staff.staffName,
      lastWorkingDate,
      pendingDaysPay,
      noticeDeduction,
      loanRecovery,
      bonusOrLeaveEncashment: bonusOrEncashment,
      netSettlement,
      status: 'Settled',
      settledAt: todayISO(),
      notes: notes.trim(),
    };

    setDb((prev) => ({
      ...prev,
      finalSettlements: [record, ...(prev.finalSettlements || [])],
      salarySetups: prev.salarySetups.map((x) =>
        x.id === staff.id ? { ...x, status: 'Left', archived: true, advanceLoanInstallment: 0 } : x
      ),
      advanceRequests: (prev.advanceRequests || []).map((a) =>
        a.staffId === staff.staffId && a.status === 'Approved'
          ? { ...a, balanceRemaining: 0, status: 'Settled' }
          : a
      ),
    }));

    logActivity(
      'Final Settlement Processed',
      `Settled ${staff.staffName} for ${formatPKR(netSettlement)} (Last working day: ${lastWorkingDate})`
    );
    onClose();
  };

  return (
    <Modal open={!!staff} onClose={onClose} title={`Final Settlement · ${staff.staffName}`} maxWidth="max-w-xl">
      <form onSubmit={handleSettle} className="space-y-4 text-xs">
        <div className="p-3 rounded-[10px] border" style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)' }}>
          <p className="font-semibold text-[var(--text-main)]">
            {staff.staffName} · {staff.role}
          </p>
          <p className="text-[var(--text-secondary)] mt-0.5 font-mono-num">
            Monthly Gross: {formatPKR(grossMonthly)} · Unpaid Loans: {formatPKR(defaultLoanRecovery)}
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block font-semibold mb-1">Last Working Date</label>
            <input
              type="date"
              value={lastWorkingDate}
              onChange={(e) => setLastWorkingDate(e.target.value)}
              className="themed-input w-full px-3 py-2"
            />
          </div>
          <div>
            <label className="block font-semibold mb-1">Pending Worked Days</label>
            <input
              type="number"
              min={0}
              max={31}
              value={daysWorked}
              onChange={(e) => setDaysWorked(Number(e.target.value))}
              className="themed-input w-full px-3 py-2 font-mono-num"
            />
          </div>
          <div>
            <label className="block font-semibold mb-1">Leave Encashment / Bonus (PKR)</label>
            <input
              type="number"
              min={0}
              value={bonusOrEncashment}
              onChange={(e) => setBonusOrEncashment(Number(e.target.value))}
              className="themed-input w-full px-3 py-2 font-mono-num"
            />
          </div>
          <div>
            <label className="block font-semibold mb-1">Notice Period Deduction (PKR)</label>
            <input
              type="number"
              min={0}
              value={noticeDeduction}
              onChange={(e) => setNoticeDeduction(Number(e.target.value))}
              className="themed-input w-full px-3 py-2 font-mono-num"
            />
          </div>
          <div className="col-span-2">
            <label className="block font-semibold mb-1">Loan / Advance Recovery (PKR)</label>
            <input
              type="number"
              min={0}
              value={loanRecovery}
              onChange={(e) => setLoanRecovery(Number(e.target.value))}
              className="themed-input w-full px-3 py-2 font-mono-num"
            />
          </div>
        </div>

        <div>
          <label className="block font-semibold mb-1">Settlement Notes</label>
          <textarea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="themed-input w-full px-3 py-2"
          />
        </div>

        <div className="p-3.5 rounded-[10px] border flex items-center justify-between" style={{ borderColor: 'var(--border-subtle)', backgroundColor: '#FFFFFF' }}>
          <div>
            <p className="text-[var(--text-secondary)]">Pending Days Pay: <strong className="font-mono-num">{formatPKR(pendingDaysPay)}</strong></p>
            <p className="text-sm font-bold mt-0.5">Net Full &amp; Final Settlement</p>
          </div>
          <p className="text-xl font-bold font-mono-num" style={{ color: 'var(--status-success)' }}>
            {formatPKR(netSettlement)}
          </p>
        </div>

        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="btn-secondary px-4 py-2 font-semibold">
            Cancel
          </button>
          <button type="submit" className="btn-primary px-4 py-2 font-semibold">
            Finalize &amp; Settle
          </button>
        </div>
      </form>
    </Modal>
  );
};

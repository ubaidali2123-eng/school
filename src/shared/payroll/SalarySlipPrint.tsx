import React from 'react';
import { Printer, Download } from 'lucide-react';
import { useSchool } from '../../context/SchoolContext';
import { PayrollRunRow } from '../../types/school';
import { formatPKR } from '../../utils/formatters';
import { Modal } from '../../components/CommonUI';
import { PersonAvatar } from '../../components/Avatar';
import { numberToPKRWords } from './payrollCalculations';
import { exportSalarySlipPDF } from '../../utils/pdfExporter';

interface SalarySlipPrintProps {
  row: PayrollRunRow | null;
  onClose: () => void;
}

export const SalarySlipPrint: React.FC<SalarySlipPrintProps> = ({ row, onClose }) => {
  const { db } = useSchool();
  if (!row) return null;

  const staffSetup = db.salarySetups.find((s) => s.staffId === row.staffId);
  const teacher = db.teachers.find((t) => t.id === row.staffId);
  const photoUrl = teacher?.photoUrl || staffSetup?.photoUrl || '';

  const houseRent = row.houseRent ?? staffSetup?.houseRent ?? 0;
  const medical = row.medical ?? staffSetup?.medical ?? 0;
  const transport = row.transport ?? staffSetup?.transport ?? 0;
  const costOfLiving = row.costOfLiving ?? staffSetup?.costOfLiving ?? 0;
  const incharge = row.inchargeAllowance ?? staffSetup?.inchargeAllowance ?? 0;
  const extraDuty = row.extraDuty ?? staffSetup?.extraDuty ?? 0;
  const hasItemizedAllow = houseRent + medical + transport + costOfLiving + incharge + extraDuty > 0;

  const eobi = row.eobiDeduction ?? 0;
  const pf = row.pfDeduction ?? 0;
  const tax = row.taxDeduction ?? Math.max(0, row.taxEobiDeduction - eobi);
  const otherDed = row.otherDeduction ?? 0;
  const totalEarnings = row.basic + row.allowances + row.bonus;
  const totalDeductions = row.attendanceDeduction + row.loanDeduction + tax + eobi + pf + otherDed;

  return (
    <Modal open={!!row} onClose={onClose} title="Official Salary Slip (A4)" maxWidth="max-w-3xl">
      <div className="bg-white text-[#1E2229] space-y-5 p-2">
        {/* School Header */}
        <div className="flex items-start justify-between border-b border-[#1E2229] pb-4 gap-4">
          <div className="flex items-center gap-3.5">
            <img
              src={db.settings.logoUrl}
              alt={db.settings.schoolName}
              className="w-14 h-14 object-contain"
              referrerPolicy="no-referrer"
            />
            <div>
              <h2 className="text-lg font-bold text-[#1E2229]">{db.settings.schoolName}</h2>
              <p className="text-xs text-[#6B7078]">{db.settings.address}</p>
              <p className="text-xs text-[#6B7078]">
                {db.settings.phone} · Reg: {db.settings.registrationNumber}
              </p>
            </div>
          </div>
          <div className="text-right space-y-1">
            <p className="text-xs font-bold uppercase tracking-wider text-[#1E2229]">Payslip · {row.month}</p>
            <p className="text-xs text-[#6B7078]">Status: <strong>{row.status}</strong></p>
            <div className="flex items-center justify-end gap-2 mt-1 no-print">
              <button
                type="button"
                onClick={() =>
                  void exportSalarySlipPDF({
                    school: db.settings,
                    row,
                    teacher,
                    staffSetup,
                    netInWords: numberToPKRWords(row.netPayable),
                  })
                }
                className="btn-secondary px-3 py-1.5 text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" />
                Download PDF
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="btn-primary px-3 py-1.5 text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <Printer className="w-3.5 h-3.5" />
                Print A4 Slip
              </button>
            </div>
          </div>
        </div>

        {/* Employee Summary */}
        <div className="flex flex-wrap items-center justify-between gap-4 p-3.5 border border-[#D9D9D3] rounded-[10px]">
          <div className="flex items-center gap-3">
            <PersonAvatar name={row.staffName} photoUrl={photoUrl} size="lg" />
            <div>
              <p className="text-sm font-bold text-[#1E2229]">{row.staffName}</p>
              <p className="text-xs text-[#6B7078]">{row.role} · {staffSetup?.department || 'Faculty'}</p>
              <p className="text-[11px] font-mono-num text-[#6B7078] mt-0.5">
                ID: {teacher?.employeeId || row.staffId} · Pay Mode: {row.paymentMethod || staffSetup?.paymentMethod || 'Bank'}
              </p>
            </div>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs text-center">
            <div className="px-2.5 py-1.5 border border-[#E6E6E1] rounded">
              <span className="text-[#6B7078] block">Present</span>
              <strong className="font-mono-num">{row.presentDays ?? 26}d</strong>
            </div>
            <div className="px-2.5 py-1.5 border border-[#E6E6E1] rounded">
              <span className="text-[#6B7078] block">Late</span>
              <strong className="font-mono-num">{row.lateDays ?? 0}d</strong>
            </div>
            <div className="px-2.5 py-1.5 border border-[#E6E6E1] rounded">
              <span className="text-[#6B7078] block">Leave</span>
              <strong className="font-mono-num">{row.leaveDays ?? 0}d</strong>
            </div>
            <div className="px-2.5 py-1.5 border border-[#E6E6E1] rounded">
              <span className="text-[#6B7078] block">Absent</span>
              <strong className="font-mono-num">{row.absentDays ?? 0}d</strong>
            </div>
          </div>
        </div>

        {/* Two-column Earnings & Deductions */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <table className="w-full border border-[#D9D9D3]">
            <thead>
              <tr className="bg-[#F3F3F0] border-b border-[#D9D9D3] text-left">
                <th className="p-2.5 font-semibold">Earnings</th>
                <th className="p-2.5 font-semibold text-right">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E6E6E1]">
              <tr><td className="p-2">Basic Salary</td><td className="p-2 text-right font-mono-num">{formatPKR(row.basic)}</td></tr>
              {hasItemizedAllow ? (
                <>
                  {houseRent > 0 && <tr><td className="p-2">House Rent Allowance</td><td className="p-2 text-right font-mono-num">{formatPKR(houseRent)}</td></tr>}
                  {medical > 0 && <tr><td className="p-2">Medical Allowance</td><td className="p-2 text-right font-mono-num">{formatPKR(medical)}</td></tr>}
                  {transport > 0 && <tr><td className="p-2">Transport Allowance</td><td className="p-2 text-right font-mono-num">{formatPKR(transport)}</td></tr>}
                  {costOfLiving > 0 && <tr><td className="p-2">Cost of Living Allowance</td><td className="p-2 text-right font-mono-num">{formatPKR(costOfLiving)}</td></tr>}
                  {incharge > 0 && <tr><td className="p-2">Incharge Allowance</td><td className="p-2 text-right font-mono-num">{formatPKR(incharge)}</td></tr>}
                  {extraDuty > 0 && <tr><td className="p-2">Extra Duty Allowance</td><td className="p-2 text-right font-mono-num">{formatPKR(extraDuty)}</td></tr>}
                </>
              ) : (
                <tr><td className="p-2">Fixed Allowances</td><td className="p-2 text-right font-mono-num">{formatPKR(row.allowances)}</td></tr>
              )}
              <tr><td className="p-2">Bonus / Arrears / Overtime</td><td className="p-2 text-right font-mono-num">{formatPKR(row.bonus)}</td></tr>
              <tr className="font-bold bg-[#F9F9F7]">
                <td className="p-2.5">Gross Earnings</td>
                <td className="p-2.5 text-right font-mono-num">{formatPKR(totalEarnings)}</td>
              </tr>
            </tbody>
          </table>

          <table className="w-full border border-[#D9D9D3]">
            <thead>
              <tr className="bg-[#F3F3F0] border-b border-[#D9D9D3] text-left">
                <th className="p-2.5 font-semibold">Deductions</th>
                <th className="p-2.5 font-semibold text-right">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E6E6E1]">
              <tr><td className="p-2">Income Tax</td><td className="p-2 text-right font-mono-num">{formatPKR(tax)}</td></tr>
              <tr><td className="p-2">EOBI Contribution</td><td className="p-2 text-right font-mono-num">{formatPKR(eobi)}</td></tr>
              <tr><td className="p-2">Provident Fund (PF)</td><td className="p-2 text-right font-mono-num">{formatPKR(pf)}</td></tr>
              <tr><td className="p-2">Attendance / Late Deduction</td><td className="p-2 text-right font-mono-num">{formatPKR(row.attendanceDeduction)}</td></tr>
              <tr><td className="p-2">Advance / Loan Installment</td><td className="p-2 text-right font-mono-num">{formatPKR(row.loanDeduction)}</td></tr>
              {otherDed > 0 && <tr><td className="p-2">Other Deductions</td><td className="p-2 text-right font-mono-num">{formatPKR(otherDed)}</td></tr>}
              <tr className="font-bold bg-[#F9F9F7]">
                <td className="p-2.5">Total Deductions</td>
                <td className="p-2.5 text-right font-mono-num">{formatPKR(totalDeductions)}</td>
              </tr>
            </tbody>
          </table>
        </div>

        {/* Net Payable Numerals & Words */}
        <div className="p-4 border-2 border-[#1E2229] rounded-[10px] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <p className="text-[11px] uppercase tracking-wider text-[#6B7078] font-semibold">Net Payable Salary (In Words)</p>
            <p className="text-sm font-semibold text-[#1E2229] mt-0.5">{numberToPKRWords(row.netPayable)}</p>
            {row.paidAt && (
              <p className="text-[11px] text-[#6B7078] mt-1">
                Paid on {row.paidAt} via {row.paymentMethod || 'Bank'}
              </p>
            )}
          </div>
          <div className="text-right">
            <p className="text-[11px] uppercase tracking-wider text-[#6B7078] font-semibold">Net Salary</p>
            <p className="text-2xl font-bold font-mono-num text-[#1E2229]">{formatPKR(row.netPayable)}</p>
          </div>
        </div>

        {/* 3 Signature Lines */}
        <div className="grid grid-cols-3 gap-6 pt-8 text-xs text-center">
          <div className="border-t border-[#1E2229] pt-1.5">Prepared By</div>
          <div className="border-t border-[#1E2229] pt-1.5">Accountant</div>
          <div className="border-t border-[#1E2229] pt-1.5">Principal ({db.settings.principalName})</div>
        </div>
      </div>
    </Modal>
  );
};

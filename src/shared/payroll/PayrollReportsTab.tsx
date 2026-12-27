import React, { useState } from 'react';
import { Download } from 'lucide-react';
import { useSchool } from '../../context/SchoolContext';
import { formatPKR, exportToCSV } from '../../utils/formatters';
import { exportTablePDF } from '../../utils/pdfExporter';

export const PayrollReportsTab: React.FC = () => {
  const { db } = useSchool();
  const [month, setMonth] = useState('2026-12');

  const monthRows = db.payrollRuns.filter((r) => r.month === month);

  // Department breakdown (strictly table, zero charts)
  const deptMap = new Map<string, { count: number; gross: number; ded: number; net: number }>();
  monthRows.forEach((r) => {
    const setup = db.salarySetups.find((s) => s.staffId === r.staffId);
    const dept = setup?.department || 'Faculty';
    const cur = deptMap.get(dept) || { count: 0, gross: 0, ded: 0, net: 0 };
    const gross = r.basic + r.allowances + r.bonus;
    const ded = r.attendanceDeduction + r.loanDeduction + r.taxEobiDeduction + (r.pfDeduction || 0) + (r.otherDeduction || 0);
    deptMap.set(dept, {
      count: cur.count + 1,
      gross: cur.gross + gross,
      ded: cur.ded + ded,
      net: cur.net + r.netPayable,
    });
  });

  const deptRows = Array.from(deptMap.entries());
  const totalTax = monthRows.reduce((s, r) => s + (r.taxDeduction ?? Math.max(0, r.taxEobiDeduction - (r.eobiDeduction || 0))), 0);
  const totalEobi = monthRows.reduce((s, r) => s + (r.eobiDeduction || 0), 0);
  const totalPf = monthRows.reduce((s, r) => s + (r.pfDeduction || 0), 0);
  const totalLoan = monthRows.reduce((s, r) => s + r.loanDeduction, 0);

  return (
    <div className="space-y-5">
      <div className="surface-card p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs">
          <label className="font-semibold">Report Cycle:</label>
          <input type="month" value={month} onChange={(e) => setMonth(e.target.value)} className="themed-input px-3 py-1.5" />
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() =>
              exportToCSV(
                `payroll_register_${month}`,
                ['Staff', 'Role', 'Basic', 'Allowances', 'Bonus', 'Tax', 'EOBI', 'PF', 'Loan', 'Attendance Ded', 'Net Payable', 'Status'],
                monthRows.map((r) => [
                  r.staffName,
                  r.role,
                  r.basic,
                  r.allowances,
                  r.bonus,
                  r.taxDeduction ?? Math.max(0, r.taxEobiDeduction - (r.eobiDeduction || 0)),
                  r.eobiDeduction || 0,
                  r.pfDeduction || 0,
                  r.loanDeduction,
                  r.attendanceDeduction,
                  r.netPayable,
                  r.status,
                ])
              )
            }
            className="btn-secondary px-3 py-1.5 text-xs font-semibold inline-flex items-center gap-1"
          >
            <Download className="w-3.5 h-3.5" /> Export Full Register (CSV)
          </button>
          <button
            type="button"
            onClick={() =>
              void exportTablePDF({
                filename: `payroll_register_${month}`,
                school: db.settings,
                title: `FULL PAYROLL REGISTER (${month})`,
                subtitle: `Monthly statutory tax, EOBI, PF, and net salary disbursement register`,
                headers: ['Staff', 'Role', 'Basic', 'Allowances', 'Bonus', 'Tax', 'EOBI', 'PF', 'Loan', 'Att Ded', 'Net Payable', 'Status'],
                rows: monthRows.map((r) => [
                  r.staffName,
                  r.role,
                  r.basic,
                  r.allowances,
                  r.bonus,
                  r.taxDeduction ?? Math.max(0, r.taxEobiDeduction - (r.eobiDeduction || 0)),
                  r.eobiDeduction || 0,
                  r.pfDeduction || 0,
                  r.loanDeduction,
                  r.attendanceDeduction,
                  r.netPayable,
                  r.status,
                ]),
                orientation: 'landscape',
              })
            }
            className="btn-primary px-3 py-1.5 text-xs font-semibold inline-flex items-center gap-1"
          >
            <Download className="w-3.5 h-3.5" /> Download PDF
          </button>
        </div>
      </div>

      {/* Department Cost Summary Table */}
      <div className="surface-card overflow-x-auto">
        <div className="px-4 py-3 border-b border-[var(--border-subtle)] flex items-center justify-between gap-2">
          <h3 className="text-sm font-semibold">Department Payroll Summary ({month})</h3>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() =>
                exportToCSV(
                  `dept_payroll_${month}`,
                  ['Department', 'Headcount', 'Gross PKR', 'Deductions PKR', 'Net Payable PKR'],
                  deptRows.map(([d, v]) => [d, v.count, v.gross, v.ded, v.net])
                )
              }
              className="text-xs font-semibold hover:underline"
              style={{ color: 'var(--portal-accent)' }}
            >
              Export CSV
            </button>
            <button
              type="button"
              onClick={() =>
                void exportTablePDF({
                  filename: `dept_payroll_${month}`,
                  school: db.settings,
                  title: `DEPARTMENT PAYROLL SUMMARY (${month})`,
                  headers: ['Department', 'Headcount', 'Gross Cost (PKR)', 'Deductions (PKR)', 'Net Disbursal (PKR)'],
                  rows: deptRows.map(([d, v]) => [d, v.count, formatPKR(v.gross), formatPKR(v.ded), formatPKR(v.net)]),
                })
              }
              className="btn-secondary px-2.5 py-1 text-xs font-semibold inline-flex items-center gap-1"
            >
              <Download className="w-3 h-3" /> Download PDF
            </button>
          </div>
        </div>
        <table className="w-full text-sm">
          <thead>
            <tr className="table-header-row border-b border-[var(--border-subtle)] text-left text-xs">
              <th className="py-2.5 px-4">Department</th>
              <th className="py-2.5 px-4 text-right">Staff Count</th>
              <th className="py-2.5 px-4 text-right">Gross Cost</th>
              <th className="py-2.5 px-4 text-right">Deductions</th>
              <th className="py-2.5 px-4 text-right">Net Disbursal</th>
            </tr>
          </thead>
          <tbody>
            {deptRows.map(([dept, stats]) => (
              <tr key={dept} className="table-body-row">
                <td className="py-2.5 px-4 font-semibold">{dept}</td>
                <td className="py-2.5 px-4 text-right font-mono-num">{stats.count}</td>
                <td className="py-2.5 px-4 text-right font-mono-num">{formatPKR(stats.gross)}</td>
                <td className="py-2.5 px-4 text-right font-mono-num text-[var(--status-danger)]">-{formatPKR(stats.ded)}</td>
                <td className="py-2.5 px-4 text-right font-mono-num font-bold">{formatPKR(stats.net)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Statutory & Recovery Ledger Table */}
      <div className="surface-card overflow-x-auto">
        <div className="px-4 py-3 border-b border-[var(--border-subtle)]">
          <h3 className="text-sm font-semibold">Statutory Tax, EOBI, Provident Fund &amp; Loan Recoveries ({month})</h3>
        </div>
        <table className="w-full text-sm">
          <thead>
            <tr className="table-header-row border-b border-[var(--border-subtle)] text-left text-xs">
              <th className="py-2.5 px-4">Deduction Head</th>
              <th className="py-2.5 px-4 text-right">Total Collected ({month})</th>
            </tr>
          </thead>
          <tbody>
            <tr className="table-body-row">
              <td className="py-2.5 px-4 font-medium">Income Tax Withholding</td>
              <td className="py-2.5 px-4 text-right font-mono-num font-semibold">{formatPKR(totalTax)}</td>
            </tr>
            <tr className="table-body-row">
              <td className="py-2.5 px-4 font-medium">EOBI Contribution</td>
              <td className="py-2.5 px-4 text-right font-mono-num font-semibold">{formatPKR(totalEobi)}</td>
            </tr>
            <tr className="table-body-row">
              <td className="py-2.5 px-4 font-medium">Provident Fund (PF)</td>
              <td className="py-2.5 px-4 text-right font-mono-num font-semibold">{formatPKR(totalPf)}</td>
            </tr>
            <tr className="table-body-row">
              <td className="py-2.5 px-4 font-medium">Advance &amp; Loan Installment Recovery</td>
              <td className="py-2.5 px-4 text-right font-mono-num font-semibold">{formatPKR(totalLoan)}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
};

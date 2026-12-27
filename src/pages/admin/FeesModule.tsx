import React, { useEffect, useState } from 'react';
import {
  Download,
  Printer,
  Search,
  CheckCircle2,
  Layers,
  Ban,
  Receipt,
} from 'lucide-react';
import { useSchool } from '../../context/SchoolContext';
import { FeeRecord } from '../../types/school';
import { formatPKR, todayISO, exportToExcelXLS, exportToCSV } from '../../utils/formatters';
import { formatClassSection, getActiveSectionsForClass } from '../../utils/sections';
import { StatusLabel, EmptyState, Modal } from '../../components/CommonUI';
import { exportFeeReceiptPDF, exportFeeVoucherPDF, exportTablePDF } from '../../utils/pdfExporter';
import { AdmissionFeeReceiptModal } from '../../components/AdmissionFeeCard';

export type FeesSection = 'report' | 'submit' | 'voucher' | 'structure';

export const FeesModule: React.FC<{ section: FeesSection }> = ({ section }) => {
  const { db, setDb, session, currentAcademicYear, logActivity, pendingSearchFilter, setPendingSearchFilter } = useSchool();
  const canCancelReceipt =
    session?.portal === 'admin' && ['Admin', 'Principal'].includes(session.subRoleLabel);
  const activeClasses = db.classes.filter((c) => !c.archived);

  // Overall Fees Report filters
  const [filterClass, setFilterClass] = useState('All');
  const [filterSection, setFilterSection] = useState('All');
  const [filterStatus, setFilterStatus] = useState<'All' | 'Paid' | 'Pending' | 'Partial' | 'Defaulters' | 'Cancelled'>('All');
  const [previewFee, setPreviewFee] = useState<FeeRecord | null>(null);
  const [cancelTarget, setCancelTarget] = useState<FeeRecord | null>(null);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelError, setCancelError] = useState('');
  const [filterMonth, setFilterMonth] = useState('All');

  // Submit Fees state
  const [studentQuery, setStudentQuery] = useState('');
  const [selectedFeeId, setSelectedFeeId] = useState('');

  useEffect(() => {
    if (!pendingSearchFilter) return;
    if (pendingSearchFilter.classId) setFilterClass(pendingSearchFilter.classId);
    if (pendingSearchFilter.feeStatus === 'Pending') setFilterStatus('Defaulters');
    else if (pendingSearchFilter.feeStatus) setFilterStatus(pendingSearchFilter.feeStatus);
    if (pendingSearchFilter.queryHint) setStudentQuery(pendingSearchFilter.queryHint);
    setPendingSearchFilter(null);
  }, [pendingSearchFilter, setPendingSearchFilter]);
  const [payAmount, setPayAmount] = useState(0);
  const [payMethod, setPayMethod] = useState<'Cash' | 'Bank' | 'JazzCash' | 'Easypaisa'>('Bank');
  const [extraDiscount, setExtraDiscount] = useState(0);
  const [lateFineOverride, setLateFineOverride] = useState(0);
  const [lastReceipt, setLastReceipt] = useState<FeeRecord | null>(null);

  // Voucher Generator state
  const defaultVoucherClassId = activeClasses.find((c) => c.id === 'cls-8')?.id || activeClasses[0]?.id || '';
  const [vClassId, setVClassId] = useState(defaultVoucherClassId);
  const [vSection, setVSection] = useState('ALL');
  const [vStudentId, setVStudentId] = useState('ALL');
  const [vTuition, setVTuition] = useState(8000);
  const [vLabExam, setVLabExam] = useState(800);
  const [vTransport, setVTransport] = useState(2500);
  const [vDueDate, setVDueDate] = useState('2026-12-25');
  const [vPeriod, setVPeriod] = useState('January 2027');
  const [bulkSuccess, setBulkSuccess] = useState('');

  // ==================== 1. OVERALL FEES REPORT ====================
  if (section === 'report') {
    const months = ['All', ...Array.from(new Set(db.fees.map((f) => f.period)))];
    const reportSections =
      filterClass !== 'All'
        ? getActiveSectionsForClass(db, filterClass, currentAcademicYear?.id)
        : [];
    const filtered = db.fees.filter((f) => {
      if (filterClass !== 'All' && f.classId !== filterClass) return false;
      if (filterClass !== 'All' && filterSection !== 'All') {
        const stu = db.students.find((s) => s.id === f.studentId);
        if (stu?.section !== filterSection) return false;
      }
      if (filterMonth !== 'All' && f.period !== filterMonth) return false;
      if (filterStatus === 'Cancelled') return Boolean(f.cancelled);
      if (filterStatus === 'Defaulters') return !f.cancelled && f.status !== 'Paid';
      if (filterStatus !== 'All' && (f.cancelled || f.status !== filterStatus)) return false;
      return true;
    });

    const activeFiltered = filtered.filter((f) => !f.cancelled);
    const totalBilled = activeFiltered.reduce((s, f) => s + f.totalAmount, 0);
    const totalPaid = activeFiltered.reduce((s, f) => s + f.paidAmount, 0);
    const totalBalance = Math.max(0, totalBilled - totalPaid);
    const paidCount = activeFiltered.filter((f) => f.status === 'Paid').length;
    const pendingCount = activeFiltered.filter((f) => f.status !== 'Paid').length;

    const handleConfirmCancel = () => {
      if (!cancelTarget || !canCancelReceipt) return;
      const reason = cancelReason.trim();
      if (!reason) {
        setCancelError('A cancellation reason is required.');
        return;
      }
      setDb((prev) => ({
        ...prev,
        fees: prev.fees.map((f) =>
          f.id === cancelTarget.id
            ? {
                ...f,
                cancelled: true,
                cancelReason: reason,
                cancelledBy: session?.displayName || 'Admin',
                cancelledAt: todayISO(),
              }
            : f
        ),
      }));
      logActivity(
        'Fee Receipt Cancelled',
        `Cancelled ${cancelTarget.feeType} ${cancelTarget.voucherNo} (${formatPKR(cancelTarget.totalAmount)}). Reason: ${reason}`
      );
      setCancelTarget(null);
      setCancelReason('');
      setCancelError('');
    };

    const handleExportExcel = () => {
      exportToExcelXLS(
        `fees_report_${todayISO()}`,
        `${db.settings.schoolName} - Fees Report`,
        ['Voucher', 'Student', 'Class', 'Fee Type', 'Period', 'Total (PKR)', 'Paid (PKR)', 'Balance (PKR)', 'Status'],
        filtered.map((f) => {
          const stu = db.students.find((s) => s.id === f.studentId);
          const cls = db.classes.find((c) => c.id === f.classId);
          return [
            f.voucherNo,
            stu?.fullName || 'Student',
            formatClassSection(cls?.name, stu?.section) || '-',
            f.feeType,
            f.period,
            formatPKR(f.totalAmount),
            formatPKR(f.paidAmount),
            formatPKR(f.totalAmount - f.paidAmount),
            f.status,
          ];
        })
      );
    };

    const handleExportCSV = () => {
      exportToCSV(
        `fees_ledger_${todayISO()}`,
        ['Voucher', 'Student', 'Class', 'Fee Type', 'Period', 'Total (PKR)', 'Paid (PKR)', 'Balance (PKR)', 'Status'],
        filtered.map((f) => {
          const stu = db.students.find((s) => s.id === f.studentId);
          const cls = db.classes.find((c) => c.id === f.classId);
          return [
            f.voucherNo,
            stu?.fullName || 'Student',
            formatClassSection(cls?.name, stu?.section) || '-',
            f.feeType,
            f.period,
            f.totalAmount,
            f.paidAmount,
            f.totalAmount - f.paidAmount,
            f.status,
          ];
        })
      );
    };

    const handleExportPDF = () => {
      void exportTablePDF({
        filename: `fees_ledger_${todayISO()}`,
        school: db.settings,
        title: 'FEES COLLECTION LEDGER',
        subtitle: `Filter: ${filterClass === 'All' ? 'All Classes' : db.classes.find((c) => c.id === filterClass)?.name || ''} · Month: ${filterMonth} · Status: ${filterStatus}`,
        summaryItems: [
          { label: 'Total Due', value: formatPKR(totalBilled) },
          { label: 'Collected', value: formatPKR(totalPaid) },
          { label: 'Balance', value: formatPKR(totalBalance) },
          { label: 'Challans', value: `${filtered.length} (${paidCount} Paid)` },
        ],
        headers: ['Voucher', 'Student', 'Class', 'Fee Type', 'Period', 'Total', 'Paid', 'Balance', 'Status'],
        rows: filtered.map((f) => {
          const stu = db.students.find((s) => s.id === f.studentId);
          const cls = db.classes.find((c) => c.id === f.classId);
          return [
            f.voucherNo,
            stu?.fullName || 'Student',
            formatClassSection(cls?.name, stu?.section) || '-',
            f.feeType,
            f.period,
            formatPKR(f.totalAmount),
            formatPKR(f.paidAmount),
            formatPKR(f.totalAmount - f.paidAmount),
            f.status,
          ];
        }),
      });
    };

    return (
      <div className="space-y-5">
        {/* 4-Column Flat Metric Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="surface-card p-4">
            <p className="text-[11px] font-semibold uppercase tracking-[0.06em]" style={{ color: 'var(--text-secondary)' }}>
              Total Due
            </p>
            <p className="text-2xl font-bold font-mono-num mt-1" style={{ color: 'var(--text-main)' }}>
              {formatPKR(totalBilled)}
            </p>
          </div>
          <div className="surface-card p-4">
            <p className="text-[11px] font-semibold uppercase tracking-[0.06em]" style={{ color: 'var(--text-secondary)' }}>
              Collected
            </p>
            <p className="text-2xl font-bold font-mono-num mt-1" style={{ color: 'var(--status-success)' }}>
              {formatPKR(totalPaid)}
            </p>
          </div>
          <div className="surface-card p-4">
            <p className="text-[11px] font-semibold uppercase tracking-[0.06em]" style={{ color: 'var(--text-secondary)' }}>
              Paid Challans
            </p>
            <p className="text-2xl font-bold font-mono-num mt-1" style={{ color: 'var(--text-main)' }}>
              {paidCount}
            </p>
          </div>
          <div className="surface-card p-4">
            <p className="text-[11px] font-semibold uppercase tracking-[0.06em]" style={{ color: 'var(--text-secondary)' }}>
              Pending ({formatPKR(totalBalance)})
            </p>
            <p className="text-2xl font-bold font-mono-num mt-1" style={{ color: 'var(--status-danger)' }}>
              {pendingCount}
            </p>
          </div>
        </div>

        {/* Filters & Export */}
        <div className="surface-card p-4 flex flex-wrap items-center justify-between gap-3 no-print">
          <div className="flex flex-wrap gap-2">
            <select
              value={filterClass}
              onChange={(e) => {
                setFilterClass(e.target.value);
                setFilterSection('All');
              }}
              className="themed-input px-3 py-1.5 text-xs"
            >
              <option value="All">All Classes</option>
              {activeClasses.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
            {filterClass !== 'All' && (
              <select
                value={filterSection}
                onChange={(e) => setFilterSection(e.target.value)}
                className="themed-input px-3 py-1.5 text-xs"
              >
                <option value="All">All Sections</option>
                {reportSections.map((sec) => (
                  <option key={sec.id} value={sec.name}>
                    {formatClassSection(db.classes.find((c) => c.id === filterClass)?.name, sec.name)}
                  </option>
                ))}
              </select>
            )}
            <select
              value={filterMonth}
              onChange={(e) => setFilterMonth(e.target.value)}
              className="themed-input px-3 py-1.5 text-xs"
            >
              {months.map((m) => (
                <option key={m} value={m}>Month: {m}</option>
              ))}
            </select>
            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value as typeof filterStatus)}
              className="themed-input px-3 py-1.5 text-xs"
            >
              <option value="All">All Statuses</option>
              <option value="Paid">Paid</option>
              <option value="Pending">Pending</option>
              <option value="Partial">Partial</option>
              <option value="Defaulters">Defaulters Only</option>
              <option value="Cancelled">Cancelled</option>
            </select>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={handleExportCSV}
              className="btn-secondary px-3.5 py-1.5 text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" />
              Export CSV
            </button>
            <button
              onClick={handleExportExcel}
              className="btn-success px-3.5 py-1.5 text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" />
              Export Excel
            </button>
            <button
              type="button"
              onClick={handleExportPDF}
              className="btn-primary px-3.5 py-1.5 text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" />
              Download PDF
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="btn-secondary px-3.5 py-1.5 text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <Printer className="w-3.5 h-3.5" />
              Fees Report
            </button>
          </div>
        </div>

        {/* Table */}
        {filtered.length === 0 ? (
          <EmptyState title="No fee records" description="No challans match the current filter." />
        ) : (
          <div className="surface-card overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="table-header-row text-left text-xs font-semibold">
                  <th className="py-3 px-4">Student</th>
                  <th className="py-3 px-4">Fee</th>
                  <th className="py-3 px-4">Period</th>
                  <th className="py-3 px-4 text-right">Total Due</th>
                  <th className="py-3 px-4 text-right">Paid</th>
                  <th className="py-3 px-4 text-right">Balance</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right no-print">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((f) => {
                  const stu = db.students.find((s) => s.id === f.studentId);
                  const cls = db.classes.find((c) => c.id === f.classId);
                  const bal = f.cancelled ? 0 : Math.max(0, f.totalAmount - f.paidAmount);
                  return (
                    <tr key={f.id} className={`table-body-row ${f.cancelled ? 'opacity-65' : ''}`}>
                      <td className="py-2.5 px-4">
                        <p className="font-semibold" style={{ color: 'var(--text-main)' }}>{stu?.fullName || 'Student'}</p>
                        <p className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                          {formatClassSection(cls?.name, stu?.section)} · {f.voucherNo}
                        </p>
                      </td>
                      <td className="py-2.5 px-4 text-xs">
                        <span className={f.feeType === 'Admission Fee' ? 'font-semibold text-[#1D4ED8]' : ''}>
                          {f.feeType}
                        </span>
                      </td>
                      <td className="py-2.5 px-4 text-xs">{f.period}</td>
                      <td className="py-2.5 px-4 text-right font-mono-num">{formatPKR(f.totalAmount)}</td>
                      <td className="py-2.5 px-4 text-right font-mono-num" style={{ color: 'var(--status-success)' }}>{formatPKR(f.paidAmount)}</td>
                      <td className="py-2.5 px-4 text-right font-mono-num" style={{ color: 'var(--status-danger)' }}>{formatPKR(bal)}</td>
                      <td className="py-2.5 px-4">
                        {f.cancelled ? (
                          <span title={f.cancelReason || 'Cancelled'}>
                            <StatusLabel tone="danger" text="Cancelled" />
                          </span>
                        ) : (
                          <StatusLabel
                            tone={f.status === 'Paid' ? 'success' : f.status === 'Partial' ? 'warning' : 'danger'}
                            text={f.status}
                          />
                        )}
                      </td>
                      <td className="py-2.5 px-4 text-right no-print">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setPreviewFee(f)}
                            className="btn-secondary px-2 py-1 text-[11px] inline-flex items-center gap-1"
                            title="View / Print Receipt or Voucher"
                          >
                            <Receipt className="w-3 h-3" />
                            View
                          </button>
                          {canCancelReceipt && !f.cancelled && (
                            <button
                              type="button"
                              onClick={() => {
                                setCancelTarget(f);
                                setCancelReason('');
                                setCancelError('');
                              }}
                              className="px-2 py-1 rounded-md border border-[#FECACA] bg-[#FEF2F2] text-[#D4574B] text-[11px] font-semibold inline-flex items-center gap-1 hover:bg-[#FEE2E2]"
                              title="Cancel Receipt (Admin only)"
                            >
                              <Ban className="w-3 h-3" />
                              Cancel
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <AdmissionFeeReceiptModal
          open={Boolean(previewFee)}
          onClose={() => setPreviewFee(null)}
          school={db.settings}
          fee={previewFee}
          studentName={
            previewFee ? db.students.find((s) => s.id === previewFee.studentId)?.fullName || 'Student' : 'Student'
          }
          admissionNo={
            previewFee ? db.students.find((s) => s.id === previewFee.studentId)?.admissionNo : undefined
          }
          classLabel={
            previewFee
              ? (() => {
                  const stu = db.students.find((s) => s.id === previewFee.studentId);
                  const cls = db.classes.find((c) => c.id === previewFee.classId);
                  return formatClassSection(cls?.name, stu?.section) || '';
                })()
              : ''
          }
        />

        <Modal
          open={Boolean(cancelTarget)}
          onClose={() => setCancelTarget(null)}
          title="Cancel Fee Receipt / Voucher"
          maxWidth="max-w-md"
        >
          <div className="space-y-4">
            <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
              Only Admins can cancel an issued receipt or voucher. Record{' '}
              <strong className="font-mono-num">{cancelTarget?.voucherNo}</strong> (
              {cancelTarget ? formatPKR(cancelTarget.totalAmount) : ''}) will remain in the audit history marked as{' '}
              <strong>Cancelled</strong> and will be excluded from revenue totals.
            </p>
            <div>
              <label className="block text-xs font-semibold mb-1">Cancellation Reason *</label>
              <textarea
                rows={3}
                value={cancelReason}
                onChange={(e) => {
                  setCancelReason(e.target.value);
                  if (cancelError) setCancelError('');
                }}
                placeholder="Enter reason (e.g., Duplicate entry, wrong class fee, cheque bounced)..."
                className="themed-input w-full px-3 py-2 text-xs"
              />
              {cancelError && (
                <p className="text-[11px] font-semibold text-[#D4574B] mt-1">{cancelError}</p>
              )}
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setCancelTarget(null)}
                className="btn-secondary px-3.5 py-2 text-xs font-semibold"
              >
                Keep Receipt
              </button>
              <button
                type="button"
                onClick={handleConfirmCancel}
                className="px-3.5 py-2 rounded-lg text-xs font-semibold bg-[#D4574B] text-white hover:bg-[#B91C1C]"
              >
                Confirm Cancel
              </button>
            </div>
          </div>
        </Modal>
      </div>
    );
  }

  // ==================== 2. SUBMIT FEES ====================
  if (section === 'submit') {
    const matchedFees = db.fees.filter((f) => {
      if (f.cancelled) return false;
      const stu = db.students.find((s) => s.id === f.studentId);
      if (!studentQuery.trim()) return f.status !== 'Paid';
      const q = studentQuery.toLowerCase();
      return (
        stu?.fullName.toLowerCase().includes(q) ||
        stu?.admissionNo.toLowerCase().includes(q) ||
        f.voucherNo.toLowerCase().includes(q)
      );
    });

    const activeFee = db.fees.find((f) => f.id === selectedFeeId) || matchedFees[0];
    const activeStudent = activeFee ? db.students.find((s) => s.id === activeFee.studentId) : undefined;
    const currentDue = activeFee
      ? Math.max(0, activeFee.totalAmount - activeFee.paidAmount - extraDiscount + lateFineOverride)
      : 0;

    const handleReceiveFee = (e: React.FormEvent) => {
      e.preventDefault();
      if (!activeFee || payAmount <= 0) return;

      const updatedTotal = activeFee.totalAmount - extraDiscount + lateFineOverride;
      const newPaid = Math.min(updatedTotal, activeFee.paidAmount + payAmount);
      const nextStatus: FeeRecord['status'] = newPaid >= updatedTotal ? 'Paid' : 'Partial';
      const updatedRecord: FeeRecord = {
        ...activeFee,
        discount: activeFee.discount + extraDiscount,
        lateFine: activeFee.lateFine + lateFineOverride,
        totalAmount: updatedTotal,
        paidAmount: newPaid,
        paidDate: todayISO(),
        paymentMethod: payMethod,
        status: nextStatus,
      };

      setDb((prev) => ({
        ...prev,
        fees: prev.fees.map((f) => (f.id === activeFee.id ? updatedRecord : f)),
      }));
      logActivity(
        'Fee Received',
        `Collected ${formatPKR(payAmount)} from ${activeStudent?.fullName} via ${payMethod} (${activeFee.voucherNo})`
      );
      setLastReceipt(updatedRecord);
      setExtraDiscount(0);
      setLateFineOverride(0);
    };

    return (
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-5 surface-card p-5 space-y-4 no-print">
          <h2 className="text-base font-semibold">Search Student Dues</h2>
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2" style={{ color: 'var(--text-secondary)' }} />
            <input
              value={studentQuery}
              onChange={(e) => setStudentQuery(e.target.value)}
              placeholder="Search student name, admission #, voucher..."
              className="themed-input w-full pl-9 pr-3 py-2 text-sm"
            />
          </div>
          <div className="max-h-96 overflow-y-auto divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
            {matchedFees.slice(0, 15).map((f) => {
              const stu = db.students.find((s) => s.id === f.studentId);
              const bal = f.totalAmount - f.paidAmount;
              const isSelected = activeFee?.id === f.id;
              return (
                <button
                  key={f.id}
                  onClick={() => {
                    setSelectedFeeId(f.id);
                    setPayAmount(bal);
                    setLastReceipt(null);
                  }}
                  className="w-full py-2.5 px-2.5 text-left flex items-center justify-between text-xs rounded-[10px] hover:bg-[#F9F9F7]"
                  style={isSelected ? { backgroundColor: 'var(--bg-nav-active)' } : undefined}
                >
                  <div>
                    <p className="font-semibold" style={{ color: 'var(--text-main)' }}>{stu?.fullName}</p>
                    <p className="font-mono-num" style={{ color: 'var(--text-secondary)' }}>
                      {f.voucherNo} · {f.period}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-mono-num font-bold" style={{ color: 'var(--status-danger)' }}>{formatPKR(bal)}</p>
                    <p className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>{f.status}</p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-7 space-y-5">
          {activeFee && activeStudent ? (
            <form onSubmit={handleReceiveFee} className="surface-card p-5 space-y-4 no-print">
              <div
                className="flex items-center justify-between border-b pb-3"
                style={{ borderColor: 'var(--border-subtle)' }}
              >
                <div>
                  <h3 className="text-base font-semibold">{activeStudent.fullName}</h3>
                  <p className="text-xs font-mono-num" style={{ color: 'var(--text-secondary)' }}>
                    Voucher {activeFee.voucherNo} · {activeFee.period} · Sibling Discount {activeStudent.siblingDiscountPct}%
                  </p>
                </div>
                <span className="text-lg font-bold font-mono-num" style={{ color: 'var(--status-danger)' }}>
                  Due: {formatPKR(currentDue)}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold mb-1">Receive Amount (PKR)</label>
                  <input
                    type="number"
                    required
                    min={1}
                    value={payAmount || currentDue}
                    onChange={(e) => setPayAmount(Number(e.target.value))}
                    className="themed-input w-full px-3 py-2 text-sm font-mono-num"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Payment Method</label>
                  <select
                    value={payMethod}
                    onChange={(e) => setPayMethod(e.target.value as typeof payMethod)}
                    className="themed-input w-full px-3 py-2 text-sm"
                  >
                    <option value="Bank">Bank Transfer</option>
                    <option value="Cash">Cash Counter</option>
                    <option value="JazzCash">JazzCash</option>
                    <option value="Easypaisa">Easypaisa</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Discount / Scholarship (PKR)</label>
                  <input
                    type="number"
                    min={0}
                    value={extraDiscount}
                    onChange={(e) => setExtraDiscount(Number(e.target.value))}
                    className="themed-input w-full px-3 py-2 text-sm font-mono-num"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Add Late Fine (PKR)</label>
                  <input
                    type="number"
                    min={0}
                    value={lateFineOverride}
                    onChange={(e) => setLateFineOverride(Number(e.target.value))}
                    className="themed-input w-full px-3 py-2 text-sm font-mono-num"
                  />
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  className="btn-success px-5 py-2.5 text-sm font-semibold inline-flex items-center gap-2"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  Confirm Fee Receipt
                </button>
              </div>
            </form>
          ) : (
            <EmptyState title="Select a student voucher" description="Pick a student from the left list to collect full or partial payment." />
          )}

          {/* Clean white printable Fee Receipt */}
          {lastReceipt && (
            <div className="bg-white rounded-xl border p-5 space-y-3" style={{ borderColor: 'var(--border-control)', color: '#1E2229' }}>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <img src={db.settings.logoUrl} alt={db.settings.schoolName} className="w-9 h-9 object-contain" referrerPolicy="no-referrer" />
                  <div>
                    <h4 className="text-sm font-bold">{db.settings.schoolName} — Fee Receipt</h4>
                    <p className="text-[11px] font-mono-num text-[#6B7078]">
                      Voucher {lastReceipt.voucherNo} · Paid on {lastReceipt.paidDate} via {lastReceipt.paymentMethod}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 no-print">
                  <button
                    type="button"
                    onClick={() => {
                      const stu = db.students.find((s) => s.id === lastReceipt.studentId);
                      const cls = db.classes.find((c) => c.id === lastReceipt.classId);
                      void exportFeeReceiptPDF({
                        school: db.settings,
                        receipt: lastReceipt,
                        studentName: stu?.fullName || 'Student',
                        classLabel: formatClassSection(cls?.name, stu?.section) || '—',
                      });
                    }}
                    className="btn-primary px-3 py-1.5 text-xs font-semibold inline-flex items-center gap-1"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Download PDF
                  </button>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="btn-secondary px-3 py-1.5 text-xs font-semibold inline-flex items-center gap-1"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    Print Receipt
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3 text-xs pt-2 border-t" style={{ borderColor: '#E6E6E1' }}>
                <div>Total Billed: <strong className="font-mono-num">{formatPKR(lastReceipt.totalAmount)}</strong></div>
                <div>Paid Amount: <strong className="font-mono-num text-[#2E8B68]">{formatPKR(lastReceipt.paidAmount)}</strong></div>
                <div>Balance: <strong className="font-mono-num">{formatPKR(lastReceipt.totalAmount - lastReceipt.paidAmount)}</strong></div>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  // ==================== 3. VOUCHER GENERATOR ====================
  if (section === 'voucher') {
    const voucherSections = getActiveSectionsForClass(db, vClassId, currentAcademicYear?.id);
    const clsStudents = db.students.filter(
      (s) => s.classId === vClassId && (vSection === 'ALL' || s.section === vSection)
    );
    const previewStudent = vStudentId === 'ALL' ? clsStudents[0] : clsStudents.find((s) => s.id === vStudentId);
    const previewClass = db.classes.find((c) => c.id === vClassId);
    const scopeLabel =
      vSection !== 'ALL'
        ? formatClassSection(previewClass?.name, vSection)
        : previewClass?.name || 'Class';
    const discountAmt = previewStudent ? Math.round((vTuition * (previewStudent.siblingDiscountPct || 0)) / 100) : 0;
    const totalPayable = vTuition + vLabExam + vTransport - discountAmt;

    const handleBulkGenerate = () => {
      const targets = vStudentId === 'ALL' ? clsStudents : clsStudents.filter((s) => s.id === vStudentId);
      if (targets.length === 0) return;

      const created: FeeRecord[] = targets.map((s, idx) => {
        const disc = Math.round((vTuition * (s.siblingDiscountPct || 0)) / 100);
        const tot = vTuition + vLabExam + vTransport - disc;
        return {
          id: `fee-${Date.now()}-${idx}`,
          voucherNo: `CH-2027-${Math.floor(5000 + Math.random() * 4000)}`,
          studentId: s.id,
          classId: vClassId,
          academicYearId: currentAcademicYear?.id || 'ay-2026',
          feeType: 'Monthly Tuition',
          period: vPeriod,
          tuition: vTuition,
          labExam: vLabExam,
          transport: vTransport,
          other: 0,
          discount: disc,
          lateFine: 0,
          totalAmount: tot,
          paidAmount: 0,
          dueDate: vDueDate,
          status: 'Pending',
        };
      });

      setDb((prev) => ({ ...prev, fees: [...created, ...prev.fees] }));
      logActivity('Vouchers Generated', `Generated ${created.length} fee challan(s) for ${scopeLabel} (${vPeriod})`);
      setBulkSuccess(`Generated ${created.length} challan voucher(s) for ${scopeLabel} (${vPeriod}).`);
    };

    const copies = ['Bank Copy', 'School Copy', 'Student Copy'];

    return (
      <div className="space-y-5">
        <div className="surface-card p-5 space-y-4 no-print">
          <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-7 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">Class</label>
              <select
                value={vClassId}
                onChange={(e) => {
                  setVClassId(e.target.value);
                  setVSection('ALL');
                  setVStudentId('ALL');
                  const fs = db.feeStructures.find((x) => x.classId === e.target.value);
                  if (fs) {
                    setVTuition(fs.tuition);
                    setVLabExam(fs.labExam);
                    setVTransport(fs.transport);
                  }
                }}
                className="themed-input w-full px-3 py-2 text-xs"
              >
                {activeClasses.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Section</label>
              <select
                value={vSection}
                onChange={(e) => {
                  setVSection(e.target.value);
                  setVStudentId('ALL');
                }}
                className="themed-input w-full px-3 py-2 text-xs"
              >
                <option value="ALL">All Sections</option>
                {voucherSections.map((sec) => (
                  <option key={sec.id} value={sec.name}>
                    {formatClassSection(previewClass?.name, sec.name)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Student</label>
              <select
                value={vStudentId}
                onChange={(e) => setVStudentId(e.target.value)}
                className="themed-input w-full px-3 py-2 text-xs"
              >
                <option value="ALL">Whole Selection ({clsStudents.length})</option>
                {clsStudents.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.fullName} ({formatClassSection(previewClass?.name, s.section)})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Tuition (PKR)</label>
              <input type="number" value={vTuition} onChange={(e) => setVTuition(Number(e.target.value))} className="themed-input w-full px-3 py-2 text-xs font-mono-num" />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Lab / Exam (PKR)</label>
              <input type="number" value={vLabExam} onChange={(e) => setVLabExam(Number(e.target.value))} className="themed-input w-full px-3 py-2 text-xs font-mono-num" />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Transport (PKR)</label>
              <input type="number" value={vTransport} onChange={(e) => setVTransport(Number(e.target.value))} className="themed-input w-full px-3 py-2 text-xs font-mono-num" />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Due Date</label>
              <input type="date" value={vDueDate} onChange={(e) => setVDueDate(e.target.value)} className="themed-input w-full px-3 py-2 text-xs" />
            </div>
          </div>

          <div
            className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <div className="flex items-center gap-2">
              <label className="text-xs font-semibold">Billing Period:</label>
              <input value={vPeriod} onChange={(e) => setVPeriod(e.target.value)} className="themed-input px-3 py-1.5 text-xs" />
            </div>
            <div className="flex gap-2">
              <button
                onClick={handleBulkGenerate}
                className="btn-secondary px-4 py-2 text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <Layers className="w-3.5 h-3.5" />
                {vStudentId === 'ALL' ? `Bulk Generate (${clsStudents.length})` : 'Generate Voucher'}
              </button>
              <button
                type="button"
                onClick={() => {
                  void exportFeeVoucherPDF({
                    school: db.settings,
                    voucherNo: 'CH-2027-5102',
                    studentName: previewStudent?.fullName || 'Sample Student',
                    classLabel: formatClassSection(previewClass?.name, previewStudent?.section || (vSection !== 'ALL' ? vSection : '')) || scopeLabel,
                    period: vPeriod,
                    dueDate: vDueDate,
                    tuition: vTuition,
                    labExam: vLabExam,
                    transport: vTransport,
                    discount: discountAmt,
                    totalPayable,
                    status: 'Pending',
                  });
                }}
                className="btn-primary px-4 py-2 text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" />
                Download PDF
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="btn-secondary px-4 py-2 text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <Printer className="w-3.5 h-3.5" />
                Print Voucher
              </button>
            </div>
          </div>
          {bulkSuccess && (
            <div
              className="p-3 rounded-[10px] text-xs font-semibold"
              style={{ backgroundColor: 'var(--status-success-soft)', color: 'var(--status-success)' }}
            >
              {bulkSuccess}
            </div>
          )}
        </div>

        {/* 3-Copy Live Challan Preview (Plain white paper, dark text, thin borders for clean printing) */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {copies.map((copyName) => (
            <div
              key={copyName}
              className="bg-white rounded-xl border p-4 text-xs space-y-3"
              style={{ borderColor: '#D9D9D3', color: '#1E2229' }}
            >
              <div className="flex items-center justify-between border-b pb-2" style={{ borderColor: '#E6E6E1' }}>
                <div className="flex items-center gap-2">
                  <img src={db.settings.logoUrl} alt={db.settings.schoolName} className="w-8 h-8 object-contain" referrerPolicy="no-referrer" />
                  <div>
                    <p className="font-bold leading-tight text-[#1E2229]">{db.settings.schoolName}</p>
                    <p className="text-[10px] text-[#6B7078]">{copyName}</p>
                  </div>
                </div>
                <span className="font-mono-num text-[11px] font-bold">CH-2027-5102</span>
              </div>

              <div className="space-y-1 text-[11px]">
                <p><strong>Student:</strong> {previewStudent?.fullName || 'Sample Student'}</p>
                <p><strong>Class:</strong> {formatClassSection(previewClass?.name, previewStudent?.section || (vSection !== 'ALL' ? vSection : ''))} · <strong>Period:</strong> {vPeriod}</p>
                <p><strong>Due Date:</strong> <span className="font-mono-num">{vDueDate}</span></p>
              </div>

              <table className="w-full text-[11px] border-t border-b" style={{ borderColor: '#E6E6E1' }}>
                <tbody className="divide-y" style={{ borderColor: '#E6E6E1' }}>
                  <tr><td className="py-1.5">Tuition Fee</td><td className="py-1.5 text-right font-mono-num">{formatPKR(vTuition)}</td></tr>
                  <tr><td className="py-1.5">Lab / Exam Fee</td><td className="py-1.5 text-right font-mono-num">{formatPKR(vLabExam)}</td></tr>
                  <tr><td className="py-1.5">Transport Fee</td><td className="py-1.5 text-right font-mono-num">{formatPKR(vTransport)}</td></tr>
                  {discountAmt > 0 && (
                    <tr><td className="py-1.5 text-[#2E8B68]">Sibling Concession</td><td className="py-1.5 text-right font-mono-num text-[#2E8B68]">-{formatPKR(discountAmt)}</td></tr>
                  )}
                </tbody>
              </table>

              <div className="flex items-center justify-between font-bold text-sm pt-1">
                <span>Total Payable</span>
                <span className="font-mono-num text-[#1E2229]">{formatPKR(totalPayable)}</span>
              </div>
              <p className="text-[10px] text-[#6B7078] pt-2 border-t border-dashed" style={{ borderColor: '#D9D9D3' }}>
                Payable at any HBL/Meezan branch or JazzCash/Easypaisa · {db.settings.phone}
              </p>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // ==================== 4. FEE STRUCTURE ====================
  return (
    <div className="space-y-4">
      <div className="surface-card p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h3 className="text-sm font-semibold" style={{ color: 'var(--text-main)' }}>
            Ask for admission fee when adding a student
          </h3>
          <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
            Controls whether the optional Admission Fee section (OFF by default) appears in Admin &gt; Students &gt; Add Student.
          </p>
        </div>
        <select
          value={db.settings.askAdmissionFeeOnAdd === false ? 'hide' : 'show'}
          onChange={(e) => {
            const nextVal = e.target.value === 'show';
            setDb((prev) => ({
              ...prev,
              settings: { ...prev.settings, askAdmissionFeeOnAdd: nextVal },
            }));
            logActivity(
              'Fee Setting Updated',
              `Ask for admission fee when adding a student set to: ${nextVal ? 'Always show the section' : 'Hide it'}`
            );
          }}
          className="themed-input px-3 py-2 text-xs font-semibold"
        >
          <option value="show">Always show the section</option>
          <option value="hide">Hide it</option>
        </select>
      </div>

      <div className="surface-card p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold">
              Class-Wise Fee setup · Session {currentAcademicYear?.name || db.settings.academicSessionLabel}
            </h2>
            <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
              All figures in PKR. Admission Fee &amp; extra items auto-fill the New Student Admission form.
            </p>
          </div>
        </div>
        <div className="overflow-x-auto rounded-lg border" style={{ borderColor: 'var(--border-subtle)' }}>
          <table className="w-full text-sm">
            <thead>
              <tr className="table-header-row text-left text-xs font-semibold">
                <th className="py-2.5 px-3">Class</th>
                <th className="py-2.5 px-3">Tuition</th>
                <th className="py-2.5 px-3">Lab / Exam</th>
                <th className="py-2.5 px-3">Transport</th>
                <th className="py-2.5 px-3">Other</th>
                <th className="py-2.5 px-3 text-right">Monthly Total</th>
                <th className="py-2.5 px-3 text-[#1D4ED8]">Admission Fee</th>
                <th className="py-2.5 px-3">Registration</th>
                <th className="py-2.5 px-3">Security</th>
                <th className="py-2.5 px-3">Annual</th>
                <th className="py-2.5 px-3">Uniform/Books</th>
              </tr>
            </thead>
            <tbody>
              {activeClasses.map((cls) => {
                const row = db.feeStructures.find((fs) => fs.classId === cls.id) || {
                  id: `fs-${cls.id}`,
                  classId: cls.id,
                  academicYearId: currentAcademicYear?.id || 'ay-2026',
                  tuition: 6000,
                  labExam: 500,
                  transport: 2500,
                  other: 400,
                  admissionFee: 5000,
                  registrationFee: 1000,
                  securityDeposit: 2500,
                  annualCharges: 4000,
                  uniformBooks: 4500,
                };
                const updateField = (
                  field:
                    | 'tuition'
                    | 'labExam'
                    | 'transport'
                    | 'other'
                    | 'admissionFee'
                    | 'registrationFee'
                    | 'securityDeposit'
                    | 'annualCharges'
                    | 'uniformBooks',
                  val: number
                ) => {
                  const safeVal = Math.max(0, Number.isFinite(val) ? val : 0);
                  setDb((prev) => {
                    const exists = prev.feeStructures.some((x) => x.classId === cls.id);
                    if (exists) {
                      return {
                        ...prev,
                        feeStructures: prev.feeStructures.map((x) =>
                          x.classId === cls.id ? { ...x, [field]: safeVal } : x
                        ),
                      };
                    }
                    return { ...prev, feeStructures: [...prev.feeStructures, { ...row, [field]: safeVal }] };
                  });
                };
                const total = row.tuition + row.labExam + row.transport + row.other;

                return (
                  <tr key={cls.id} className="table-body-row">
                    <td className="py-2 px-3 font-semibold whitespace-nowrap">{cls.name}</td>
                    <td className="py-2 px-3">
                      <input type="number" min={0} value={row.tuition} onChange={(e) => updateField('tuition', Number(e.target.value))} className="themed-input w-20 px-2 py-1 text-xs font-mono-num" />
                    </td>
                    <td className="py-2 px-3">
                      <input type="number" min={0} value={row.labExam} onChange={(e) => updateField('labExam', Number(e.target.value))} className="themed-input w-20 px-2 py-1 text-xs font-mono-num" />
                    </td>
                    <td className="py-2 px-3">
                      <input type="number" min={0} value={row.transport} onChange={(e) => updateField('transport', Number(e.target.value))} className="themed-input w-20 px-2 py-1 text-xs font-mono-num" />
                    </td>
                    <td className="py-2 px-3">
                      <input type="number" min={0} value={row.other} onChange={(e) => updateField('other', Number(e.target.value))} className="themed-input w-20 px-2 py-1 text-xs font-mono-num" />
                    </td>
                    <td className="py-2 px-3 text-right font-mono-num font-bold whitespace-nowrap" style={{ color: 'var(--portal-accent)' }}>
                      {formatPKR(total)}
                    </td>
                    <td className="py-2 px-3">
                      <input type="number" min={0} value={row.admissionFee ?? 5000} onChange={(e) => updateField('admissionFee', Number(e.target.value))} className="themed-input w-22 px-2 py-1 text-xs font-mono-num border-[#93C5FD]" />
                    </td>
                    <td className="py-2 px-3">
                      <input type="number" min={0} value={row.registrationFee ?? 1000} onChange={(e) => updateField('registrationFee', Number(e.target.value))} className="themed-input w-20 px-2 py-1 text-xs font-mono-num" />
                    </td>
                    <td className="py-2 px-3">
                      <input type="number" min={0} value={row.securityDeposit ?? 2500} onChange={(e) => updateField('securityDeposit', Number(e.target.value))} className="themed-input w-20 px-2 py-1 text-xs font-mono-num" />
                    </td>
                    <td className="py-2 px-3">
                      <input type="number" min={0} value={row.annualCharges ?? 4000} onChange={(e) => updateField('annualCharges', Number(e.target.value))} className="themed-input w-20 px-2 py-1 text-xs font-mono-num" />
                    </td>
                    <td className="py-2 px-3">
                      <input type="number" min={0} value={row.uniformBooks ?? 4500} onChange={(e) => updateField('uniformBooks', Number(e.target.value))} className="themed-input w-20 px-2 py-1 text-xs font-mono-num" />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

import React, { useMemo, useState } from 'react';
import { CheckCircle2, CreditCard, Download, Eye, Wallet, X } from 'lucide-react';
import { FeeRecord } from '../../../types/school';
import { formatPKR, todayISO } from '../../../utils/formatters';
import { exportFeeReceiptPDF, exportFeeVoucherPDF } from '../../../utils/pdfExporter';
import {
  formatShortDate,
  getCardClass,
  getMutedText,
  getStatusBadgeStyle,
  getSubtleClass,
  StudentViewProps,
} from './types';

export const FeesView: React.FC<StudentViewProps & { mode: 'fees-vouchers' | 'fees-receipts' }> = ({
  db,
  setDb,
  student,
  sectionLabel,
  darkMode,
  logActivity,
  notify,
  mode,
}) => {
  const [challanPreview, setChallanPreview] = useState<FeeRecord | null>(null);
  const [payingVoucher, setPayingVoucher] = useState<FeeRecord | null>(null);
  const [method, setMethod] = useState<'JazzCash' | 'Easypaisa' | 'Bank'>('JazzCash');
  const [accountRef, setAccountRef] = useState('0300-1234567');
  const [receiptDone, setReceiptDone] = useState<FeeRecord | null>(null);

  const myFees = useMemo(
    () =>
      db.fees
        .filter((f) => f.studentId === student.id)
        .sort((a, b) => b.dueDate.localeCompare(a.dueDate)),
    [db.fees, student.id]
  );

  const activeFees = myFees.filter((f) => !f.cancelled);
  const totalPaid = activeFees.reduce((s, f) => s + f.paidAmount, 0);
  const totalPending = activeFees.reduce((s, f) => s + Math.max(0, f.totalAmount - f.paidAmount), 0);
  const paidVouchers = myFees.filter((f) => f.paidAmount > 0 && !f.cancelled);

  const handleConfirmPayment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!payingVoucher) return;
    const paidDate = todayISO();
    const updated: FeeRecord = {
      ...payingVoucher,
      paidAmount: payingVoucher.totalAmount,
      paidDate,
      paymentMethod: method,
      status: 'Paid',
    };
    setDb((prev) => ({
      ...prev,
      fees: prev.fees.map((f) => (f.id === payingVoucher.id ? updated : f)),
    }));
    logActivity(
      'Online Fee Payment',
      `${student.fullName} paid ${formatPKR(updated.totalAmount)} (${updated.voucherNo}) via ${method}`
    );
    notify(`Payment of ${formatPKR(updated.totalAmount)} confirmed via ${method}!`, 'success');
    setPayingVoucher(null);
    setReceiptDone(updated);
  };

  const getVoucherTone = (f: FeeRecord) => {
    if (f.cancelled) return 'danger';
    if (f.status === 'Paid') return 'success';
    if (f.status === 'Partial') return 'warning';
    if (f.dueDate < todayISO()) return 'danger';
    return 'warning';
  };

  const getVoucherLabel = (f: FeeRecord) => {
    if (f.cancelled) return 'Cancelled';
    if (f.status === 'Paid') return 'Paid';
    if (f.status === 'Partial') return 'Partial';
    if (f.dueDate < todayISO()) return 'Overdue';
    return 'Pending';
  };

  return (
    <div className="space-y-5">
      {/* Summary cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className={`${getCardClass(darkMode)} p-5 flex items-center justify-between`}>
          <div>
            <p className={`text-xs font-semibold uppercase ${getMutedText(darkMode)}`}>Total Paid</p>
            <p className="text-2xl font-bold tabular-nums text-[#2E9E6B] mt-1">{formatPKR(totalPaid)}</p>
          </div>
          <div className="w-11 h-11 rounded-full bg-[#E6F6EE] text-[#2E9E6B] flex items-center justify-center">
            <CheckCircle2 className="w-5 h-5" />
          </div>
        </div>
        <div className={`${getCardClass(darkMode)} p-5 flex items-center justify-between`}>
          <div>
            <p className={`text-xs font-semibold uppercase ${getMutedText(darkMode)}`}>Pending Balance</p>
            <p className={`text-2xl font-bold tabular-nums mt-1 ${totalPending > 0 ? 'text-[#D4574B]' : 'text-[#2E9E6B]'}`}>
              {formatPKR(totalPending)}
            </p>
          </div>
          <div className="w-11 h-11 rounded-full bg-[#FDF3E3] text-[#D9902F] flex items-center justify-center">
            <Wallet className="w-5 h-5" />
          </div>
        </div>
      </div>

      {receiptDone && (
        <div className="rounded-[14px] border border-[#BCE5D1] bg-[#E6F6EE] p-5 text-[#14323A] flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-0.5">
            <p className="text-sm font-bold text-[#1E754E]">Payment Confirmed — {receiptDone.voucherNo}</p>
            <p className="text-xs">
              Paid {formatPKR(receiptDone.totalAmount)} via {receiptDone.paymentMethod} on {receiptDone.paidDate}.
            </p>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() =>
                void exportFeeReceiptPDF({
                  school: db.settings,
                  receipt: receiptDone,
                  studentName: student.fullName,
                  classLabel: sectionLabel,
                })
              }
              className="px-3.5 py-2 rounded-[8px] text-xs font-semibold bg-[#1E754E] text-white inline-flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" /> Download Receipt PDF
            </button>
            <button
              type="button"
              onClick={() => setReceiptDone(null)}
              className="p-2 rounded-[8px] hover:bg-white/60"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {mode === 'fees-vouchers' ? (
        <div className={`${getCardClass(darkMode)} p-5 space-y-4`}>
          <h2 className="text-base font-bold">Fee Vouchers &amp; 3-Copy Challans</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-xs sm:text-sm">
              <thead>
                <tr className={darkMode ? 'bg-[#0F203B] text-left' : 'bg-[#F6F7F9] text-left'}>
                  <th className="py-2.5 px-3 font-semibold">Voucher #</th>
                  <th className="py-2.5 px-3 font-semibold">Month / Period</th>
                  <th className="py-2.5 px-3 font-semibold">Amount (PKR)</th>
                  <th className="py-2.5 px-3 font-semibold">Due Date</th>
                  <th className="py-2.5 px-3 font-semibold">Status</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E3E8EE]/60">
                {myFees.map((f) => (
                  <tr key={f.id}>
                    <td className="py-3 px-3 font-semibold tabular-nums">{f.voucherNo}</td>
                    <td className="py-3 px-3">
                      <p className="font-medium">{f.period}</p>
                      <p className={`text-[11px] ${getMutedText(darkMode)}`}>{f.feeType}</p>
                    </td>
                    <td className="py-3 px-3 font-bold tabular-nums">{formatPKR(f.totalAmount)}</td>
                    <td className="py-3 px-3 tabular-nums">{formatShortDate(f.dueDate)}</td>
                    <td className="py-3 px-3">
                      <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${getStatusBadgeStyle(getVoucherTone(f), darkMode)}`}>
                        {getVoucherLabel(f)}
                      </span>
                    </td>
                    <td className="py-3 px-3">
                      <div className="flex items-center justify-end gap-1.5 flex-wrap">
                        <button
                          type="button"
                          onClick={() => setChallanPreview(f)}
                          className="px-2.5 py-1.5 rounded-[8px] text-xs font-semibold border border-[#CBD5E1] bg-white text-[#14323A] inline-flex items-center gap-1"
                        >
                          <Eye className="w-3.5 h-3.5" /> 3-Copy
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            void exportFeeVoucherPDF({
                              school: db.settings,
                              voucherNo: f.voucherNo,
                              studentName: student.fullName,
                              classLabel: sectionLabel,
                              period: f.period,
                              dueDate: f.dueDate,
                              tuition: f.tuition,
                              labExam: f.labExam,
                              transport: f.transport,
                              discount: f.discount,
                              totalPayable: f.totalAmount,
                              status: f.status,
                            })
                          }
                          className="px-2.5 py-1.5 rounded-[8px] text-xs font-semibold bg-[#0A7B66] text-white inline-flex items-center gap-1"
                        >
                          <Download className="w-3.5 h-3.5" /> PDF
                        </button>
                        {!f.cancelled && f.totalAmount > f.paidAmount && (
                          <button
                            type="button"
                            onClick={() => setPayingVoucher(f)}
                            className="px-2.5 py-1.5 rounded-[8px] text-xs font-semibold bg-[#139A8A] text-white inline-flex items-center gap-1"
                          >
                            <CreditCard className="w-3.5 h-3.5" /> Pay Now
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="space-y-5">
          {/* Unpaid Quick Pay */}
          {totalPending > 0 && (
            <div className={`${getCardClass(darkMode)} p-5 space-y-3`}>
              <h2 className="text-base font-bold">Pay Pending Vouchers Online</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {activeFees
                  .filter((f) => f.totalAmount > f.paidAmount)
                  .map((f) => (
                    <div key={f.id} className={`${getSubtleClass(darkMode)} p-4 flex items-center justify-between gap-3`}>
                      <div>
                        <p className="text-sm font-bold">{f.period} · {f.feeType}</p>
                        <p className={`text-xs tabular-nums ${getMutedText(darkMode)}`}>
                          {f.voucherNo} · Due {formatShortDate(f.dueDate)} · <strong>{formatPKR(f.totalAmount - f.paidAmount)}</strong>
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setPayingVoucher(f)}
                        className="px-3.5 py-2 rounded-[8px] text-xs font-semibold bg-[#139A8A] text-white shrink-0"
                      >
                        Pay Online
                      </button>
                    </div>
                  ))}
              </div>
            </div>
          )}

          {/* Payment History */}
          <div className={`${getCardClass(darkMode)} p-5 space-y-3`}>
            <h2 className="text-base font-bold">Payment History &amp; Receipts</h2>
            {paidVouchers.length === 0 ? (
              <p className={`text-xs py-6 text-center ${getMutedText(darkMode)}`}>No payments recorded yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs sm:text-sm">
                  <thead>
                    <tr className={darkMode ? 'bg-[#0F203B] text-left' : 'bg-[#F6F7F9] text-left'}>
                      <th className="py-2.5 px-3 font-semibold">Voucher #</th>
                      <th className="py-2.5 px-3 font-semibold">Period</th>
                      <th className="py-2.5 px-3 font-semibold">Paid Amount</th>
                      <th className="py-2.5 px-3 font-semibold">Method</th>
                      <th className="py-2.5 px-3 font-semibold">Paid Date</th>
                      <th className="py-2.5 px-3 font-semibold text-right">Receipt</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E3E8EE]/60">
                    {paidVouchers.map((f) => (
                      <tr key={f.id}>
                        <td className="py-2.5 px-3 font-semibold tabular-nums">{f.voucherNo}</td>
                        <td className="py-2.5 px-3">{f.period}</td>
                        <td className="py-2.5 px-3 font-bold tabular-nums text-[#2E9E6B]">{formatPKR(f.paidAmount)}</td>
                        <td className="py-2.5 px-3">{f.paymentMethod || 'Bank'}</td>
                        <td className="py-2.5 px-3 tabular-nums">{f.paidDate || '—'}</td>
                        <td className="py-2.5 px-3 text-right">
                          <button
                            type="button"
                            onClick={() =>
                              void exportFeeReceiptPDF({
                                school: db.settings,
                                receipt: f,
                                studentName: student.fullName,
                                classLabel: sectionLabel,
                              })
                            }
                            className="px-2.5 py-1.5 rounded-[8px] text-xs font-semibold border border-[#CBD5E1] bg-white text-[#14323A] inline-flex items-center gap-1"
                          >
                            <Download className="w-3.5 h-3.5" /> Receipt PDF
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* 3-Copy Challan Preview Modal */}
      {challanPreview && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white text-[#14323A] rounded-[16px] max-w-4xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold">3-Copy Fee Challan — {challanPreview.voucherNo}</h3>
              <button type="button" onClick={() => setChallanPreview(null)} className="p-1.5 rounded-lg hover:bg-[#F6F7F9]">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
              {['Bank Copy', 'School Copy', 'Student Copy'].map((copyName) => (
                <div key={copyName} className="rounded-[10px] border border-[#CBD5E1] p-3.5 space-y-2">
                  <div className="border-b border-[#CBD5E1] pb-2 text-center">
                    <p className="font-bold text-[#0A7B66] uppercase">{db.settings.schoolName}</p>
                    <p className="text-[10px] font-bold text-[#139A8A]">{copyName}</p>
                  </div>
                  <p><strong>Student:</strong> {student.fullName}</p>
                  <p><strong>Class:</strong> {sectionLabel} · Roll #{student.rollNo}</p>
                  <p><strong>Period:</strong> {challanPreview.period}</p>
                  <p><strong>Due:</strong> {challanPreview.dueDate}</p>
                  <div className="border-t border-b border-[#E3E8EE] py-2 space-y-1 tabular-nums">
                    <div className="flex justify-between"><span>Tuition</span><span>{formatPKR(challanPreview.tuition)}</span></div>
                    <div className="flex justify-between"><span>Lab / Exam</span><span>{formatPKR(challanPreview.labExam)}</span></div>
                    <div className="flex justify-between"><span>Transport</span><span>{formatPKR(challanPreview.transport)}</span></div>
                    <div className="flex justify-between"><span>Other</span><span>{formatPKR(challanPreview.other)}</span></div>
                    {challanPreview.discount > 0 && (
                      <div className="flex justify-between text-[#2E9E6B]"><span>Discount</span><span>-{formatPKR(challanPreview.discount)}</span></div>
                    )}
                    {challanPreview.lateFine > 0 && (
                      <div className="flex justify-between text-[#D4574B]"><span>Late Fine</span><span>{formatPKR(challanPreview.lateFine)}</span></div>
                    )}
                  </div>
                  <div className="flex justify-between font-bold text-sm tabular-nums">
                    <span>Total</span><span>{formatPKR(challanPreview.totalAmount)}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Mock Online Payment Modal */}
      {payingVoucher && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form onSubmit={handleConfirmPayment} className="bg-white text-[#14323A] rounded-[16px] max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold">Pay Fee Online</h3>
              <button type="button" onClick={() => setPayingVoucher(null)} className="p-1.5 rounded-lg hover:bg-[#F6F7F9]">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="rounded-[10px] bg-[#F6F7F9] border border-[#E3E8EE] p-3.5 text-xs space-y-1">
              <p><strong>Voucher:</strong> {payingVoucher.voucherNo}</p>
              <p><strong>Period:</strong> {payingVoucher.period}</p>
              <p className="text-base font-bold text-[#0A7B66] tabular-nums pt-1">
                {formatPKR(payingVoucher.totalAmount - payingVoucher.paidAmount)}
              </p>
            </div>
            <div className="space-y-2">
              <p className="text-xs font-semibold">Select Payment Method (Demo Flow)</p>
              <div className="grid grid-cols-3 gap-2">
                {(['JazzCash', 'Easypaisa', 'Bank'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setMethod(m)}
                    className={`py-2.5 rounded-[10px] text-xs font-bold border transition-colors ${
                      method === m
                        ? 'bg-[#139A8A] text-white border-[#139A8A]'
                        : 'bg-white border-[#CBD5E1] text-[#14323A]'
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">
                {method === 'Bank' ? 'Transaction / IBAN Reference' : `${method} Mobile Number`}
              </label>
              <input
                type="text"
                required
                value={accountRef}
                onChange={(e) => setAccountRef(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-[10px] border border-[#CBD5E1]"
              />
            </div>
            <button
              type="submit"
              className="w-full py-2.5 rounded-[10px] text-sm font-semibold bg-[#0A7B66] text-white hover:bg-[#19305C]"
            >
              Confirm Payment ({formatPKR(payingVoucher.totalAmount - payingVoucher.paidAmount)})
            </button>
          </form>
        </div>
      )}
    </div>
  );
};

import React, { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, Download, Printer, Receipt, Sparkles } from 'lucide-react';
import { FeeRecord, FeeStructureRow, SchoolSettings } from '../types/school';
import { formatPKR, todayISO } from '../utils/formatters';
import { exportFeeReceiptPDF, exportFeeVoucherPDF } from '../utils/pdfExporter';
import { Modal } from './CommonUI';

export interface AdmissionFeeDraft {
  enabled: boolean;
  admissionFeeAmount: number;
  includeRegistration: boolean;
  includeSecurity: boolean;
  includeAnnual: boolean;
  includeUniform: boolean;
  registrationFee: number;
  securityDeposit: number;
  annualCharges: number;
  uniformBooks: number;
  discountMode: 'amount' | 'percent';
  discountInput: number;
  discountReason: 'Sibling' | 'Staff child' | 'Scholarship' | 'Other';
  paymentOption: 'paid_now' | 'pay_later';
  paymentMethod: 'Cash' | 'Bank transfer' | 'JazzCash' | 'Easypaisa' | 'Cheque';
  receivedAmount: number;
  referenceNo: string;
  paymentDate: string;
  dueDate: string;
  remarks: string;
}

export function getFeePlanForClass(feeStructures: FeeStructureRow[], classId: string) {
  const row = feeStructures.find((f) => f.classId === classId);
  return {
    admissionFee: row?.admissionFee ?? 5000,
    registrationFee: row?.registrationFee ?? 1000,
    securityDeposit: row?.securityDeposit ?? 2500,
    annualCharges: row?.annualCharges ?? 4000,
    uniformBooks: row?.uniformBooks ?? 4500,
  };
}

export function createDefaultAdmissionFeeDraft(
  feeStructures: FeeStructureRow[],
  classId: string,
  defaultEnabled = false
): AdmissionFeeDraft {
  const plan = getFeePlanForClass(feeStructures, classId);
  const due = new Date();
  due.setDate(due.getDate() + 14);
  const dueISO = due.toISOString().slice(0, 10);

  return {
    enabled: defaultEnabled,
    admissionFeeAmount: plan.admissionFee,
    includeRegistration: false,
    includeSecurity: false,
    includeAnnual: false,
    includeUniform: false,
    registrationFee: plan.registrationFee,
    securityDeposit: plan.securityDeposit,
    annualCharges: plan.annualCharges,
    uniformBooks: plan.uniformBooks,
    discountMode: 'amount',
    discountInput: 0,
    discountReason: 'Sibling',
    paymentOption: 'paid_now',
    paymentMethod: 'Cash',
    receivedAmount: plan.admissionFee,
    referenceNo: '',
    paymentDate: todayISO(),
    dueDate: dueISO,
    remarks: '',
  };
}

export function computeAdmissionFeeTotals(draft: AdmissionFeeDraft) {
  const base = Math.max(0, Number(draft.admissionFeeAmount) || 0);
  const reg = draft.includeRegistration ? Math.max(0, Number(draft.registrationFee) || 0) : 0;
  const sec = draft.includeSecurity ? Math.max(0, Number(draft.securityDeposit) || 0) : 0;
  const ann = draft.includeAnnual ? Math.max(0, Number(draft.annualCharges) || 0) : 0;
  const uni = draft.includeUniform ? Math.max(0, Number(draft.uniformBooks) || 0) : 0;
  const subtotal = base + reg + sec + ann + uni;

  const rawDisc = Number(draft.discountInput) || 0;
  const discountAmount =
    draft.discountMode === 'percent'
      ? Math.round((subtotal * Math.max(0, rawDisc)) / 100)
      : Math.round(Math.max(0, rawDisc));

  const total = Math.max(0, subtotal - discountAmount);
  const received =
    draft.paymentOption === 'paid_now' ? Math.max(0, Number(draft.receivedAmount) || 0) : 0;
  const balance = Math.max(0, total - received);

  let status: FeeRecord['status'] = 'Pending';
  if (draft.paymentOption === 'paid_now') {
    if (total === 0 || received >= total) status = 'Paid';
    else if (received > 0) status = 'Partial';
    else status = 'Pending';
  }

  return {
    base,
    reg,
    sec,
    ann,
    uni,
    subtotal,
    discountAmount,
    total,
    received,
    balance,
    status,
  };
}

export function validateAdmissionFeeDraft(draft: AdmissionFeeDraft): string | null {
  if (!draft.enabled) return null;
  if (draft.admissionFeeAmount < 0 || Number.isNaN(draft.admissionFeeAmount)) {
    return 'Admission fee amount cannot be negative.';
  }
  if (
    (draft.includeRegistration && draft.registrationFee < 0) ||
    (draft.includeSecurity && draft.securityDeposit < 0) ||
    (draft.includeAnnual && draft.annualCharges < 0) ||
    (draft.includeUniform && draft.uniformBooks < 0)
  ) {
    return 'Extra fee item amounts cannot be negative.';
  }
  if (draft.discountInput < 0 || Number.isNaN(draft.discountInput)) {
    return 'Discount cannot be negative.';
  }
  const totals = computeAdmissionFeeTotals(draft);
  if (draft.discountMode === 'percent' && draft.discountInput > 100) {
    return 'Discount percentage cannot exceed 100%.';
  }
  if (totals.discountAmount > totals.subtotal) {
    return 'Discount cannot exceed the total fee subtotal.';
  }
  if (draft.paymentOption === 'paid_now') {
    if (draft.receivedAmount < 0 || Number.isNaN(draft.receivedAmount)) {
      return 'Received amount cannot be negative.';
    }
    if (draft.receivedAmount > totals.total) {
      return 'Received amount cannot exceed the total payable amount.';
    }
    if (!draft.paymentDate) {
      return 'Please select a payment date.';
    }
  } else if (!draft.dueDate) {
    return 'Please select a due date for the pending admission fee voucher.';
  }
  return null;
}

export function buildAdmissionFeeRecord(params: {
  studentId: string;
  classId: string;
  academicYearId: string;
  draft: AdmissionFeeDraft;
}): FeeRecord {
  const totals = computeAdmissionFeeTotals(params.draft);
  const stamp = Date.now();
  const voucherNo = `ADM-VCH-${String(stamp).slice(-6)}`;
  return {
    id: `fee-adm-${params.studentId}-${stamp}`,
    voucherNo,
    studentId: params.studentId,
    classId: params.classId,
    academicYearId: params.academicYearId,
    feeType: 'Admission Fee',
    period: 'Admission ' + new Date().getFullYear(),
    tuition: 0,
    labExam: 0,
    transport: 0,
    other: totals.subtotal,
    admissionFeeAmount: totals.base,
    registrationFee: totals.reg,
    securityDeposit: totals.sec,
    annualCharges: totals.ann,
    uniformBooks: totals.uni,
    discount: totals.discountAmount,
    discountReason: totals.discountAmount > 0 ? params.draft.discountReason : undefined,
    discountMode: params.draft.discountMode,
    discountInput: params.draft.discountInput,
    lateFine: 0,
    totalAmount: totals.total,
    paidAmount: Math.min(totals.received, totals.total),
    dueDate: params.draft.paymentOption === 'pay_later' ? params.draft.dueDate : params.draft.paymentDate,
    paidDate: params.draft.paymentOption === 'paid_now' && totals.received > 0 ? params.draft.paymentDate : undefined,
    paymentMethod: params.draft.paymentOption === 'paid_now' ? params.draft.paymentMethod : undefined,
    referenceNo: params.draft.paymentOption === 'paid_now' ? params.draft.referenceNo.trim() || undefined : undefined,
    remarks: params.draft.remarks.trim() || undefined,
    status: totals.status,
  };
}

interface AdmissionFeeCardProps {
  classId: string;
  feeStructures: FeeStructureRow[];
  draft: AdmissionFeeDraft;
  onChange: (next: AdmissionFeeDraft) => void;
  siblingDetected?: { name: string; discountPct?: number } | null;
  hideToggle?: boolean;
  errorMsg?: string;
}

export const AdmissionFeeCard: React.FC<AdmissionFeeCardProps> = ({
  classId,
  feeStructures,
  draft,
  onChange,
  siblingDetected,
  hideToggle = false,
  errorMsg,
}) => {
  const [userEditedReceived, setUserEditedReceived] = useState(false);

  useEffect(() => {
    const plan = getFeePlanForClass(feeStructures, classId);
    const nextSubtotal =
      plan.admissionFee +
      (draft.includeRegistration ? plan.registrationFee : 0) +
      (draft.includeSecurity ? plan.securityDeposit : 0) +
      (draft.includeAnnual ? plan.annualCharges : 0) +
      (draft.includeUniform ? plan.uniformBooks : 0);
    const disc =
      draft.discountMode === 'percent'
        ? Math.round((nextSubtotal * (Number(draft.discountInput) || 0)) / 100)
        : Math.round(Number(draft.discountInput) || 0);
    const nextTotal = Math.max(0, nextSubtotal - disc);

    onChange({
      ...draft,
      admissionFeeAmount: plan.admissionFee,
      registrationFee: plan.registrationFee,
      securityDeposit: plan.securityDeposit,
      annualCharges: plan.annualCharges,
      uniformBooks: plan.uniformBooks,
      receivedAmount: draft.paymentOption === 'paid_now' ? nextTotal : draft.receivedAmount,
    });
    setUserEditedReceived(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [classId]);

  const totals = useMemo(() => computeAdmissionFeeTotals(draft), [draft]);

  const patch = (updates: Partial<AdmissionFeeDraft>) => {
    const merged = { ...draft, ...updates };
    const nextTotals = computeAdmissionFeeTotals(merged);
    const receivedChanged = Object.prototype.hasOwnProperty.call(updates, 'receivedAmount');
    if (receivedChanged) {
      setUserEditedReceived(true);
    } else if (merged.paymentOption === 'paid_now' && !userEditedReceived) {
      merged.receivedAmount = nextTotals.total;
    }
    onChange(merged);
  };

  return (
    <div
      className="rounded-xl border p-4 sm:p-5 space-y-4"
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: draft.enabled ? '#2563EB' : 'var(--border-subtle)',
      }}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-[#EAF3FE] text-[#1D4ED8] flex items-center justify-center shrink-0">
            <Receipt className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-semibold" style={{ color: 'var(--text-main)' }}>
              Admission Fee
            </h3>
            <p className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
              Optional one-time admission fee in PKR. Leave off to collect later from student profile.
            </p>
          </div>
        </div>

        {!hideToggle && (
          <label className="inline-flex items-center gap-2.5 cursor-pointer select-none">
            <span className="text-xs font-semibold" style={{ color: 'var(--text-main)' }}>
              Collect admission fee
            </span>
            <button
              type="button"
              role="switch"
              aria-checked={draft.enabled}
              onClick={() => patch({ enabled: !draft.enabled })}
              className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                draft.enabled ? 'bg-[#0F1F3D]' : 'bg-[#CBD5E1]'
              }`}
            >
              <span
                className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                  draft.enabled ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </label>
        )}
      </div>

      {errorMsg && (
        <div className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-xs font-semibold text-[#D4574B] flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {draft.enabled && (
        <div className="space-y-4 pt-3 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
            <div>
              <label className="block text-xs font-semibold mb-1">
                Admission Fee Amount (PKR) *
              </label>
              <input
                type="number"
                min={0}
                value={draft.admissionFeeAmount}
                onChange={(e) => patch({ admissionFeeAmount: Number(e.target.value) })}
                className="themed-input w-full px-3 py-2 text-sm font-mono-num"
              />
            </div>
            <div className="rounded-lg border border-[#BFDBFE] bg-[#EFF6FF] px-3.5 py-2.5 flex items-center justify-between">
              <span className="text-xs font-medium text-[#1E3A5F]">Admission Fee:</span>
              <span className="text-sm font-bold font-mono-num text-[#0F1F3D]">
                {formatPKR(totals.base)}
              </span>
            </div>
          </div>

          <div className="space-y-2">
            <p className="text-xs font-semibold" style={{ color: 'var(--text-main)' }}>
              Optional Extra Items (from Fee Plan)
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {(
                [
                  { checkKey: 'includeRegistration', amtKey: 'registrationFee', label: 'Registration fee' },
                  { checkKey: 'includeSecurity', amtKey: 'securityDeposit', label: 'Security deposit (refundable)' },
                  { checkKey: 'includeAnnual', amtKey: 'annualCharges', label: 'Annual charges' },
                  { checkKey: 'includeUniform', amtKey: 'uniformBooks', label: 'Uniform / Books' },
                ] as const
              ).map((item) => (
                <div
                  key={item.checkKey}
                  className="flex items-center justify-between gap-2 rounded-lg border px-3 py-2 bg-[#F8FAFC]"
                  style={{ borderColor: draft[item.checkKey] ? '#2563EB' : 'var(--border-subtle)' }}
                >
                  <label className="inline-flex items-center gap-2 text-xs font-medium cursor-pointer min-w-0">
                    <input
                      type="checkbox"
                      checked={draft[item.checkKey]}
                      onChange={(e) => patch({ [item.checkKey]: e.target.checked })}
                    />
                    <span className="truncate">{item.label}</span>
                  </label>
                  <input
                    type="number"
                    min={0}
                    disabled={!draft[item.checkKey]}
                    value={draft[item.amtKey]}
                    onChange={(e) => patch({ [item.amtKey]: Number(e.target.value) })}
                    className="themed-input w-24 px-2 py-1 text-xs font-mono-num text-right disabled:opacity-45"
                    aria-label={`${item.label} PKR`}
                  />
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-2 pt-2 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-semibold" style={{ color: 'var(--text-main)' }}>
                Discount / Concession
              </p>
              {siblingDetected && (
                <button
                  type="button"
                  onClick={() =>
                    patch({
                      discountMode: 'percent',
                      discountInput: siblingDetected.discountPct || 15,
                      discountReason: 'Sibling',
                    })
                  }
                  className="inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-1 rounded-md bg-[#ECFDF5] border border-[#A7F3D0] text-[#065F46] hover:bg-[#D1FAE5]"
                >
                  <Sparkles className="w-3 h-3" />
                  Apply sibling concession ({siblingDetected.discountPct || 15}% · {siblingDetected.name})
                </button>
              )}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-semibold mb-1">Type</label>
                <select
                  value={draft.discountMode}
                  onChange={(e) =>
                    patch({ discountMode: e.target.value as 'amount' | 'percent', discountInput: 0 })
                  }
                  className="themed-input w-full px-3 py-2 text-xs"
                >
                  <option value="amount">Amount (PKR)</option>
                  <option value="percent">Percent (%)</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold mb-1">
                  {draft.discountMode === 'percent' ? 'Discount (%)' : 'Discount (PKR)'}
                </label>
                <input
                  type="number"
                  min={0}
                  max={draft.discountMode === 'percent' ? 100 : undefined}
                  value={draft.discountInput}
                  onChange={(e) => patch({ discountInput: Number(e.target.value) })}
                  className="themed-input w-full px-3 py-2 text-xs font-mono-num"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold mb-1">Concession Reason</label>
                <select
                  value={draft.discountReason}
                  onChange={(e) =>
                    patch({ discountReason: e.target.value as AdmissionFeeDraft['discountReason'] })
                  }
                  className="themed-input w-full px-3 py-2 text-xs"
                >
                  <option value="Sibling">Sibling</option>
                  <option value="Staff child">Staff child</option>
                  <option value="Scholarship">Scholarship</option>
                  <option value="Other">Other</option>
                </select>
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] p-3.5 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div>
              <p className="text-[10px] font-semibold uppercase text-[#64748B]">Subtotal</p>
              <p className="font-mono-num font-bold text-[#0F1F3D]">{formatPKR(totals.subtotal)}</p>
            </div>
            <div>
              <p className="text-[10px] font-semibold uppercase text-[#64748B]">Discount</p>
              <p className="font-mono-num font-bold text-[#2E9E6B]">-{formatPKR(totals.discountAmount)}</p>
            </div>
            <div>
              <p className="text-[10px] font-semibold uppercase text-[#64748B]">Net Payable</p>
              <p className="font-mono-num font-bold text-sm text-[#0F1F3D]">{formatPKR(totals.total)}</p>
            </div>
            <div>
              <p className="text-[10px] font-semibold uppercase text-[#64748B]">Status Preview</p>
              <p
                className="font-bold text-xs"
                style={{
                  color:
                    totals.status === 'Paid'
                      ? '#2E9E6B'
                      : totals.status === 'Partial'
                      ? '#D9902F'
                      : '#D4574B',
                }}
              >
                {totals.status} {totals.balance > 0 ? `(Bal: ${formatPKR(totals.balance)})` : ''}
              </p>
            </div>
          </div>

          <div className="space-y-3">
            <div className="flex flex-wrap gap-4 text-xs font-semibold">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="radio"
                  name="adm-payment-opt"
                  checked={draft.paymentOption === 'paid_now'}
                  onChange={() =>
                    patch({ paymentOption: 'paid_now', receivedAmount: totals.total })
                  }
                />
                <span>Paid now</span>
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="radio"
                  name="adm-payment-opt"
                  checked={draft.paymentOption === 'pay_later'}
                  onChange={() => patch({ paymentOption: 'pay_later' })}
                />
                <span>Pay later (create pending voucher)</span>
              </label>
            </div>

            {draft.paymentOption === 'paid_now' ? (
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold mb-1">Payment Method *</label>
                  <select
                    value={draft.paymentMethod}
                    onChange={(e) =>
                      patch({
                        paymentMethod: e.target.value as AdmissionFeeDraft['paymentMethod'],
                      })
                    }
                    className="themed-input w-full px-3 py-2 text-xs"
                  >
                    <option value="Cash">Cash</option>
                    <option value="Bank transfer">Bank transfer</option>
                    <option value="JazzCash">JazzCash</option>
                    <option value="Easypaisa">Easypaisa</option>
                    <option value="Cheque">Cheque</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold mb-1">
                    Received Amount (PKR) *
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={totals.total}
                    value={draft.receivedAmount}
                    onChange={(e) => patch({ receivedAmount: Number(e.target.value) })}
                    className="themed-input w-full px-3 py-2 text-xs font-mono-num"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold mb-1">Reference No.</label>
                  <input
                    value={draft.referenceNo}
                    onChange={(e) => patch({ referenceNo: e.target.value })}
                    placeholder="Txn / Cheque #"
                    className="themed-input w-full px-3 py-2 text-xs font-mono-num"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold mb-1">Payment Date *</label>
                  <input
                    type="date"
                    value={draft.paymentDate}
                    onChange={(e) => patch({ paymentDate: e.target.value })}
                    className="themed-input w-full px-3 py-2 text-xs"
                  />
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold mb-1">Voucher Due Date *</label>
                  <input
                    type="date"
                    value={draft.dueDate}
                    onChange={(e) => patch({ dueDate: e.target.value })}
                    className="themed-input w-full px-3 py-2 text-xs"
                  />
                </div>
                <div className="rounded-lg border border-[#FDE68A] bg-[#FFFBEB] px-3 py-2 text-[11px] text-[#92400E] flex items-center">
                  A pending Admission Fee voucher will appear in Fees &gt; Fee Report and the Student/Parent portal.
                </div>
              </div>
            )}
          </div>

          <div>
            <label className="block text-[11px] font-semibold mb-1">Remarks</label>
            <input
              value={draft.remarks}
              onChange={(e) => patch({ remarks: e.target.value })}
              placeholder="Optional receipt/voucher note..."
              className="themed-input w-full px-3 py-2 text-xs"
            />
          </div>
        </div>
      )}
    </div>
  );
};

interface AdmissionFeeReceiptModalProps {
  open: boolean;
  onClose: () => void;
  school: SchoolSettings;
  fee: FeeRecord | null;
  studentName: string;
  admissionNo?: string;
  classLabel: string;
}

export const AdmissionFeeReceiptModal: React.FC<AdmissionFeeReceiptModalProps> = ({
  open,
  onClose,
  school,
  fee,
  studentName,
  admissionNo,
  classLabel,
}) => {
  if (!fee) return null;
  const isReceipt = fee.status !== 'Pending' && fee.paidAmount > 0;
  const balance = Math.max(0, fee.totalAmount - fee.paidAmount);

  const lines: { label: string; amount: number }[] = [
    { label: 'Admission Fee', amount: fee.admissionFeeAmount ?? fee.other },
    ...(fee.registrationFee ? [{ label: 'Registration fee', amount: fee.registrationFee }] : []),
    ...(fee.securityDeposit ? [{ label: 'Security deposit (refundable)', amount: fee.securityDeposit }] : []),
    ...(fee.annualCharges ? [{ label: 'Annual charges', amount: fee.annualCharges }] : []),
    ...(fee.uniformBooks ? [{ label: 'Uniform / Books', amount: fee.uniformBooks }] : []),
  ];

  const handleDownloadPdf = () => {
    if (isReceipt) {
      void exportFeeReceiptPDF({
        school,
        receipt: fee,
        studentName,
        classLabel,
      });
    } else {
      void exportFeeVoucherPDF({
        school,
        voucherNo: fee.voucherNo,
        studentName,
        classLabel,
        period: fee.period,
        dueDate: fee.dueDate,
        tuition: 0,
        labExam: fee.admissionFeeAmount ?? fee.other,
        transport:
          (fee.registrationFee || 0) +
          (fee.securityDeposit || 0) +
          (fee.annualCharges || 0) +
          (fee.uniformBooks || 0),
        discount: fee.discount,
        totalPayable: fee.totalAmount,
        status: fee.status,
      });
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isReceipt ? 'Admission Fee Receipt' : 'Admission Fee Voucher'}
      maxWidth="max-w-lg"
    >
      <div className="space-y-4">
        <div className="rounded-xl border border-[#CBD5E1] bg-white p-5 space-y-3 text-xs text-[#0F1F3D]">
          <div className="flex items-start justify-between gap-3 border-b pb-3 border-[#E3E8EE]">
            <div className="flex items-center gap-2.5">
              {school.logoUrl && (
                <img
                  src={school.logoUrl}
                  alt={school.schoolName}
                  className="w-10 h-10 object-contain"
                  referrerPolicy="no-referrer"
                />
              )}
              <div>
                <h4 className="font-bold text-sm text-[#0F1F3D]">{school.schoolName}</h4>
                <p className="text-[11px] text-[#64748B]">
                  {isReceipt ? 'OFFICIAL ADMISSION RECEIPT' : 'PENDING ADMISSION VOUCHER'}
                </p>
              </div>
            </div>
            <div className="text-right font-mono-num">
              <p className="font-bold text-xs">{fee.voucherNo}</p>
              <p className="text-[11px] text-[#64748B]">
                {isReceipt ? `Paid: ${fee.paidDate || todayISO()}` : `Due: ${fee.dueDate}`}
              </p>
            </div>
          </div>

          {fee.cancelled && (
            <div className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-[#991B1B] font-semibold">
              CANCELLED — {fee.cancelReason || 'Cancelled by Admin'}
            </div>
          )}

          <div className="grid grid-cols-2 gap-2 text-[11px]">
            <p><strong>Student:</strong> {studentName}</p>
            <p><strong>Class:</strong> {classLabel}</p>
            {admissionNo && <p><strong>Admission #:</strong> <span className="font-mono-num">{admissionNo}</span></p>}
            <p><strong>Status:</strong> {fee.status}</p>
            {fee.paymentMethod && <p><strong>Method:</strong> {fee.paymentMethod}</p>}
            {fee.referenceNo && <p><strong>Reference:</strong> <span className="font-mono-num">{fee.referenceNo}</span></p>}
          </div>

          <div className="border-t border-b border-[#E3E8EE] divide-y divide-[#F1F5F9]">
            {lines.map((l) => (
              <div key={l.label} className="py-1.5 flex items-center justify-between">
                <span>{l.label}</span>
                <span className="font-mono-num font-medium">{formatPKR(l.amount)}</span>
              </div>
            ))}
            {fee.discount > 0 && (
              <div className="py-1.5 flex items-center justify-between text-[#2E9E6B]">
                <span>Discount ({fee.discountReason || 'Concession'})</span>
                <span className="font-mono-num font-medium">-{formatPKR(fee.discount)}</span>
              </div>
            )}
          </div>

          <div className="space-y-1">
            <div className="flex justify-between font-bold text-sm">
              <span>Total Payable</span>
              <span className="font-mono-num">{formatPKR(fee.totalAmount)}</span>
            </div>
            <div className="flex justify-between text-xs text-[#2E9E6B] font-semibold">
              <span>Paid Amount</span>
              <span className="font-mono-num">{formatPKR(fee.paidAmount)}</span>
            </div>
            <div className="flex justify-between text-xs text-[#D4574B] font-semibold">
              <span>Remaining Balance</span>
              <span className="font-mono-num">{formatPKR(balance)}</span>
            </div>
          </div>

          {fee.remarks && (
            <p className="text-[11px] text-[#4B5875] pt-2 border-t border-dashed border-[#CBD5E1]">
              <strong>Remarks:</strong> {fee.remarks}
            </p>
          )}
        </div>

        <div className="flex flex-wrap justify-end gap-2 no-print">
          <button
            type="button"
            onClick={handleDownloadPdf}
            className="btn-primary px-3.5 py-2 text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" />
            Download PDF
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="btn-secondary px-3.5 py-2 text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <Printer className="w-3.5 h-3.5" />
            {isReceipt ? 'Print Receipt' : 'Print Voucher'}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="btn-secondary px-3.5 py-2 text-xs font-semibold"
          >
            Close
          </button>
        </div>
      </div>
    </Modal>
  );
};

export const AdmissionFeeSuccessBanner: React.FC<{
  message: string;
  fee: FeeRecord | null;
  onPrint: () => void;
  onAddAnother: () => void;
}> = ({ message, fee, onPrint, onAddAnother }) => (
  <div
    className="rounded-xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
    style={{
      backgroundColor: '#ECFDF5',
      borderColor: '#A7F3D0',
      color: '#065F46',
    }}
  >
    <div className="flex items-start gap-2.5 text-sm font-semibold">
      <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5 text-[#2E9E6B]" />
      <span>{message}</span>
    </div>
    <div className="flex flex-wrap items-center gap-2 shrink-0">
      {fee && (
        <button
          type="button"
          onClick={onPrint}
          className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#0F1F3D] text-white hover:bg-[#1E3A5F] inline-flex items-center gap-1.5"
        >
          <Printer className="w-3.5 h-3.5" />
          {fee.status !== 'Pending' && fee.paidAmount > 0 ? 'Print Receipt' : 'Print Voucher'}
        </button>
      )}
      <button
        type="button"
        onClick={onAddAnother}
        className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-white border border-[#A7F3D0] text-[#065F46] hover:bg-[#D1FAE5]"
      >
        Add another student
      </button>
    </div>
  </div>
);

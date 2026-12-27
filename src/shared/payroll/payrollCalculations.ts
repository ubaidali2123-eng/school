import { PayrollSettings, StaffSalarySetup, TaxSlab } from '../../types/school';

const ONES = [
  '', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine',
  'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen',
  'Seventeen', 'Eighteen', 'Nineteen',
];
const TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

function underThousandToWords(n: number): string {
  const num = Math.floor(n);
  if (num === 0) return '';
  if (num < 20) return ONES[num];
  if (num < 100) {
    const t = TENS[Math.floor(num / 10)];
    const o = ONES[num % 10];
    return o ? `${t}-${o}` : t;
  }
  const h = `${ONES[Math.floor(num / 100)]} Hundred`;
  const rem = num % 100;
  return rem ? `${h} ${underThousandToWords(rem)}` : h;
}

export function numberToPKRWords(amount: number): string {
  const n = Math.max(0, Math.round(amount));
  if (n === 0) return 'Zero Rupees Only';

  const crore = Math.floor(n / 10000000);
  const lakh = Math.floor((n % 10000000) / 100000);
  const thousand = Math.floor((n % 100000) / 1000);
  const rest = n % 1000;

  const parts: string[] = [];
  if (crore) parts.push(`${underThousandToWords(crore)} Crore`);
  if (lakh) parts.push(`${underThousandToWords(lakh)} Lakh`);
  if (thousand) parts.push(`${underThousandToWords(thousand)} Thousand`);
  if (rest) parts.push(underThousandToWords(rest));

  return `${parts.join(' ')} Rupees Only`;
}

export function computeAllowancesSum(s: StaffSalarySetup): number {
  const itemized =
    (s.houseRent || 0) +
    (s.medical || 0) +
    (s.transport || 0) +
    (s.costOfLiving || 0) +
    (s.inchargeAllowance || 0) +
    (s.extraDuty || 0);
  return itemized > 0 ? itemized : s.allowances || 0;
}

export function computeTaxFromSlabs(grossSalary: number, settings: PayrollSettings): number {
  const slabs: TaxSlab[] = settings.taxSlabs || [];
  if (slabs.length > 0) {
    const matched = slabs.find(
      (sl) => grossSalary >= sl.minMonthly && grossSalary <= sl.maxMonthly
    );
    if (matched) {
      return Math.round((grossSalary * matched.pct) / 100);
    }
  }
  return Math.round((grossSalary * (settings.incomeTaxPct || 0)) / 100);
}

export function computeAttendanceDeduction(
  absentDays: number,
  lateDays: number,
  leaveDays: number,
  basicSalary: number,
  settings: PayrollSettings
): number {
  const daysInMonth = Math.max(1, settings.daysInMonth || 30);
  const ratio = Math.max(1, settings.lateToAbsentRatio || 3);
  const freeLeaves = Math.max(0, settings.freeLeavesPerMonth ?? 1);

  const latesAsAbsents = Math.floor(Math.max(0, lateDays) / ratio);
  const excessLeaves = Math.max(0, leaveDays - freeLeaves);
  const chargeableAbsentDays = Math.max(0, absentDays) + latesAsAbsents + excessLeaves;
  const dailyRate = basicSalary / daysInMonth;

  return Math.round(chargeableAbsentDays * dailyRate);
}

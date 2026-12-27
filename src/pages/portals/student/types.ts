import React from 'react';
import {
  AcademicYear,
  SchoolClass,
  SchoolDatabase,
  Student,
  Teacher,
} from '../../../types/school';

export type StudentTabId =
  | 'dashboard'
  | 'schedule'
  | 'attendance'
  | 'assignments'
  | 'online'
  | 'resources'
  | 'grades'
  | 'exams-datesheet'
  | 'exams-results'
  | 'exams-report-card'
  | 'past-papers'
  | 'fees-vouchers'
  | 'fees-receipts'
  | 'notices'
  | 'leave'
  | 'meetings'
  | 'id-card'
  | 'certificates'
  | 'messages'
  | 'library'
  | 'ai-assistant'
  | 'settings'
  | 'profile';

export interface StudentViewProps {
  db: SchoolDatabase;
  setDb: React.Dispatch<React.SetStateAction<SchoolDatabase>>;
  student: Student;
  studentClass: SchoolClass | undefined;
  sectionLabel: string;
  classTeacher: Teacher | undefined;
  currentAcademicYear: AcademicYear | undefined;
  isUrdu: boolean;
  darkMode: boolean;
  onNavigate: (tab: StudentTabId, extra?: { assignmentId?: string; leaveDraft?: string }) => void;
  logActivity: (action: string, details: string) => void;
  notify: (msg: string, tone?: 'success' | 'info' | 'warning' | 'danger') => void;
  updateSessionAvatar: (url: string) => void;
  pendingAssignmentId?: string | null;
  clearPendingAssignment?: () => void;
  pendingLeaveDraft?: string | null;
  clearPendingLeaveDraft?: () => void;
}

export const DAY_ORDER = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] as const;

export function getTodayWeekdayName(): (typeof DAY_ORDER)[number] {
  const names: Record<number, (typeof DAY_ORDER)[number]> = {
    0: 'Monday',
    1: 'Monday',
    2: 'Tuesday',
    3: 'Wednesday',
    4: 'Thursday',
    5: 'Friday',
    6: 'Saturday',
  };
  return names[new Date().getDay()] || 'Monday';
}

export function getCardClass(darkMode: boolean): string {
  return darkMode
    ? 'rounded-[14px] border border-[#243B5E] bg-[#132645] text-white'
    : 'rounded-[14px] border border-[#E3E8EE] bg-white text-[#14323A] shadow-[0_2px_10px_rgba(15,31,61,0.04)]';
}

export function getSubtleClass(darkMode: boolean): string {
  return darkMode
    ? 'rounded-[10px] border border-[#243B5E] bg-[#0F203B] text-[#E2E8F0]'
    : 'rounded-[10px] border border-[#E3E8EE] bg-[#F6F7F9] text-[#14323A]';
}

export function getMutedText(darkMode: boolean): string {
  return darkMode ? 'text-[#A6B8D6]' : 'text-[#526970]';
}

export function getStatusBadgeStyle(tone: 'success' | 'warning' | 'danger' | 'info' | 'neutral', darkMode = false): string {
  if (darkMode) {
    switch (tone) {
      case 'success':
        return 'bg-[#163C2E]/80 text-[#A7F3D0] border border-[#2E9E6B]/50';
      case 'warning':
        return 'bg-[#5A3E10]/60 text-[#FCD34D] border border-[#D9902F]/40';
      case 'danger':
        return 'bg-[#5C1F1A]/60 text-[#FCA5A5] border border-[#D4574B]/40';
      case 'info':
        return 'bg-[#1E3A6E]/70 text-[#BFDBFE] border border-[#4F7FD1]/45';
      default:
        return 'bg-[#1D325B] text-[#C5D3EA] border border-[#243B5E]';
    }
  }
  switch (tone) {
    case 'success':
      return 'bg-[#E5F5F3] text-[#0A7B66] border border-[#B8E3DD]';
    case 'warning':
      return 'bg-[#FDF3E3] text-[#9A6216] border border-[#F0D3A1]';
    case 'danger':
      return 'bg-[#FDECEA] text-[#A8382E] border border-[#F2C0BB]';
    case 'info':
      return 'bg-[#EAF2FD] text-[#2E5FA8] border border-[#B9D2F6]';
    default:
      return 'bg-[#F4F6FA] text-[#526970] border border-[#E3E8EE]';
  }
}

export function DeltaBadge({ value, suffix = '%' }: { value: number; suffix?: string }) {
  if (Math.abs(value) < 0.05) {
    return React.createElement(
      'span',
      { className: 'text-[11px] font-semibold text-[#64748B] tabular-nums' },
      `– 0${suffix}`
    );
  }
  const up = value > 0;
  return React.createElement(
    'span',
    {
      className: `text-[11px] font-bold tabular-nums inline-flex items-center gap-0.5 ${
        up ? 'text-[#1E754E]' : 'text-[#A8382E]'
      }`,
    },
    React.createElement('span', { 'aria-hidden': 'true' }, up ? '▲' : '▼'),
    `${Math.abs(value).toFixed(1)}${suffix}`
  );
}

export function formatShortDate(iso?: string): string {
  if (!iso) return '—';
  const dt = new Date(iso.length === 10 ? `${iso}T00:00:00` : iso);
  if (Number.isNaN(dt.getTime())) return iso;
  return dt.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}

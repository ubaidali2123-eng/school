import React from 'react';
import {
  AcademicYear,
  SchoolClass,
  SchoolDatabase,
  Student,
  Teacher,
  TimetableSlot,
} from '../../../types/school';

export type TeacherTabId =
  | 'dashboard'
  | 'my-classes'
  | 'timetable'
  | 'attendance'
  | 'homework'
  | 'online'
  | 'lessons'
  | 'marks'
  | 'exam-schedule'
  | 'report-cards'
  | 'paper-generator'
  | 'papers'
  | 'notices'
  | 'meetings'
  | 'messages'
  | 'remarks'
  | 'cert-requests'
  | 'library'
  | 'my-attendance'
  | 'leave'
  | 'salary'
  | 'id-card'
  | 'ai-assistant'
  | 'settings'
  | 'profile';

export interface AssignedSectionInfo {
  key: string; // `${classId}::${section}`
  classId: string;
  className: string;
  section: string;
  label: string;
  isClassTeacher: boolean;
  subjects: string[];
  students: Student[];
  room: string;
}

export interface TeacherViewProps {
  db: SchoolDatabase;
  setDb: React.Dispatch<React.SetStateAction<SchoolDatabase>>;
  teacher: Teacher;
  assignedSections: AssignedSectionInfo[];
  homeroomSection: AssignedSectionInfo | undefined;
  myStudents: Student[];
  myStudentIds: Set<string>;
  myClasses: SchoolClass[];
  mySubjects: string[];
  myTimetable: TimetableSlot[];
  currentAcademicYear: AcademicYear | undefined;
  isUrdu: boolean;
  darkMode: boolean;
  onNavigate: (tab: TeacherTabId, extra?: { classKey?: string; studentId?: string; messageDraft?: string; onlineId?: string }) => void;
  logActivity: (action: string, details: string) => void;
  notify: (msg: string, tone?: 'success' | 'info' | 'warning' | 'danger') => void;
  updateSessionAvatar: (url: string) => void;
  pendingClassKey?: string | null;
  clearPendingClassKey?: () => void;
  pendingMessageDraft?: string | null;
  clearPendingMessageDraft?: () => void;
  pendingOnlineId?: string | null;
  clearPendingOnlineId?: () => void;
}

export const TEACHER_ACCENT = '#4A55B5';
export const DAY_ORDER = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] as const;

export function getTodayWeekdayName(): (typeof DAY_ORDER)[number] {
  const map: Record<number, (typeof DAY_ORDER)[number]> = {
    0: 'Monday',
    1: 'Monday',
    2: 'Tuesday',
    3: 'Wednesday',
    4: 'Thursday',
    5: 'Friday',
    6: 'Saturday',
  };
  return map[new Date().getDay()] || 'Monday';
}

export function getCardClass(darkMode: boolean): string {
  return darkMode
    ? 'spotlight-card rounded-[14px] border border-[#243B5E] bg-[#132645] text-white'
    : 'spotlight-card rounded-[14px] border border-[#E3E8EE] bg-white text-[#1B2140] shadow-[0_2px_10px_rgba(15,31,61,0.04)]';
}

export function getSubtleClass(darkMode: boolean): string {
  return darkMode
    ? 'rounded-[10px] border border-[#243B5E] bg-[#0F203B] text-[#E2E8F0]'
    : 'rounded-[10px] border border-[#E3E8EE] bg-[#F6F7F9] text-[#1B2140]';
}

export function getMutedText(darkMode: boolean): string {
  return darkMode ? 'text-[#A6B8D6]' : 'text-[#4B5875]';
}

export function getStatusBadgeStyle(
  tone: 'success' | 'warning' | 'danger' | 'info' | 'indigo' | 'neutral',
  darkMode = false
): string {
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
      case 'indigo':
        return 'bg-[#2B3373]/80 text-[#C7CCF0] border border-[#4A55B5]/55';
      default:
        return 'bg-[#1D325B] text-[#C5D3EA] border border-[#243B5E]';
    }
  }
  switch (tone) {
    case 'success':
      return 'bg-[#E8F6EF] text-[#1E754E] border border-[#BBE5CF]';
    case 'warning':
      return 'bg-[#FDF3E3] text-[#9A6216] border border-[#F0D3A1]';
    case 'danger':
      return 'bg-[#FDECEA] text-[#A8382E] border border-[#F2C0BB]';
    case 'info':
      return 'bg-[#EAF2FD] text-[#2E5FA8] border border-[#B9D2F6]';
    case 'indigo':
      return 'bg-[#EEF0FB] text-[#4A55B5] border border-[#C7CCF0]';
    default:
      return 'bg-[#F4F6FA] text-[#4B5875] border border-[#E3E8EE]';
  }
}

export function DeltaBadge({ value, suffix = '%' }: { value: number | null; suffix?: string }) {
  if (value === null || Number.isNaN(value) || Math.abs(value) < 0.05) {
    return React.createElement(
      'span',
      { className: 'text-[11px] font-semibold text-[#64748B] tabular-nums' },
      '–'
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

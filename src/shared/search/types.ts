import { PortalRole } from '../../types/school';
import type { AdminRoute } from '../../components/AdminLayout';

export type SearchFilterCategory =
  | 'All'
  | 'Pages'
  | 'Students'
  | 'Teachers'
  | 'Classes'
  | 'Fees'
  | 'Exams'
  | 'Notices'
  | 'More'
  | 'Archived';

export type SearchEntityKind =
  | 'Page'
  | 'Student'
  | 'Teacher'
  | 'Class'
  | 'Fee'
  | 'Exam'
  | 'Notice'
  | 'Meeting'
  | 'Certificate'
  | 'Template'
  | 'Inventory'
  | 'Payroll'
  | 'Social'
  | 'Timetable'
  | 'Action';

export interface SearchFilterContext {
  classId?: string;
  sectionId?: string;
  feeStatus?: 'Pending' | 'Partial' | 'Paid';
  lowStockOnly?: boolean;
  attendanceFilter?: 'Absent' | 'Present';
  studentId?: string;
  teacherId?: string;
  settingsTab?: string;
  openNewForm?: boolean;
  queryHint?: string;
}

export interface SearchNavigationTarget {
  portal: PortalRole;
  adminRoute?: AdminRoute;
  teacherTab?: string;
  studentTab?: string;
  filterContext?: SearchFilterContext;
}

export interface SearchIndexItem {
  id: string;
  kind: SearchEntityKind;
  category: Exclude<SearchFilterCategory, 'All' | 'Archived'>;
  title: string;
  subtitle: string;
  badge: string;
  menuPath?: string;
  avatarUrl?: string;
  avatarName?: string;
  isUrdu?: boolean;
  isArchived?: boolean;
  exactNumbers?: string[];
  searchText: string;
  searchLower: string;
  tokens: string[];
  synonyms: string[];
  priority: number;
  target: SearchNavigationTarget;
}

export interface QuickActionItem {
  id: string;
  label: string;
  subtitle: string;
  iconName:
    | 'user-plus'
    | 'graduation-cap'
    | 'check-square'
    | 'file-text'
    | 'wallet'
    | 'bell'
    | 'sparkles'
    | 'calendar'
    | 'scan'
    | 'alert';
  keywords: string[];
  target: SearchNavigationTarget;
}

export interface RecentPageEntry {
  id: string;
  title: string;
  subtitle: string;
  target: SearchNavigationTarget;
  visitedAt: string;
}

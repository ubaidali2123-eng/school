import React, { useState, useCallback, useEffect } from 'react';
import {
  Home,
  Users,
  GraduationCap,
  Wallet,
  CalendarClock,
  FileCheck2,
  Award,
  Banknote,
  Boxes,
  BarChart3,
  Settings,
  LogOut,
  ChevronDown,
  ChevronRight,
  Bell,
  Menu,
  X,
  MessageSquare,
  ScanLine,
  Sun,
  Moon,
  Megaphone,
  BookOpen,
  MessageCircle,
} from 'lucide-react';
import { useSchool } from '../context/SchoolContext';
import { PermissionKey } from '../types/school';
import { AcademicYearMissingBanner } from './CommonUI';
import { PersonAvatar } from './Avatar';
import { AdminProfileModal } from './PersonProfileModals';
import {
  GlobalSearchTrigger,
  openSearchTargetInNewTab,
  SearchNavigationTarget,
  SearchPanel,
  useGlobalSearchShortcut,
} from '../shared/search';

export type AdminRoute =
  | '/admin/home'
  | '/admin/classes'
  | '/admin/attendance'
  | '/admin/add-student'
  | '/admin/id-cards'
  | '/admin/gate-scan'
  | '/admin/face-enrollment'
  | '/admin/teachers'
  | '/admin/leave-approval'
  | '/admin/teacher-attendance'
  | '/admin/teacher-efficiency'
  | '/admin/add-teacher'
  | '/admin/teacher-meeting'
  | '/admin/fees-report'
  | '/admin/submit-fees'
  | '/admin/voucher-generator'
  | '/admin/fee-structure'
  | '/admin/timetable-school'
  | '/admin/timetable-classes'
  | '/admin/timetable-teacher'
  | '/admin/exam-dashboard'
  | '/admin/exam-types'
  | '/admin/results'
  | '/admin/report-card'
  | '/admin/paper-management'
  | '/admin/notices'
  | '/admin/parent-communication'
  | '/admin/whatsapp-demo'
  | '/admin/whatsapp-login'
  | '/admin/whatsapp-send'
  | '/admin/whatsapp-queue'
  | '/admin/whatsapp-history'
  | '/admin/whatsapp-safety'
  | '/admin/library-defaults'
  | '/admin/library-settings'
  | '/admin/library-categories'
  | '/admin/library-books'
  | '/admin/library-issue'
  | '/admin/social-media'
  | '/admin/social/create'
  | '/admin/social/templates'
  | '/admin/social/carousel'
  | '/admin/social/collage'
  | '/admin/social/campaign'
  | '/admin/social/calendar'
  | '/admin/social/history'
  | '/admin/social/saved'
  | '/admin/social/approvals'
  | '/admin/social/settings'
  | '/admin/student-certificates'
  | '/admin/certificate-templates'
  | '/admin/monthly-payroll'
  | '/admin/salary-setup'
  | '/admin/stock-directory'
  | '/admin/stock-allocations'
  | '/admin/reports'
  | '/admin/settings';

export const ROUTE_LABELS: Record<AdminRoute, { group: string; label: string; subtitle: string }> = {
  '/admin/home': {
    group: 'Dashboard',
    label: 'Home',
    subtitle: 'Campus overview across students, faculty, fees management, academic timetable, and exams.',
  },
  '/admin/classes': {
    group: 'Students & Staff / Students',
    label: 'Classes',
    subtitle: 'Classes — Manage grades, sections, capacity, and assigned class teachers',
  },
  '/admin/attendance': {
    group: 'Students & Staff / Students',
    label: 'Attendance',
    subtitle: 'Attendance — Daily student attendance management and status breakdown',
  },
  '/admin/add-student': {
    group: 'Students & Staff / Students',
    label: 'Add Student',
    subtitle: 'Admissions — Enroll students and issue portal login credentials',
  },
  '/admin/id-cards': {
    group: 'Students & Staff / Students',
    label: 'Create Student ID Cards',
    subtitle: 'ID Cards — Generate and print QR-enabled student identity cards',
  },
  '/admin/gate-scan': {
    group: 'Students & Staff / Students',
    label: 'Gate Scan',
    subtitle: 'Gate Scan — Real-time arrival check-in via QR code or face recognition',
  },
  '/admin/face-enrollment': {
    group: 'Students & Staff / Students',
    label: 'Face Enrollment',
    subtitle: 'Biometrics — Capture and manage student facial recognition profiles',
  },
  '/admin/teachers': {
    group: 'Students & Staff / Teachers',
    label: 'All Teachers Profile',
    subtitle: 'Faculty Directory — View profiles, subjects, workloads, and credentials',
  },
  '/admin/leave-approval': {
    group: 'Students & Staff / Teachers',
    label: 'Leave Approval',
    subtitle: 'Leave Management — Review and decide teacher and student leave requests',
  },
  '/admin/teacher-attendance': {
    group: 'Students & Staff / Teachers',
    label: 'Teacher Attendance',
    subtitle: 'Faculty Attendance — Daily staff presence, late, and leave register',
  },
  '/admin/teacher-efficiency': {
    group: 'Students & Staff / Teachers',
    label: 'Teachers Efficiency',
    subtitle: 'Performance — Punctuality, syllabus completion, and assessment turnaround',
  },
  '/admin/add-teacher': {
    group: 'Students & Staff / Teachers',
    label: 'Add Teachers',
    subtitle: 'Onboarding — Register new faculty members and issue portal accounts',
  },
  '/admin/teacher-meeting': {
    group: 'Students & Staff / Teachers',
    label: 'Teacher Meeting',
    subtitle: 'Faculty Meetings — Schedule briefings, track attendance, and record minutes',
  },
  '/admin/fees-report': {
    group: 'Finance / Fees Management',
    label: 'Overall Fees Report',
    subtitle: 'Fee Ledger — Track student fee status, collections, and pending balances',
  },
  '/admin/submit-fees': {
    group: 'Finance / Fees Management',
    label: 'Submit Fees',
    subtitle: 'Fee Collection — Collect monthly challans and print official receipts',
  },
  '/admin/voucher-generator': {
    group: 'Finance / Fees Management',
    label: 'Voucher Generator',
    subtitle: 'Challan Desk — Generate 3-copy printable bank fee vouchers',
  },
  '/admin/fee-structure': {
    group: 'Finance / Fees Management',
    label: 'Fee setup',
    subtitle: 'Fee setup — Configure tuition, transport, and annual charges per class',
  },
  '/admin/timetable-school': {
    group: 'Academics / Time Table',
    label: 'School Time Table',
    subtitle: 'Master Schedule — Overview of daily periods across all classes',
  },
  '/admin/timetable-classes': {
    group: 'Academics / Time Table',
    label: 'Classes Time Table',
    subtitle: 'Class Routine — Manage period timings, subjects, and assigned teachers',
  },
  '/admin/timetable-teacher': {
    group: 'Academics / Time Table',
    label: 'Teacher Time Table',
    subtitle: 'Faculty Routine — Inspect weekly teaching load and free periods',
  },
  '/admin/exam-dashboard': {
    group: 'Academics / Examination',
    label: 'Exam Dashboard',
    subtitle: 'Examinations — Track active exam terms, schedules, and grading progress',
  },
  '/admin/exam-types': {
    group: 'Academics / Examination',
    label: 'Exam Types',
    subtitle: 'Assessment Setup — Configure exam terms, weightage, and grading scales',
  },
  '/admin/results': {
    group: 'Academics / Examination',
    label: 'Results',
    subtitle: 'Marks Entry — Record subject scores and publish class examination results',
  },
  '/admin/report-card': {
    group: 'Academics / Examination',
    label: 'Report Card',
    subtitle: 'Result Cards — Preview and print official student progress report cards',
  },
  '/admin/paper-management': {
    group: 'Academics / Examination',
    label: 'Paper Management',
    subtitle: 'Question Papers — Create, format, and print formatted examination papers',
  },
  '/admin/notices': {
    group: 'Communication & Notification',
    label: 'Alerts & Notices',
    subtitle: 'Notice Board — Publish campus circulars and important announcements',
  },
  '/admin/parent-communication': {
    group: 'Communication & Notification',
    label: 'Parent Communication',
    subtitle: 'Parent Desk — Send updates, fee reminders, and direct messages',
  },
  '/admin/whatsapp-demo': {
    group: 'Communication & Notification',
    label: 'WhatsApp',
    subtitle: 'Example only: simulated parent messaging preview, nothing is sent.',
  },
  '/admin/whatsapp-login': {
    group: 'WhatsApp Messages',
    label: 'WhatsApp Login',
    subtitle: 'Demo mode: connect or disconnect the simulated school WhatsApp session',
  },
  '/admin/whatsapp-send': {
    group: 'WhatsApp Messages',
    label: 'Send Message',
    subtitle: 'Demo mode: send fee reminders, absent alerts, notices, and custom messages',
  },
  '/admin/whatsapp-queue': {
    group: 'WhatsApp Messages',
    label: 'Queue Status',
    subtitle: 'Demo mode: monitor, pause, resume, or retry simulated queued messages',
  },
  '/admin/whatsapp-history': {
    group: 'WhatsApp Messages',
    label: 'Queue History',
    subtitle: 'Demo mode: searchable log of simulated WhatsApp messages and batches',
  },
  '/admin/whatsapp-safety': {
    group: 'WhatsApp Messages',
    label: 'Safety Guidelines',
    subtitle: 'Best practices and pre-send safety checklist for parent messaging',
  },
  '/admin/library-defaults': {
    group: 'Library',
    label: 'Library Defaults',
    subtitle: 'Borrowing limits, fine rules in PKR, timings, shelf & accession formats',
  },
  '/admin/library-settings': {
    group: 'Library',
    label: 'Library Settings',
    subtitle: 'Member cards, barcode labels, permissions, reminders, and receipt templates',
  },
  '/admin/library-categories': {
    group: 'Library',
    label: 'Library Categories',
    subtitle: 'Organize book categories, sub-categories, racks, and display order',
  },
  '/admin/library-books': {
    group: 'Library',
    label: 'Library Books',
    subtitle: 'Catalog, individual copies, accession numbers, CSV import, and labels',
  },
  '/admin/library-issue': {
    group: 'Library',
    label: 'Library Issue',
    subtitle: 'Issue, return, renew, reservations, overdue tracking, and fine receipts',
  },
  '/admin/social-media': {
    group: 'Dashboard',
    label: 'Social Media Posts',
    subtitle: 'Design, translate, customize, and export campus social media posts.',
  },
  '/admin/social/create': {
    group: 'Dashboard',
    label: 'Social Media Posts',
    subtitle: 'Design, translate, customize, and export campus social media posts.',
  },
  '/admin/social/templates': {
    group: 'Dashboard',
    label: 'Social Media Posts',
    subtitle: 'Design, translate, customize, and export campus social media posts.',
  },
  '/admin/social/carousel': {
    group: 'Dashboard',
    label: 'Social Media Posts',
    subtitle: 'Design, translate, customize, and export campus social media posts.',
  },
  '/admin/social/collage': {
    group: 'Dashboard',
    label: 'Social Media Posts',
    subtitle: 'Design, translate, customize, and export campus social media posts.',
  },
  '/admin/social/campaign': {
    group: 'Dashboard',
    label: 'Social Media Posts',
    subtitle: 'Design, translate, customize, and export campus social media posts.',
  },
  '/admin/social/calendar': {
    group: 'Dashboard',
    label: 'Social Media Posts',
    subtitle: 'Design, translate, customize, and export campus social media posts.',
  },
  '/admin/social/history': {
    group: 'Dashboard',
    label: 'Social Media Posts',
    subtitle: 'Design, translate, customize, and export campus social media posts.',
  },
  '/admin/social/saved': {
    group: 'Dashboard',
    label: 'Social Media Posts',
    subtitle: 'Design, translate, customize, and export campus social media posts.',
  },
  '/admin/social/approvals': {
    group: 'Dashboard',
    label: 'Social Media Posts',
    subtitle: 'Design, translate, customize, and export campus social media posts.',
  },
  '/admin/social/settings': {
    group: 'Dashboard',
    label: 'Social Media Posts',
    subtitle: 'Configure AI providers, server-managed secret status, and school branding.',
  },
  '/admin/student-certificates': {
    group: 'Certification',
    label: 'Student Certificates',
    subtitle: 'Certificates — Issue and print official character, leaving, and merit certificates',
  },
  '/admin/certificate-templates': {
    group: 'Certification',
    label: 'Certificate Templates',
    subtitle: 'Template Library — Browse and customize A4 portrait and landscape templates',
  },
  '/admin/monthly-payroll': {
    group: 'Payroll',
    label: 'Monthly Payroll',
    subtitle: 'Payroll Run — Review monthly disbursements, pay staff, and export Excel',
  },
  '/admin/salary-setup': {
    group: 'Payroll',
    label: 'Salary Setup',
    subtitle: 'Compensation — Configure basic pay, allowances, and tax deductions',
  },
  '/admin/stock-directory': {
    group: 'Inventory',
    label: 'Stock Directory',
    subtitle: 'Campus Inventory — Monitor stock levels, suppliers, and low-stock items',
  },
  '/admin/stock-allocations': {
    group: 'Inventory',
    label: 'Stock Allocations',
    subtitle: 'Asset Issue — Track supplies issued to staff, labs, and classrooms',
  },
  '/admin/reports': {
    group: 'Reports',
    label: 'Reports',
    subtitle: 'Institutional Analytics — Attendance, revenue, and academic trends',
  },
  '/admin/settings': {
    group: 'Settings',
    label: 'Settings',
    subtitle: 'System Configuration — School identity, academic years, roles, and backups',
  },
};

interface NavItem {
  label: string;
  route: AdminRoute;
  perm: PermissionKey;
}

interface SubGroup {
  id: string;
  label: string;
  icon: React.ReactNode;
  items: NavItem[];
}

interface TopGroup {
  id: string;
  label: string;
  urduLabel?: string;
  subgroups?: SubGroup[];
  items?: (NavItem & { urduLabel?: string })[];
}

export const SOCIAL_URDU_LABELS: Partial<Record<AdminRoute, string>> = {
  '/admin/social-media': 'پوسٹ بنائیں',
  '/admin/social/create': 'پوسٹ بنائیں',
  '/admin/social/templates': 'ٹیمپلیٹس',
  '/admin/social/carousel': 'کیراسل میکر',
  '/admin/social/collage': 'ایونٹ کولاج',
  '/admin/social/campaign': 'مہم اور ریلز',
  '/admin/social/calendar': 'مواد کیلنڈر',
  '/admin/social/history': 'تیار شدہ تاریخ',
  '/admin/social/saved': 'محفوظ ڈیزائنز',
  '/admin/social/approvals': 'منظوریاں اور ٹریکر',
  '/admin/social/settings': 'سیٹنگز',
};

const SIDEBAR_GROUPS: TopGroup[] = [
  {
    id: 'PEOPLE',
    label: 'STUDENTS & STAFF',
    subgroups: [
      {
        id: 'students-info',
        label: 'Students',
        icon: <GraduationCap className="w-4 h-4" />,
        items: [
          { label: 'Classes', route: '/admin/classes', perm: 'manage_students' },
          { label: 'Attendance', route: '/admin/attendance', perm: 'manage_attendance' },
          { label: 'Add Student', route: '/admin/add-student', perm: 'manage_students' },
          { label: 'Create Student ID Cards', route: '/admin/id-cards', perm: 'manage_students' },
          { label: 'Gate Scan', route: '/admin/gate-scan', perm: 'gate_scan' },
          { label: 'Face Enrollment', route: '/admin/face-enrollment', perm: 'face_enrollment' },
        ],
      },
      {
        id: 'teachers-info',
        label: 'Teachers',
        icon: <Users className="w-4 h-4" />,
        items: [
          { label: 'All Teachers Profile', route: '/admin/teachers', perm: 'manage_teachers' },
          { label: 'Leave Approval', route: '/admin/leave-approval', perm: 'approve_leave' },
          { label: 'Teacher Attendance', route: '/admin/teacher-attendance', perm: 'manage_teachers' },
          { label: 'Teachers Efficiency', route: '/admin/teacher-efficiency', perm: 'manage_teachers' },
          { label: 'Add Teachers', route: '/admin/add-teacher', perm: 'manage_teachers' },
          { label: 'Teacher Meeting', route: '/admin/teacher-meeting', perm: 'manage_teachers' },
        ],
      },
    ],
  },
  {
    id: 'MANAGEMENT',
    label: 'FINANCE',
    subgroups: [
      {
        id: 'fees-mgmt',
        label: 'Fees Management',
        icon: <Wallet className="w-4 h-4" />,
        items: [
          { label: 'Overall Fees Report', route: '/admin/fees-report', perm: 'manage_fees' },
          { label: 'Submit Fees', route: '/admin/submit-fees', perm: 'manage_fees' },
          { label: 'Voucher Generator', route: '/admin/voucher-generator', perm: 'manage_fees' },
          { label: 'Fee setup', route: '/admin/fee-structure', perm: 'manage_fees' },
        ],
      },
    ],
  },
  {
    id: 'ACADEMIC',
    label: 'ACADEMICS',
    subgroups: [
      {
        id: 'timetable',
        label: 'Time Table',
        icon: <CalendarClock className="w-4 h-4" />,
        items: [
          { label: 'School', route: '/admin/timetable-school', perm: 'manage_academics' },
          { label: 'Classes', route: '/admin/timetable-classes', perm: 'manage_academics' },
          { label: 'Teacher', route: '/admin/timetable-teacher', perm: 'manage_academics' },
        ],
      },
      {
        id: 'examination',
        label: 'Examination',
        icon: <FileCheck2 className="w-4 h-4" />,
        items: [
          { label: 'Exam Dashboard', route: '/admin/exam-dashboard', perm: 'manage_exams' },
          { label: 'Exam Types', route: '/admin/exam-types', perm: 'manage_exams' },
          { label: 'Results', route: '/admin/results', perm: 'manage_exams' },
          { label: 'Report Card', route: '/admin/report-card', perm: 'manage_exams' },
          { label: 'Paper Management', route: '/admin/paper-management', perm: 'manage_exams' },
        ],
      },
    ],
    items: [],
  },
  {
    id: 'COMMUNICATION',
    label: 'COMMUNICATION & NOTIFICATION',
    items: [
      { label: 'Alerts & Notices', route: '/admin/notices', perm: 'manage_communication' },
      { label: 'Parent Communication', route: '/admin/parent-communication', perm: 'manage_communication' },
      { label: 'Teacher Meeting', route: '/admin/teacher-meeting', perm: 'manage_communication' },
    ],
  },
  {
    id: 'WHATSAPP',
    label: 'WHATSAPP MESSAGES',
    items: [
      { label: 'WhatsApp Login', route: '/admin/whatsapp-login', perm: 'manage_whatsapp' },
      { label: 'Send Message', route: '/admin/whatsapp-send', perm: 'manage_whatsapp' },
      { label: 'Queue Status', route: '/admin/whatsapp-queue', perm: 'manage_whatsapp' },
      { label: 'Queue History', route: '/admin/whatsapp-history', perm: 'manage_whatsapp' },
      { label: 'Safety Guidelines', route: '/admin/whatsapp-safety', perm: 'manage_whatsapp' },
    ],
  },
  {
    id: 'LIBRARY',
    label: 'LIBRARY',
    items: [
      { label: 'Library Defaults', route: '/admin/library-defaults', perm: 'manage_library' },
      { label: 'Library Settings', route: '/admin/library-settings', perm: 'manage_library' },
      { label: 'Library Categories', route: '/admin/library-categories', perm: 'manage_library' },
      { label: 'Library Books', route: '/admin/library-books', perm: 'manage_library' },
      { label: 'Library Issue', route: '/admin/library-issue', perm: 'manage_library' },
    ],
  },
  {
    id: 'CERTIFICATION',
    label: 'CERTIFICATION',
    items: [
      { label: 'Student Certificates', route: '/admin/student-certificates', perm: 'manage_certificates' },
      { label: 'Certificate Templates', route: '/admin/certificate-templates', perm: 'manage_certificates' },
    ],
  },
  {
    id: 'PAYROLL',
    label: 'PAYROLL',
    items: [
      { label: 'Monthly Payroll', route: '/admin/monthly-payroll', perm: 'manage_payroll' },
      { label: 'Salary Setup', route: '/admin/salary-setup', perm: 'manage_payroll' },
    ],
  },
  {
    id: 'SOCIAL',
    label: 'SOCIAL MEDIA POSTS',
    urduLabel: 'سوشل میڈیا پوسٹس',
    items: [
      { label: 'Social Media Posts', urduLabel: 'سوشل میڈیا پوسٹس', route: '/admin/social-media', perm: 'manage_social' },
    ],
  },
  {
    id: 'INVENTORY',
    label: 'INVENTORY',
    items: [
      { label: 'Stock Directory', route: '/admin/stock-directory', perm: 'manage_inventory' },
      { label: 'Stock Allocations', route: '/admin/stock-allocations', perm: 'manage_inventory' },
    ],
  },
];

export const AdminLayout: React.FC<{
  route: AdminRoute;
  onNavigate: (r: AdminRoute, extra?: { settingsTab?: string; classId?: string }) => void;
  children: React.ReactNode;
}> = ({ route, onNavigate, children }) => {
  const { db, session, logout, hasPermission, currentAcademicYear, navNightMode, toggleNavNightMode, uiLanguage, setPendingSearchFilter } = useSchool();
  const [mobileOpen, setMobileOpen] = useState(false);
  const isSocialRoute = route.startsWith('/admin/social');
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({
    PEOPLE: true,
    MANAGEMENT: true,
    ACADEMIC: true,
    COMMUNICATION: true,
    WHATSAPP: route.startsWith('/admin/whatsapp-'),
    LIBRARY: route.startsWith('/admin/library-'),
    CERTIFICATION: false,
    PAYROLL: false,
    SOCIAL: isSocialRoute,
    INVENTORY: false,
    'students-info': true,
    'teachers-info': false,
    'fees-mgmt': true,
    timetable: false,
    examination: false,
  });

  useEffect(() => {
    if (route.startsWith('/admin/social')) {
      setOpenGroups((prev) => (prev.SOCIAL ? prev : { ...prev, SOCIAL: true }));
    } else if (route.startsWith('/admin/whatsapp-')) {
      setOpenGroups((prev) => (prev.WHATSAPP ? prev : { ...prev, WHATSAPP: true }));
    } else if (route.startsWith('/admin/library-')) {
      setOpenGroups((prev) => (prev.LIBRARY ? prev : { ...prev, LIBRARY: true }));
    }
  }, [route]);

  const [searchOpen, setSearchOpen] = useState(false);
  const [bellOpen, setBellOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [adminProfileOpen, setAdminProfileOpen] = useState(false);
  const currentAdminUser = db.roleUsers.find((u) => u.id === session?.userId);

  const openGlobalSearch = useCallback(() => setSearchOpen(true), []);
  useGlobalSearchShortcut(openGlobalSearch);

  const handleSearchNavigate = useCallback(
    (target: SearchNavigationTarget, openInNewTab?: boolean) => {
      if (openInNewTab) {
        openSearchTargetInNewTab(target);
        return;
      }
      if (target.filterContext) {
        setPendingSearchFilter(target.filterContext);
      }
      if (target.adminRoute) {
        onNavigate(target.adminRoute, {
          settingsTab: target.filterContext?.settingsTab,
          classId: target.filterContext?.classId,
        });
      }
    },
    [onNavigate, setPendingSearchFilter]
  );

  const toggleKey = (key: string) => {
    setOpenGroups((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const pendingLeaves = db.leaveRequests.filter((l) => l.status === 'Pending').length;
  const lowStockCount = db.inventoryItems.filter(
    (i) => i.quantity <= db.settings.lowStockThreshold
  ).length;
  const alertCount = pendingLeaves + lowStockCount + db.notices.slice(0, 2).length;

  const isUrduUi = uiLanguage === 'ur';
  const rawRouteMeta = ROUTE_LABELS[route] || {
    group: 'Admin',
    label: 'Dashboard',
    subtitle: 'School administration overview',
  };
  const routeMeta =
    isUrduUi && isSocialRoute
      ? {
          ...rawRouteMeta,
          group: 'ڈیش بورڈ',
          label: 'سوشل میڈیا پوسٹس',
        }
      : rawRouteMeta;

  const initials = (session?.displayName || 'SA')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((n) => n[0].toUpperCase())
    .join('');

  const navItemClass = (active: boolean) =>
    `w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-[9px] text-[13.5px] leading-[18px] transition-all text-left ${
      active ? 'font-semibold' : 'font-medium nav-item-hover'
    }`;

  const navItemStyle = (active: boolean): React.CSSProperties =>
    active
      ? { backgroundColor: 'var(--bg-nav-active)', color: 'var(--portal-accent)' }
      : { color: 'var(--text-secondary)' };

  const renderSidebarBody = () => (
    <div
      className="flex flex-col h-full select-none"
      style={{ backgroundColor: 'var(--bg-sidebar)', color: 'var(--text-main)' }}
    >
      {/* Institutional Brand */}
      <div
        className="px-4 py-4 border-b flex items-center gap-3"
        style={{ borderColor: 'var(--border-subtle)' }}
      >
        <img
          src={db.settings.logoUrl}
          alt={db.settings.schoolName}
          className="w-10 h-10 rounded-[10px] border p-1 object-contain shrink-0 bg-white"
          style={{ borderColor: 'var(--border-subtle)' }}
          referrerPolicy="no-referrer"
        />
        <div className="min-w-0">
          <p className="text-[11px] font-semibold tracking-wide truncate" style={{ color: 'var(--portal-accent)' }}>
            Administrator
          </p>
          <p className="text-[14px] font-semibold leading-snug truncate" title={`School Admin / ${db.settings.schoolName}`} style={{ color: 'var(--text-main)' }}>
            School Admin / {db.settings.schoolName}
          </p>
          <p className="text-[12px] truncate" style={{ color: 'var(--text-secondary)' }}>
            Session {currentAcademicYear?.name || 'Not Set'}
          </p>
        </div>
      </div>

      {/* Scrollable Menu in Exact Order */}
      <nav className="flex-1 overflow-y-auto px-2 py-1.5 space-y-0.5">
        <button
          onClick={() => {
            onNavigate('/admin/home');
            setMobileOpen(false);
          }}
          className={navItemClass(route === '/admin/home')}
          style={navItemStyle(route === '/admin/home')}
        >
          <span className="flex items-center gap-2.5 truncate">
            <Home
              className="w-4 h-4 shrink-0"
              style={{ color: route === '/admin/home' ? 'var(--portal-accent)' : 'var(--text-secondary)' }}
            />
            <span className="truncate">Home</span>
          </span>
        </button>

        {SIDEBAR_GROUPS.map((grp) => {
          const visibleDirect = grp.items?.filter((i) => hasPermission(i.perm)) || [];
          const hasVisibleSub = grp.subgroups?.some((s) => s.items.some((i) => hasPermission(i.perm))) || false;
          if (visibleDirect.length === 0 && !hasVisibleSub) return null;

          const isGroupOpen = !!openGroups[grp.id];
          const groupIcon =
            grp.id === 'COMMUNICATION' ? (
              <MessageSquare className="w-3.5 h-3.5" />
            ) : grp.id === 'WHATSAPP' ? (
              <MessageCircle className="w-3.5 h-3.5" />
            ) : grp.id === 'LIBRARY' ? (
              <BookOpen className="w-3.5 h-3.5" />
            ) : grp.id === 'CERTIFICATION' ? (
              <Award className="w-3.5 h-3.5" />
            ) : grp.id === 'PAYROLL' ? (
              <Banknote className="w-3.5 h-3.5" />
            ) : grp.id === 'SOCIAL' ? (
              <Megaphone className="w-3.5 h-3.5" />
            ) : grp.id === 'INVENTORY' ? (
              <Boxes className="w-3.5 h-3.5" />
            ) : null;

          const groupDisplayLabel = isUrduUi && grp.urduLabel ? grp.urduLabel : grp.label;

          // Single direct sidebar button for Social Media Posts (no collapsible sub-menus)
          if (grp.id === 'SOCIAL') {
            return (
              <div key={grp.id} className="pt-1.5 border-t space-y-0.5" style={{ borderColor: 'var(--border-subtle)' }}>
                <p
                  className={`px-2.5 text-[11px] font-semibold ${
                    isUrduUi ? 'font-urdu text-[13px]' : 'uppercase tracking-[0.08em]'
                  }`}
                  style={{ color: 'var(--text-section-label)' }}
                >
                  {groupDisplayLabel}
                </p>
                <button
                  onClick={() => {
                    onNavigate('/admin/social-media');
                    setMobileOpen(false);
                  }}
                  className={navItemClass(isSocialRoute)}
                  style={navItemStyle(isSocialRoute)}
                >
                  <span className="flex items-center gap-2.5 truncate">
                    <Megaphone
                      className="w-4 h-4 shrink-0"
                      style={{ color: isSocialRoute ? 'var(--portal-accent)' : 'var(--text-secondary)' }}
                    />
                    <span className={`truncate ${isUrduUi ? 'font-urdu text-[14px]' : ''}`}>
                      {isUrduUi ? 'سوشل میڈیا پوسٹس' : 'Social Media Posts'}
                    </span>
                  </span>
                </button>
              </div>
            );
          }

          return (
            <div key={grp.id} className="pt-1">
              <button
                onClick={() => toggleKey(grp.id)}
                className={`w-full flex items-center justify-between px-2.5 py-0.5 text-[11px] font-semibold transition-colors ${
                  isUrduUi && grp.urduLabel ? 'font-urdu text-[13px]' : 'uppercase tracking-[0.07em]'
                }`}
                style={{ color: 'var(--text-section-label)' }}
              >
                <span className="flex items-center gap-1.5 truncate">
                  {groupIcon}
                  <span className="truncate">{groupDisplayLabel}</span>
                </span>
                {isGroupOpen ? (
                  <ChevronDown className="w-3.5 h-3.5 shrink-0" />
                ) : (
                  <ChevronRight className="w-3.5 h-3.5 shrink-0" />
                )}
              </button>

              {isGroupOpen && (
                <div className="mt-0.5 space-y-0.5 pl-0.5">
                  {grp.subgroups?.map((sub) => {
                    const visibleItems = sub.items.filter((i) => hasPermission(i.perm));
                    if (visibleItems.length === 0) return null;
                    const subOpen = !!openGroups[sub.id];
                    const hasActiveChild = visibleItems.some((i) => i.route === route);

                    return (
                      <div key={sub.id}>
                        <button
                          onClick={() => toggleKey(sub.id)}
                          className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-[9px] text-[13.5px] leading-[18px] transition-colors nav-item-hover ${
                            hasActiveChild ? 'font-semibold' : 'font-medium'
                          }`}
                          style={{ color: hasActiveChild ? 'var(--text-main)' : 'var(--text-secondary)' }}
                        >
                          <span className="flex items-center gap-2.5 truncate">
                            <span
                              className="shrink-0"
                              style={{ color: hasActiveChild ? 'var(--portal-accent)' : 'var(--text-secondary)' }}
                            >
                              {sub.icon}
                            </span>
                            <span className="truncate">{sub.label}</span>
                          </span>
                          {subOpen ? (
                            <ChevronDown className="w-3.5 h-3.5 shrink-0 opacity-75" />
                          ) : (
                            <ChevronRight className="w-3.5 h-3.5 shrink-0 opacity-75" />
                          )}
                        </button>
                        {subOpen && (
                          <div
                            className="mt-0.5 ml-4 pl-2.5 border-l space-y-0.5"
                            style={{ borderColor: 'var(--border-subtle)' }}
                          >
                            {visibleItems.map((item) => {
                              const isActive = route === item.route;
                              return (
                                <button
                                  key={item.route}
                                  onClick={() => {
                                    onNavigate(item.route);
                                    setMobileOpen(false);
                                  }}
                                  className={`w-full text-left px-2.5 py-1.5 rounded-[10px] text-[14px] leading-[20px] transition-all flex items-center justify-between ${
                                    isActive ? 'font-semibold' : 'font-medium nav-item-hover'
                                  }`}
                                  style={
                                    isActive
                                      ? { backgroundColor: 'var(--bg-nav-active)', color: 'var(--portal-accent)' }
                                      : { color: 'var(--text-secondary)' }
                                  }
                                >
                                  <span className="flex items-center gap-2 truncate">
                                    <span
                                      className="w-1.5 h-1.5 rounded-full shrink-0"
                                      style={{
                                        backgroundColor: isActive ? 'var(--portal-accent)' : 'var(--border-control)',
                                      }}
                                    />
                                    <span className="truncate">{item.label}</span>
                                  </span>
                                  {item.route === '/admin/gate-scan' && (
                                    <ScanLine
                                      className="w-3.5 h-3.5 shrink-0"
                                      style={{ color: isActive ? 'var(--portal-accent)' : 'var(--text-secondary)' }}
                                    />
                                  )}
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })}

                  {grp.items
                    ?.filter((i) => hasPermission(i.perm))
                    .map((item) => {
                      const isActive =
                        route === item.route ||
                        (route === '/admin/social-media' && item.route === '/admin/social/create');
                      const itemDisplayLabel = isUrduUi && item.urduLabel ? item.urduLabel : item.label;
                      return (
                        <button
                          key={`${grp.id}-${item.route}`}
                          onClick={() => {
                            onNavigate(item.route);
                            setMobileOpen(false);
                          }}
                          className={navItemClass(isActive)}
                          style={navItemStyle(isActive)}
                        >
                          <span className="flex items-center gap-2.5 truncate">
                            <span
                              className="w-1.5 h-1.5 rounded-full shrink-0 ml-1"
                              style={{
                                backgroundColor: isActive ? 'var(--portal-accent)' : 'var(--border-control)',
                              }}
                            />
                            <span className={`truncate ${isUrduUi && item.urduLabel ? 'font-urdu text-[14px]' : ''}`}>
                              {itemDisplayLabel}
                            </span>
                          </span>
                        </button>
                      );
                    })}
                </div>
              )}
            </div>
          );
        })}

        {/* Bottom Direct Items in Exact Order */}
        {hasPermission('view_reports') && (
          <div className="pt-1.5 border-t space-y-0.5" style={{ borderColor: 'var(--border-subtle)' }}>
            <p
              className="px-2.5 text-[11px] font-semibold uppercase tracking-[0.08em]"
              style={{ color: 'var(--text-section-label)' }}
            >
              REPORTS
            </p>
            <button
              onClick={() => {
                onNavigate('/admin/reports');
                setMobileOpen(false);
              }}
              className={navItemClass(route === '/admin/reports')}
              style={navItemStyle(route === '/admin/reports')}
            >
              <span className="flex items-center gap-2.5 truncate">
                <BarChart3
                  className="w-4 h-4 shrink-0"
                  style={{ color: route === '/admin/reports' ? 'var(--portal-accent)' : 'var(--text-secondary)' }}
                />
                <span className="truncate">Reports</span>
              </span>
            </button>
          </div>
        )}

        {hasPermission('manage_settings') && (
          <div className="pt-1 space-y-0.5">
            <p
              className="px-2.5 text-[11px] font-semibold uppercase tracking-[0.08em]"
              style={{ color: 'var(--text-section-label)' }}
            >
              SETTINGS
            </p>
            <button
              onClick={() => {
                onNavigate('/admin/settings');
                setMobileOpen(false);
              }}
              className={navItemClass(route === '/admin/settings')}
              style={navItemStyle(route === '/admin/settings')}
            >
              <span className="flex items-center gap-2.5 truncate">
                <Settings
                  className="w-4 h-4 shrink-0"
                  style={{ color: route === '/admin/settings' ? 'var(--portal-accent)' : 'var(--text-secondary)' }}
                />
                <span className="truncate">Settings</span>
              </span>
            </button>
          </div>
        )}
      </nav>

      {/* Logout pinned at bottom */}
      <div className="p-3 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
        <button
          onClick={logout}
          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-[10px] text-[14px] leading-[20px] font-medium transition-colors hover:bg-[#FDECEC]"
          style={{ color: 'var(--status-danger)' }}
        >
          <LogOut className="w-4 h-4 shrink-0" />
          <span>Logout</span>
        </button>
      </div>
    </div>
  );

  return (
    <div
      className="min-h-screen w-full max-w-full overflow-x-hidden flex"
      style={{ backgroundColor: 'var(--bg-page)', color: 'var(--text-main)' }}
    >
      {/* Desktop Fixed Sidebar */}
      <aside
        className="app-nav-shell hidden lg:block w-[268px] shrink-0 sticky top-0 h-screen border-r no-print"
        style={{ backgroundColor: 'var(--bg-sidebar)', borderColor: 'var(--border-subtle)' }}
      >
        {renderSidebarBody()}
      </aside>

      {/* Mobile Sidebar Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex no-print">
          <div
            className="app-nav-shell w-[272px] max-w-[85vw] h-full shadow-2xl border-r flex flex-col"
            style={{ backgroundColor: 'var(--bg-sidebar)', borderColor: 'var(--border-subtle)' }}
          >
            <div
              className="flex justify-end p-2 border-b"
              style={{ borderColor: 'var(--border-subtle)' }}
            >
              <button
                onClick={() => setMobileOpen(false)}
                aria-label="Close navigation menu"
                className="p-2 rounded-[10px] nav-item-hover"
                style={{ color: 'var(--text-secondary)' }}
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 min-h-0">{renderSidebarBody()}</div>
          </div>
          <div className="flex-1 bg-black/35" onClick={() => setMobileOpen(false)} />
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 max-w-full overflow-x-hidden flex flex-col">
        {/* Top Bar: Breadcrumb, Search, Nav Night Toggle, Notifications Bell, Profile Menu */}
        <header
          className="app-nav-shell sticky top-0 z-30 h-14 sm:h-16 px-3 sm:px-7 border-b flex items-center justify-between gap-2 sm:gap-4 no-print"
          style={{
            backgroundColor: 'var(--bg-topbar)',
            borderColor: 'var(--border-subtle)',
            color: 'var(--text-main)',
          }}
        >
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <button
              onClick={() => setMobileOpen(true)}
              aria-label="Open menu"
              className="lg:hidden p-2 rounded-[10px] border shrink-0"
              style={{ borderColor: 'var(--border-control)', color: 'var(--text-main)' }}
            >
              <Menu className="w-4 h-4 sm:w-5 sm:h-5" />
            </button>
            <nav aria-label="Breadcrumb" className={`flex items-center gap-1.5 sm:gap-2 text-[12px] sm:text-[13px] min-w-0 truncate ${isUrduUi && isSocialRoute ? 'font-urdu' : ''}`}>
              <span className="hidden sm:inline truncate" style={{ color: 'var(--text-secondary)' }}>
                {routeMeta.group}
              </span>
              <span className="hidden sm:inline" style={{ color: 'var(--text-secondary)' }}>{isSocialRoute ? '>' : '/'}</span>
              <span className="font-semibold truncate" style={{ color: 'var(--text-main)' }}>
                {routeMeta.label}
              </span>
            </nav>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
            {/* Global Search Trigger */}
            <GlobalSearchTrigger onOpen={openGlobalSearch} />

            {/* Nav Night/Day Mode Toggle (Navy Blue Nav Only) */}
            <button
              type="button"
              onClick={toggleNavNightMode}
              aria-label={navNightMode ? 'Switch navigation to day mode' : 'Switch navigation to night mode'}
              title={navNightMode ? 'Nav Day Mode' : 'Nav Night Mode (Navy)'}
              className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-[10px] border nav-item-hover transition-colors text-xs font-medium whitespace-nowrap shrink-0"
              style={{
                borderColor: 'var(--border-control)',
                backgroundColor: 'var(--bg-surface)',
                color: 'var(--text-main)',
              }}
            >
              {navNightMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              <span className="hidden xl:inline">{navNightMode ? 'Day' : 'Night'}</span>
            </button>

            {/* Notifications Bell */}
            <div className="relative">
              <button
                onClick={() => {
                  setBellOpen(!bellOpen);
                  setProfileOpen(false);
                }}
                aria-label="Notifications"
                className="relative p-2 rounded-[10px] border nav-item-hover transition-colors"
                style={{ borderColor: 'var(--border-control)', backgroundColor: 'var(--bg-surface)' }}
              >
                <Bell className="w-4 h-4" style={{ color: 'var(--text-main)' }} />
                {alertCount > 0 && (
                  <span
                    className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-bold text-white flex items-center justify-center tabular-nums"
                    style={{ backgroundColor: 'var(--portal-accent)' }}
                  >
                    {alertCount}
                  </span>
                )}
              </button>

              {bellOpen && (
                <div className="absolute right-0 mt-2 w-[min(20rem,calc(100vw-1.5rem))] surface-card shadow-xl z-40 overflow-hidden">
                  <div
                    className="px-4 py-2.5 border-b flex items-center justify-between"
                    style={{ borderColor: 'var(--border-subtle)' }}
                  >
                    <span className="text-xs font-semibold" style={{ color: 'var(--text-main)' }}>
                      Notifications
                    </span>
                    <button
                      onClick={() => {
                        setBellOpen(false);
                        onNavigate('/admin/notices');
                      }}
                      className="text-xs font-semibold"
                      style={{ color: 'var(--portal-accent)' }}
                    >
                      View all
                    </button>
                  </div>
                  <div className="max-h-72 overflow-y-auto divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
                    {pendingLeaves > 0 && (
                      <button
                        onClick={() => {
                          setBellOpen(false);
                          onNavigate('/admin/leave-approval');
                        }}
                        className="w-full text-left px-4 py-2.5 hover:bg-[#F9F9F7]"
                      >
                        <p className="text-xs font-semibold" style={{ color: 'var(--text-main)' }}>
                          {pendingLeaves} pending leave request{pendingLeaves > 1 ? 's' : ''}
                        </p>
                        <p className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                          Review teacher &amp; parent leave requests
                        </p>
                      </button>
                    )}
                    {lowStockCount > 0 && (
                      <button
                        onClick={() => {
                          setBellOpen(false);
                          onNavigate('/admin/stock-directory');
                        }}
                        className="w-full text-left px-4 py-2.5 hover:bg-[#F9F9F7]"
                      >
                        <p className="text-xs font-semibold" style={{ color: 'var(--text-main)' }}>
                          {lowStockCount} low stock items
                        </p>
                        <p className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                          Below threshold ({db.settings.lowStockThreshold} units)
                        </p>
                      </button>
                    )}
                    {db.notices.slice(0, 3).map((n) => (
                      <div key={n.id} className="px-4 py-2.5">
                        <p className="text-xs font-semibold truncate" style={{ color: 'var(--text-main)' }}>
                          {n.title}
                        </p>
                        <p className="text-[11px] line-clamp-2" style={{ color: 'var(--text-secondary)' }}>
                          {n.body}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Profile Menu (Dark Charcoal Avatar with White Initials) */}
            <div className="relative">
              <button
                onClick={() => {
                  setProfileOpen(!profileOpen);
                  setBellOpen(false);
                }}
                className="flex items-center gap-2.5 pl-1.5 pr-3 py-1.5 rounded-[10px] border nav-item-hover transition-colors"
                style={{ borderColor: 'var(--border-control)', backgroundColor: 'var(--bg-surface)' }}
              >
                <PersonAvatar
                  name={session?.displayName || 'SA'}
                  photoUrl={currentAdminUser?.photoUrl || session?.avatarUrl}
                  size="xs"
                />
                <div className="hidden sm:block text-left">
                  <p className="text-xs font-semibold leading-none" style={{ color: 'var(--text-main)' }}>
                    {session?.displayName}
                  </p>
                  <p className="text-[11px] leading-tight mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                    {session?.subRoleLabel}
                  </p>
                </div>
                <ChevronDown className="w-3.5 h-3.5" style={{ color: 'var(--text-secondary)' }} />
              </button>

              {profileOpen && (
                <div className="absolute right-0 mt-2 w-52 surface-card shadow-xl z-40 py-1 overflow-hidden">
                  <div className="px-3.5 py-2 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
                    <p className="text-xs font-semibold truncate" style={{ color: 'var(--text-main)' }}>
                      {session?.displayName}
                    </p>
                    <p className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                      Role: {session?.subRoleLabel}
                    </p>
                  </div>
                  {currentAdminUser && (
                    <button
                      onClick={() => {
                        setProfileOpen(false);
                        setAdminProfileOpen(true);
                      }}
                      className="w-full text-left px-3.5 py-2 text-xs hover:bg-[#F9F9F7]"
                      style={{ color: 'var(--text-main)' }}
                    >
                      My Profile &amp; Photo
                    </button>
                  )}
                  {hasPermission('manage_settings') && (
                    <button
                      onClick={() => {
                        setProfileOpen(false);
                        onNavigate('/admin/settings');
                      }}
                      className="w-full text-left px-3.5 py-2 text-xs hover:bg-[#F9F9F7]"
                      style={{ color: 'var(--text-main)' }}
                    >
                      School Settings
                    </button>
                  )}
                  <button
                    onClick={() => {
                      setProfileOpen(false);
                      logout();
                    }}
                    className="w-full text-left px-3.5 py-2 text-xs font-semibold hover:bg-[#FDECEC]"
                    style={{ color: 'var(--status-danger)' }}
                  >
                    Logout
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {adminProfileOpen && currentAdminUser && (
          <AdminProfileModal user={currentAdminUser} onClose={() => setAdminProfileOpen(false)} />
        )}

        <SearchPanel
          open={searchOpen}
          onClose={() => setSearchOpen(false)}
          onNavigateTarget={handleSearchNavigate}
        />

        {/* Main Viewport */}
        <main className={`flex-1 w-full min-w-0 overflow-x-hidden mx-auto ${isSocialRoute ? 'p-0 max-w-none' : 'p-3 sm:p-6 lg:p-7 max-w-[1440px]'}`}>
          {/* Standard 28px Page Title + One-Line Subtitle (Home and Social Media Posts render their own shells) */}
          {route !== '/admin/home' && !isSocialRoute && (
            <div className="mb-6 no-print">
              <h1 className="page-title">
                {routeMeta.label}
              </h1>
              <p className="page-subtitle mt-1">
                {routeMeta.subtitle}
              </p>
            </div>
          )}

          {!currentAcademicYear && (
            <AcademicYearMissingBanner
              onCreateClick={() => onNavigate('/admin/settings', { settingsTab: 'academic-years' })}
            />
          )}
          {children}
        </main>
      </div>
    </div>
  );
};

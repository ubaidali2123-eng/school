import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Award,
  Bell,
  BookOpen,
  Calendar,
  CalendarClock,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ClipboardList,
  CreditCard,
  FileCheck2,
  FileSpreadsheet,
  FileText,
  Home,
  LogOut,
  Menu,
  MessageSquare,
  Moon,
  Receipt,
  Search,
  Settings,
  Sparkles,
  Sun,
  User,
  Video,
  Wallet,
  X,
} from 'lucide-react';
import { useSchool } from '../../context/SchoolContext';
import { ensureStudentPortalSeed } from '../../data/studentPortalData';
import { ensureMissedScanSeed } from '../../data/missedScanData';
import { formatClassSection, getStudentSectionTeacher } from '../../utils/sections';
import {
  openSearchTargetInNewTab,
  SearchNavigationTarget,
  SearchPanel,
  useGlobalSearchShortcut,
} from '../../shared/search';
import { StudentTabId, StudentViewProps } from './student/types';
import { DashboardView } from './student/DashboardView';
import { AttendanceView, ScheduleView } from './student/ScheduleAttendanceViews';
import {
  AssignmentsView,
  OnlineClassesView,
  ResourceLibraryView,
} from './student/AssignmentsOnlineResourcesViews';
import { ExamsSectionView, GradesView } from './student/GradesExamsViews';
import { FeesView } from './student/FeesView';
import { LeaveView, MeetingsView, NoticesView } from './student/SchoolLifeViews';
import { CertificatesView, IdCardView, MessagesView } from './student/IdentityMessagesViews';
import {
  AiStudyAssistantView,
  ProfileView,
  SettingsPrivacyView,
} from './student/HelpSettingsProfileViews';
import { MyLibraryView } from '../../shared/library/MyLibraryView';

const TAB_META: Record<StudentTabId, { group: string; label: string; urduLabel: string; subtitle: string }> = {
  dashboard: { group: 'Dashboard', label: 'Dashboard', urduLabel: 'ڈیش بورڈ', subtitle: 'Overview of attendance, results, assignments, fees, and campus updates.' },
  schedule: { group: 'My Class', label: 'Class Schedule', urduLabel: 'کلاس شیڈول', subtitle: 'Weekly timetable grid and daily period timings.' },
  attendance: { group: 'My Class', label: 'Attendance', urduLabel: 'حاضری', subtitle: 'Monthly summary, calendar, subject breakdown, and gate scan log.' },
  assignments: { group: 'My Class', label: 'Assignments', urduLabel: 'اسائنمنٹس', subtitle: 'Pending, submitted, graded, and overdue coursework.' },
  online: { group: 'My Class', label: 'Online Classes', urduLabel: 'آن لائن کلاسز', subtitle: 'Upcoming live sessions, device check, and recordings.' },
  resources: { group: 'My Class', label: 'Resource Library', urduLabel: 'وسائل لائبریری', subtitle: 'Notes, syllabus, worksheets, and study video links.' },
  grades: { group: 'Results', label: 'Grades & GPA', urduLabel: 'گریڈز اور جی پی اے', subtitle: 'Published subject marks, GPA, and term comparison.' },
  'exams-datesheet': { group: 'Results / Exams', label: 'Datesheet', urduLabel: 'ڈیٹ شیٹ', subtitle: 'Upcoming examination schedule and syllabus notes.' },
  'exams-results': { group: 'Results / Exams', label: 'Results', urduLabel: 'نتائج', subtitle: 'Official published examination results only.' },
  'exams-report-card': { group: 'Results / Exams', label: 'Report Card', urduLabel: 'رپورٹ کارڈ', subtitle: 'Printable A4 report card with signatures and PDF download.' },
  'past-papers': { group: 'Results', label: 'Past Papers', urduLabel: 'سابقہ پرچے', subtitle: 'Released past papers and recheck requests.' },
  'fees-vouchers': { group: 'Fees', label: 'Fee Vouchers', urduLabel: 'فیس واؤچرز', subtitle: 'Current & previous vouchers, 3-copy challan, and PDF export.' },
  'fees-receipts': { group: 'Fees', label: 'Payments & Receipts', urduLabel: 'ادائیگیاں اور رسیدیں', subtitle: 'Online fee payment flow and receipt downloads.' },
  notices: { group: 'School', label: 'Notices & Alerts', urduLabel: 'اعلانات اور الرٹس', subtitle: 'School notices, class updates, gate scan & fee alerts.' },
  leave: { group: 'School', label: 'Leave Requests', urduLabel: 'چھٹی کی درخواستیں', subtitle: 'Submit absence applications and track approvals.' },
  meetings: { group: 'School', label: 'Meetings', urduLabel: 'ملاقاتیں', subtitle: 'Parent-teacher meeting schedule and slot requests.' },
  'id-card': { group: 'School', label: 'ID Card', urduLabel: 'شناختی کارڈ', subtitle: 'Front & back digital student ID card with QR code.' },
  certificates: { group: 'School', label: 'Certificates', urduLabel: 'اسناد', subtitle: 'Request Bonafide, Character or Leaving certificates.' },
  messages: { group: 'School', label: 'Messages', urduLabel: 'پیغامات', subtitle: 'Direct messaging with Class Teacher, School Office, and feedback.' },
  library: { group: 'School', label: 'My Library', urduLabel: 'میری لائبریری', subtitle: 'Your issued books, due dates, pending fines in PKR, and read-only catalog search.' },
  'ai-assistant': { group: 'Help', label: 'AI Study Assistant', urduLabel: 'اے آئی اسٹڈی اسسٹنٹ', subtitle: 'Guided tutoring, revision quizzes, study plans, and leave drafts.' },
  settings: { group: 'Help', label: 'Settings & Privacy', urduLabel: 'سیٹنگز اور پرائیویسی', subtitle: 'Language, dark mode, alerts, consent, and data controls.' },
  profile: { group: 'Profile', label: 'Profile', urduLabel: 'پروفائل', subtitle: 'Personal info, student photo, and correction requests.' },
};

const LEGACY_TAB_MAP: Record<string, StudentTabId> = {
  home: 'dashboard',
  timetable: 'schedule',
  fees: 'fees-vouchers',
  results: 'grades',
  chhutti: 'leave',
  online: 'online',
};

export const StudentPortal: React.FC = () => {
  const {
    db,
    setDb,
    session,
    logout,
    currentAcademicYear,
    logActivity,
    uiLanguage,
    setUiLanguage,
    updateSessionAvatar,
  } = useSchool();

  const isUrdu = uiLanguage === 'ur';
  const [darkMode, setDarkMode] = useState(false);
  const [tab, setTab] = useState<StudentTabId>(() => {
    try {
      const p = new URLSearchParams(window.location.search).get('studentTab');
      if (p) {
        if (p in TAB_META) return p as StudentTabId;
        if (p in LEGACY_TAB_MAP) return LEGACY_TAB_MAP[p];
      }
    } catch {
      // ignore
    }
    return 'dashboard';
  });

  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);
  const [toast, setToast] = useState<{ msg: string; tone: 'success' | 'info' | 'warning' | 'danger' } | null>(null);
  const [pendingAssignmentId, setPendingAssignmentId] = useState<string | null>(null);
  const [pendingLeaveDraft, setPendingLeaveDraft] = useState<string | null>(null);

  // Collapsible sidebar groups
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({
    'MY CLASS': true,
    RESULTS: true,
    EXAMS: true,
    FEES: true,
    SCHOOL: true,
    HELP: true,
  });

  const toggleGroup = (g: string) => setOpenGroups((prev) => ({ ...prev, [g]: !prev[g] }));

  const openGlobalSearch = useCallback(() => setSearchOpen(true), []);
  useGlobalSearchShortcut(openGlobalSearch);

  const student = db.students.find((s) => s.id === session?.userId) || db.students[0];

  // Auto-seed deterministic 3-month attendance, 12 assignments, 2 published exams, etc. once
  useEffect(() => {
    if (!student) return;
    setDb((prev) =>
      ensureMissedScanSeed(
        ensureStudentPortalSeed(prev, prev.students.find((s) => s.id === student.id) || prev.students[0])
      )
    );
  }, [student?.id, setDb]);

  const studentClass = db.classes.find((c) => c.id === student?.classId);
  const classTeacher = getStudentSectionTeacher(db, student);
  const sectionLabel = formatClassSection(studentClass?.name, student?.section);

  const notify = useCallback((msg: string, tone: 'success' | 'info' | 'warning' | 'danger' = 'info') => {
    setToast({ msg, tone });
    window.setTimeout(() => setToast((curr) => (curr?.msg === msg ? null : curr)), 3500);
  }, []);

  const handleNavigate = useCallback(
    (next: StudentTabId, extra?: { assignmentId?: string; leaveDraft?: string }) => {
      setTab(next);
      setMobileOpen(false);
      setProfileMenuOpen(false);
      if (extra?.assignmentId) setPendingAssignmentId(extra.assignmentId);
      if (extra?.leaveDraft) setPendingLeaveDraft(extra.leaveDraft);
    },
    []
  );

  const handleSearchNavigate = useCallback(
    (target: SearchNavigationTarget, openInNewTab?: boolean) => {
      if (openInNewTab) {
        openSearchTargetInNewTab(target);
        return;
      }
      const key = target.studentTab || '';
      if (key in TAB_META) {
        handleNavigate(key as StudentTabId);
      } else if (key in LEGACY_TAB_MAP) {
        handleNavigate(LEGACY_TAB_MAP[key]);
      }
    },
    [handleNavigate]
  );

  // Unread notifications badge count
  const unreadCount = useMemo(() => {
    if (!student) return 0;
    const readIds = new Set(db.studentPortalReadNotices?.[student.id] || []);
    const relevantNotices = db.notices.filter(
      (n) => n.audience === 'All' || n.audience === 'Parents' || n.audience === student.classId
    );
    return relevantNotices.filter((n) => !readIds.has(n.id)).length;
  }, [db.notices, db.studentPortalReadNotices, student]);

  if (!student) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F6F7F9] text-[#14323A] p-6">
        <div className="bg-white rounded-[14px] border border-[#E3E8EE] p-8 text-center space-y-3 shadow-xs">
          <p className="font-bold">Student profile not found.</p>
          <button type="button" onClick={logout} className="px-4 py-2 rounded-[10px] bg-[#139A8A] hover:bg-[#0A7B66] text-white text-sm font-semibold">
            Return to Sign In
          </button>
        </div>
      </div>
    );
  }

  const viewProps: StudentViewProps = {
    db,
    setDb,
    student,
    studentClass,
    sectionLabel,
    classTeacher,
    currentAcademicYear,
    isUrdu,
    darkMode,
    onNavigate: handleNavigate,
    logActivity,
    notify,
    updateSessionAvatar,
    pendingAssignmentId,
    clearPendingAssignment: () => setPendingAssignmentId(null),
    pendingLeaveDraft,
    clearPendingLeaveDraft: () => setPendingLeaveDraft(null),
  };

  const navBtn = (id: StudentTabId, label: string, urduLabel: string, Icon: React.FC<{ className?: string }>, indent = false) => {
    const active = tab === id;
    return (
      <button
        key={id}
        type="button"
        onClick={() => handleNavigate(id)}
        className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-full text-[13px] transition-all text-left ${
          indent ? 'pl-8' : ''
        } ${
          active
            ? darkMode
              ? 'bg-[#124E49] text-white font-semibold'
              : 'bg-[#E5F5F3] text-[#0A7B66] font-semibold'
            : darkMode
            ? 'text-[#C5D3EA] hover:bg-[#1D325B] font-medium'
            : 'text-[#14323A] hover:bg-[#F4F6FA] font-medium'
        }`}
      >
        <Icon className="w-4 h-4 shrink-0" />
        <span className={`truncate ${isUrdu ? 'font-urdu text-[13px]' : ''}`}>
          {isUrdu ? urduLabel : label}
        </span>
      </button>
    );
  };

  const groupHeader = (key: string, label: string) => (
    <button
      type="button"
      onClick={() => toggleGroup(key)}
      className={`w-full flex items-center justify-between px-3 py-1 text-[10.5px] font-bold uppercase tracking-[0.08em] ${
        darkMode ? 'text-[#90A4C4]' : 'text-[#64748B]'
      }`}
    >
      <span>{label}</span>
      {openGroups[key] ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
    </button>
  );

  const sidebarContent = (
    <div
      className={`flex flex-col h-full ${
        darkMode ? 'bg-[#132645] text-white' : 'bg-white text-[#14323A]'
      }`}
    >
      {/* Brand */}
      <div className={`px-4 py-4 border-b flex items-center gap-3 ${darkMode ? 'border-[#243B5E]' : 'border-[#E3E8EE]'}`}>
        <img
          src={db.settings.logoUrl}
          alt={db.settings.schoolName}
          className="w-10 h-10 rounded-[10px] border border-[#E3E8EE] p-1 object-contain bg-white shrink-0"
          referrerPolicy="no-referrer"
        />
        <div className="min-w-0">
          <p className={`text-[10px] font-bold uppercase tracking-wider ${darkMode ? 'text-[#5EEAD4]' : 'text-[#139A8A]'}`}>Student Portal</p>
          <p className="text-xs font-bold leading-snug truncate">{db.settings.schoolName}</p>
          <p className={`text-[11px] truncate ${darkMode ? 'text-[#A6B8D6]' : 'text-[#526970]'}`}>
            {sectionLabel}
          </p>
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-4">
        <div className="space-y-1">
          {navBtn('dashboard', 'Dashboard', 'ڈیش بورڈ', Home)}
        </div>

        <div className="space-y-1">
          {groupHeader('MY CLASS', 'MY CLASS')}
          {openGroups['MY CLASS'] && (
            <div className="space-y-0.5">
              {navBtn('schedule', 'Class Schedule', 'کلاس شیڈول', CalendarClock)}
              {navBtn('attendance', 'Attendance', 'حاضری', CheckCircle2)}
              {navBtn('assignments', 'Assignments', 'اسائنمنٹس', ClipboardList)}
              {navBtn('online', 'Online Classes', 'آن لائن کلاسز', Video)}
              {navBtn('resources', 'Resource Library', 'وسائل لائبریری', BookOpen)}
            </div>
          )}
        </div>

        <div className="space-y-1">
          {groupHeader('RESULTS', 'RESULTS')}
          {openGroups['RESULTS'] && (
            <div className="space-y-0.5">
              {navBtn('grades', 'Grades & GPA', 'گریڈز اور جی پی اے', FileSpreadsheet)}
              <button
                type="button"
                onClick={() => toggleGroup('EXAMS')}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-full text-[13px] font-medium ${
                  darkMode ? 'text-[#C5D3EA] hover:bg-[#1D325B]' : 'text-[#14323A] hover:bg-[#F4F6FA]'
                }`}
              >
                <span className="inline-flex items-center gap-2.5">
                  <FileCheck2 className="w-4 h-4" />
                  {isUrdu ? 'امتحانات' : 'Exams'}
                </span>
                {openGroups['EXAMS'] ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
              </button>
              {openGroups['EXAMS'] && (
                <div className="space-y-0.5">
                  {navBtn('exams-datesheet', 'Datesheet', 'ڈیٹ شیٹ', Calendar, true)}
                  {navBtn('exams-results', 'Results', 'نتائج', Award, true)}
                  {navBtn('exams-report-card', 'Report Card', 'رپورٹ کارڈ', FileText, true)}
                </div>
              )}
              {navBtn('past-papers', 'Past Papers', 'سابقہ پرچے', FileText)}
            </div>
          )}
        </div>

        <div className="space-y-1">
          {groupHeader('FEES', 'FEES')}
          {openGroups['FEES'] && (
            <div className="space-y-0.5">
              {navBtn('fees-vouchers', 'Fee Vouchers', 'فیس واؤچرز', Wallet)}
              {navBtn('fees-receipts', 'Payments & Receipts', 'ادائیگیاں اور رسیدیں', Receipt)}
            </div>
          )}
        </div>

        <div className="space-y-1">
          {groupHeader('SCHOOL', 'SCHOOL')}
          {openGroups['SCHOOL'] && (
            <div className="space-y-0.5">
              {navBtn('notices', 'Notices & Alerts', 'اعلانات اور الرٹس', Bell)}
              {navBtn('leave', 'Leave Requests', 'چھٹی کی درخواستیں', FileText)}
              {navBtn('meetings', 'Meetings', 'ملاقاتیں', Calendar)}
              {navBtn('id-card', 'ID Card', 'شناختی کارڈ', CreditCard)}
              {navBtn('certificates', 'Certificates', 'اسناد', Award)}
              {navBtn('messages', 'Messages', 'پیغامات', MessageSquare)}
              {navBtn('library', 'My Library', 'میری لائبریری', BookOpen)}
            </div>
          )}
        </div>

        <div className="space-y-1">
          {groupHeader('HELP', 'HELP')}
          {openGroups['HELP'] && (
            <div className="space-y-0.5">
              {navBtn('ai-assistant', 'AI Study Assistant', 'اے آئی اسٹڈی اسسٹنٹ', Sparkles)}
              {navBtn('settings', 'Settings & Privacy', 'سیٹنگز اور پرائیویسی', Settings)}
            </div>
          )}
        </div>

        <div className={`pt-2 border-t space-y-0.5 ${darkMode ? 'border-[#243B5E]' : 'border-[#E3E8EE]'}`}>
          {navBtn('profile', 'Profile', 'پروفائل', User)}
        </div>
      </nav>

      {/* Red Logout */}
      <div className={`p-3 border-t ${darkMode ? 'border-[#243B5E]' : 'border-[#E3E8EE]'}`}>
        <button
          type="button"
          onClick={() => setLogoutConfirmOpen(true)}
          className="w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-full text-[13px] font-semibold text-[#C0392B] hover:bg-[#FDECEA] transition-colors"
        >
          <LogOut className="w-4 h-4 shrink-0" />
          <span>{isUrdu ? 'لاگ آؤٹ' : 'Logout'}</span>
        </button>
      </div>
    </div>
  );

  const meta = TAB_META[tab];

  return (
    <div
      dir={isUrdu ? 'rtl' : 'ltr'}
      className={`min-h-screen w-full max-w-full overflow-x-hidden flex ${
        darkMode ? 'bg-[#0F203B] text-white' : 'bg-[#F6F7F9] text-[#14323A]'
      }`}
    >
      {/* Desktop Sidebar */}
      <aside className={`hidden lg:block w-[260px] shrink-0 sticky top-0 h-screen border-r no-print ${darkMode ? 'border-[#243B5E]' : 'border-[#E3E8EE]'}`}>
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex no-print">
          <div className="w-[272px] max-w-[85vw] h-full shadow-2xl flex flex-col">
            <div className={`flex justify-end p-2 border-b ${darkMode ? 'bg-[#132645] border-[#243B5E]' : 'bg-white border-[#E3E8EE]'}`}>
              <button type="button" onClick={() => setMobileOpen(false)} aria-label="Close menu" className="p-2 rounded-lg">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 min-h-0">{sidebarContent}</div>
          </div>
          <div className="flex-1 bg-black/45" onClick={() => setMobileOpen(false)} />
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0 max-w-full overflow-x-hidden">
        {/* Navy Top Bar */}
        <header className="sticky top-0 z-30 h-14 sm:h-16 px-3 sm:px-6 bg-[#0F1F3D] text-white flex items-center justify-between gap-2 sm:gap-3 border-b border-white/10 no-print">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open menu"
              className="lg:hidden p-2 rounded-[10px] hover:bg-white/10 shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>
            <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs sm:text-[13px] min-w-0 truncate">
              <span className="hidden sm:inline text-white/70 truncate">{meta.group}</span>
              <span className="hidden sm:inline text-white/45">/</span>
              <span className={`font-semibold text-white truncate ${isUrdu ? 'font-urdu text-sm' : ''}`}>
                {isUrdu ? meta.urduLabel : meta.label}
              </span>
            </nav>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {/* Global Search Trigger */}
            <button
              type="button"
              onClick={openGlobalSearch}
              className="hidden md:flex items-center gap-2 px-3 py-1.5 rounded-[10px] bg-white/10 hover:bg-white/15 border border-white/15 text-xs text-white/85 w-52 lg:w-64"
            >
              <Search className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate flex-1 text-left">Search pages, assignments...</span>
              <span className="text-[10px] px-1.5 py-0.5 rounded bg-white/15 text-white/90">Ctrl K</span>
            </button>
            <button
              type="button"
              onClick={openGlobalSearch}
              aria-label="Search"
              className="md:hidden p-2 rounded-[10px] hover:bg-white/10"
            >
              <Search className="w-4 h-4" />
            </button>

            {/* Language Switch */}
            <button
              type="button"
              onClick={() => setUiLanguage(isUrdu ? 'en' : 'ur')}
              className="px-2.5 py-1.5 rounded-[10px] bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-semibold whitespace-nowrap"
            >
              {isUrdu ? 'EN' : 'اردو'}
            </button>

            {/* Dark Mode Toggle */}
            <button
              type="button"
              onClick={() => setDarkMode((v) => !v)}
              aria-label={darkMode ? 'Light mode' : 'Dark mode'}
              className="p-2 rounded-[10px] bg-white/10 hover:bg-white/15 border border-white/15"
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            {/* Notification Bell */}
            <button
              type="button"
              onClick={() => handleNavigate('notices')}
              aria-label="Notices & Alerts"
              className="relative p-2 rounded-[10px] bg-white/10 hover:bg-white/15 border border-white/15"
            >
              <Bell className="w-4 h-4" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#D9902F] text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                  {unreadCount}
                </span>
              )}
            </button>

            {/* Profile Menu */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setProfileMenuOpen((v) => !v)}
                className="flex items-center gap-2 pl-1 pr-2 py-1 rounded-[10px] bg-white/10 hover:bg-white/15 border border-white/15"
              >
                <div className="w-7 h-7 rounded-full overflow-hidden bg-[#139A8A] flex items-center justify-center text-xs font-bold shrink-0">
                  {student.photoUrl ? (
                    <img src={student.photoUrl} alt={student.fullName} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                  ) : (
                    student.fullName.charAt(0)
                  )}
                </div>
                <span className="hidden sm:inline text-xs font-semibold max-w-[110px] truncate">{student.fullName}</span>
                <ChevronDown className="w-3.5 h-3.5 opacity-80" />
              </button>
              {profileMenuOpen && (
                <div className="absolute right-0 mt-2 w-48 rounded-[12px] bg-white text-[#14323A] border border-[#E3E8EE] shadow-xl py-1.5 z-40">
                  <button
                    type="button"
                    onClick={() => handleNavigate('profile')}
                    className="w-full text-left px-3.5 py-2 text-xs font-semibold hover:bg-[#F6F7F9]"
                  >
                    My Profile
                  </button>
                  <button
                    type="button"
                    onClick={() => handleNavigate('id-card')}
                    className="w-full text-left px-3.5 py-2 text-xs font-semibold hover:bg-[#F6F7F9]"
                  >
                    Digital ID Card
                  </button>
                  <button
                    type="button"
                    onClick={() => handleNavigate('settings')}
                    className="w-full text-left px-3.5 py-2 text-xs font-semibold hover:bg-[#F6F7F9]"
                  >
                    Settings &amp; Privacy
                  </button>
                  <div className="border-t border-[#E3E8EE] my-1" />
                  <button
                    type="button"
                    onClick={() => {
                      setProfileMenuOpen(false);
                      setLogoutConfirmOpen(true);
                    }}
                    className="w-full text-left px-3.5 py-2 text-xs font-semibold text-[#C0392B] hover:bg-[#FDECEA]"
                  >
                    Logout
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Page Body */}
        <main className="flex-1 p-4 sm:p-6 max-w-[1320px] w-full mx-auto space-y-5">
          {toast && (
            <div
              className={`fixed bottom-5 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-full text-xs font-semibold shadow-lg text-white ${
                toast.tone === 'success'
                  ? 'bg-[#2E9E6B]'
                  : toast.tone === 'danger'
                  ? 'bg-[#D4574B]'
                  : toast.tone === 'warning'
                  ? 'bg-[#D9902F]'
                  : 'bg-[#4F7FD1]'
              }`}
            >
              {toast.msg}
            </div>
          )}

          {tab !== 'dashboard' && (
            <div>
              <h1 className={`text-2xl font-bold tracking-tight ${isUrdu ? 'font-urdu text-3xl' : ''}`}>
                {isUrdu ? meta.urduLabel : meta.label}
              </h1>
              <p className={`text-xs sm:text-sm mt-0.5 ${darkMode ? 'text-[#A6B8D6]' : 'text-[#526970]'}`}>
                {meta.subtitle}
              </p>
            </div>
          )}

          {tab === 'dashboard' && <DashboardView {...viewProps} />}
          {tab === 'schedule' && <ScheduleView {...viewProps} />}
          {tab === 'attendance' && <AttendanceView {...viewProps} />}
          {tab === 'assignments' && <AssignmentsView {...viewProps} />}
          {tab === 'online' && <OnlineClassesView {...viewProps} />}
          {tab === 'resources' && <ResourceLibraryView {...viewProps} />}
          {tab === 'grades' && <GradesView {...viewProps} />}
          {(tab === 'exams-datesheet' || tab === 'exams-results' || tab === 'exams-report-card' || tab === 'past-papers') && (
            <ExamsSectionView {...viewProps} mode={tab} />
          )}
          {(tab === 'fees-vouchers' || tab === 'fees-receipts') && <FeesView {...viewProps} mode={tab} />}
          {tab === 'notices' && <NoticesView {...viewProps} />}
          {tab === 'leave' && <LeaveView {...viewProps} />}
          {tab === 'meetings' && <MeetingsView {...viewProps} />}
          {tab === 'id-card' && <IdCardView {...viewProps} />}
          {tab === 'certificates' && <CertificatesView {...viewProps} />}
          {tab === 'messages' && <MessagesView {...viewProps} />}
          {tab === 'library' && (
            <MyLibraryView
              memberType="Student"
              memberId={student.id}
              memberName={student.fullName}
              isUrdu={isUrdu}
              darkMode={darkMode}
            />
          )}
          {tab === 'ai-assistant' && <AiStudyAssistantView {...viewProps} />}
          {tab === 'settings' && (
            <SettingsPrivacyView
              {...viewProps}
              setUiLanguage={setUiLanguage}
              toggleDarkMode={() => setDarkMode((v) => !v)}
            />
          )}
          {tab === 'profile' && <ProfileView {...viewProps} />}
        </main>
      </div>

      {/* Logout Confirm Modal */}
      {logoutConfirmOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white text-[#14323A] rounded-[16px] max-w-sm w-full p-6 space-y-4 shadow-2xl">
            <h3 className="text-base font-bold">Confirm Logout</h3>
            <p className="text-sm text-[#526970]">
              Are you sure you want to log out of the Student Portal? You will be returned to the sign-in page.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setLogoutConfirmOpen(false)}
                className="px-4 py-2 rounded-[10px] text-xs font-semibold border border-[#CBD5E1] hover:bg-[#F6F7F9]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  setLogoutConfirmOpen(false);
                  logout();
                }}
                className="px-4 py-2 rounded-[10px] text-xs font-semibold bg-[#D4574B] text-white hover:opacity-90"
              >
                Logout
              </button>
            </div>
          </div>
        </div>
      )}

      <SearchPanel
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        onNavigateTarget={handleSearchNavigate}
      />
    </div>
  );
};

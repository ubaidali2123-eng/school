import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Banknote,
  Bell,
  BookOpen,
  Calendar,
  CalendarClock,
  CheckSquare,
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
  Search,
  Settings,
  Sparkles,
  Sun,
  User,
  Users,
  Video,
  X,
} from 'lucide-react';
import { useSchool } from '../../context/SchoolContext';
import { ensureTeacherPortalSeed } from '../../data/teacherPortalData';
import { ensurePaperGenSeed } from '../../data/paperGeneratorData';
import { ensureMissedScanSeed } from '../../data/missedScanData';
import { formatClassSection, getSectionStudents } from '../../utils/sections';
import { PersonAvatar } from '../../components/Avatar';
import {
  openSearchTargetInNewTab,
  SearchNavigationTarget,
  SearchPanel,
  useGlobalSearchShortcut,
} from '../../shared/search';
import { AssignedSectionInfo, TeacherTabId, TeacherViewProps } from './teacher/types';
import { DashboardView } from './teacher/DashboardView';
import { MyClassesView, TimetableView } from './teacher/ClassesTimetableViews';
import { HomeworkView, StudentAttendanceView } from './teacher/AttendanceHomeworkViews';
import { LessonPlansResourcesView, OnlineClassesView } from './teacher/OnlineLessonsViews';
import {
  ExamScheduleView,
  MarksEntryView,
  PaperGeneratorView,
  PaperManagementWrapperView,
  ReportCardsView,
} from './teacher/ExamsViews';
import {
  CertRequestsView,
  MeetingsView,
  MessagesView,
  NoticesView,
  StudentRemarksView,
} from './teacher/SchoolViews';
import {
  LeaveRequestsView,
  MyAttendanceView,
  SalaryPayslipsView,
  TeacherIdCardView,
} from './teacher/MyWorkViews';
import {
  AiTeachingAssistantView,
  ProfileView,
  SettingsPrivacyView,
} from './teacher/HelpSettingsProfileViews';
import { MyLibraryView } from '../../shared/library/MyLibraryView';

const TAB_META: Record<TeacherTabId, { group: string; label: string; urduLabel: string; subtitle: string }> = {
  dashboard: { group: 'Dashboard', label: 'Dashboard', urduLabel: 'ڈیش بورڈ', subtitle: 'Overview of today’s schedule, attendance, tasks, notices, and student alerts.' },
  'my-classes': { group: 'My Classes', label: 'My Classes & Students', urduLabel: 'میری کلاسیں', subtitle: 'Assigned class sections, rosters, student profiles, and printable class lists.' },
  timetable: { group: 'My Classes', label: 'Timetable', urduLabel: 'ٹائم ٹیبل', subtitle: 'Read-only weekly and daily schedule with substitution & free period highlights.' },
  attendance: { group: 'My Classes', label: 'Student Attendance', urduLabel: 'طلباء کی حاضری', subtitle: 'Same-day roll call, gate scan preservation, absent alerts, and monthly exports.' },
  homework: { group: 'My Classes', label: 'Homework & Assignments', urduLabel: 'ہوم ورک', subtitle: 'Assign, review, grade, remind, and publish student homework.' },
  online: { group: 'My Classes', label: 'Online Classes', urduLabel: 'آن لائن کلاسز', subtitle: 'Schedule live classes with pre-join checks, moderator controls, and recordings.' },
  lessons: { group: 'My Classes', label: 'Lesson Plans & Resources', urduLabel: 'اسباق اور وسائل', subtitle: 'Weekly/monthly lesson plans, syllabus progress, and shared student resources.' },
  marks: { group: 'Exams', label: 'Marks Entry', urduLabel: 'نمبرز انٹری', subtitle: 'Spreadsheet-style marks entry with auto grading, drafts, and submit lock.' },
  'exam-schedule': { group: 'Exams', label: 'Exam Schedule', urduLabel: 'امتحانی شیڈول', subtitle: 'Datesheet, rooms, and invigilation duty schedule.' },
  'report-cards': { group: 'Exams', label: 'Report Cards', urduLabel: 'رپورٹ کارڈز', subtitle: 'Homeroom report card preview, remarks, behavior grade, and PDF export.' },
  'paper-generator': { group: 'Exams', label: 'Paper Generator', urduLabel: 'پیپر جنریٹر', subtitle: 'Draft bilingual EN/UR question papers and submit for approval.' },
  papers: { group: 'Exams', label: 'Paper Management', urduLabel: 'پیپر مینجمنٹ', subtitle: 'Track paper submissions, moderation status, and printing.' },
  notices: { group: 'School', label: 'Notices', urduLabel: 'اعلانات', subtitle: 'Admin notices and class-level announcements.' },
  meetings: { group: 'School', label: 'Meetings', urduLabel: 'ملاقاتیں', subtitle: 'Approve/reschedule PTM requests and review staff meeting minutes.' },
  messages: { group: 'School', label: 'Messages', urduLabel: 'پیغامات', subtitle: 'Communicate with parents of your students and the Admin office.' },
  remarks: { group: 'School', label: 'Student Remarks', urduLabel: 'طلباء ریمارکس', subtitle: 'Log discipline, achievement, health, and counselling notes with visibility.' },
  'cert-requests': { group: 'School', label: 'Certificates Requests', urduLabel: 'اسناد کی درخواستیں', subtitle: 'Review class certificate requests and forward recommendations to Admin.' },
  library: { group: 'School', label: 'My Library', urduLabel: 'میری لائبریری', subtitle: 'Your issued books, due dates, pending fines in PKR, and read-only catalog search.' },
  'my-attendance': { group: 'My Work', label: 'My Attendance', urduLabel: 'میری حاضری', subtitle: 'Personal 3-month attendance log (Scanned / Manual).' },
  leave: { group: 'My Work', label: 'Leave Requests', urduLabel: 'چھٹی کی درخواستیں', subtitle: 'Leave balances, apply with substitute suggestion, and cancel pending requests.' },
  salary: { group: 'My Work', label: 'Salary & Payslips', urduLabel: 'تنخواہ اور پے سلپس', subtitle: '6-month payslips, tax/EOBI/PF summary, and advance requests.' },
  'id-card': { group: 'My Work', label: 'ID Card', urduLabel: 'شناختی کارڈ', subtitle: 'Front & back digital faculty ID card with QR code and PDF download.' },
  'ai-assistant': { group: 'Help', label: 'AI Teaching Assistant', urduLabel: 'اے آئی اسسٹنٹ', subtitle: 'Voice-enabled EN/UR lesson planning, quizzes, and message drafts.' },
  settings: { group: 'Help', label: 'Settings & Privacy', urduLabel: 'سیٹنگز اور پرائیویسی', subtitle: 'Language, dark mode, notifications, consent, password, and data summary.' },
  profile: { group: 'Profile', label: 'Profile', urduLabel: 'پروفائل', subtitle: 'Photo upload, faculty details, and correction requests.' },
};

const LEGACY_TAB_MAP: Record<string, TeacherTabId> = {
  home: 'dashboard',
  'my-classes': 'my-classes',
  attendance: 'attendance',
  homework: 'homework',
  timetable: 'timetable',
  marks: 'marks',
  papers: 'papers',
  leave: 'leave',
  online: 'online',
  'social-posts': 'notices',
  salary: 'salary',
  profile: 'profile',
};

export const TeacherPortal: React.FC = () => {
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
  const [mobileOpen, setMobileOpen] = useState(false);
  const [logoutConfirm, setLogoutConfirm] = useState(false);
  const [toast, setToast] = useState<{ msg: string; tone: 'success' | 'info' | 'warning' | 'danger' } | null>(null);
  const [pendingClassKey, setPendingClassKey] = useState<string | null>(null);
  const [pendingMessageDraft, setPendingMessageDraft] = useState<string | null>(null);
  const [pendingOnlineId, setPendingOnlineId] = useState<string | null>(null);
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({
    'MY CLASSES': true,
    EXAMS: true,
    SCHOOL: true,
    'MY WORK': true,
    HELP: true,
  });

  const [tab, setTab] = useState<TeacherTabId>(() => {
    try {
      const p = new URLSearchParams(window.location.search).get('teacherTab');
      if (p) {
        if (p in TAB_META) return p as TeacherTabId;
        if (p in LEGACY_TAB_MAP) return LEGACY_TAB_MAP[p];
      }
    } catch {
      // ignore
    }
    return 'dashboard';
  });

  const [searchOpen, setSearchOpen] = useState(false);
  useGlobalSearchShortcut(() => setSearchOpen(true));

  const teacher = useMemo(
    () => db.teachers.find((t) => t.id === session?.userId) || db.teachers[0],
    [db.teachers, session?.userId]
  );

  // Deterministic seed once on mount for the logged-in teacher
  useEffect(() => {
    if (!teacher) return;
    setDb((prev) =>
      ensureMissedScanSeed(ensurePaperGenSeed(ensureTeacherPortalSeed(prev, teacher), teacher))
    );
  }, [teacher?.id, setDb]);

  const notify = useCallback((msg: string, tone: 'success' | 'info' | 'warning' | 'danger' = 'info') => {
    setToast({ msg, tone });
    window.setTimeout(() => setToast((cur) => (cur?.msg === msg ? null : cur)), 3200);
  }, []);

  const handleNavigate = useCallback(
    (
      nextTab: TeacherTabId,
      extra?: { classKey?: string; studentId?: string; messageDraft?: string; onlineId?: string }
    ) => {
      setTab(nextTab);
      setMobileOpen(false);
      if (extra?.classKey) setPendingClassKey(extra.classKey);
      if (extra?.messageDraft) setPendingMessageDraft(extra.messageDraft);
      if (extra?.onlineId) setPendingOnlineId(extra.onlineId);
    },
    []
  );

  // Compute assigned sections, students, classes, subjects, timetable strictly for this teacher
  const assignedSections: AssignedSectionInfo[] = useMemo(() => {
    if (!teacher) return [];
    const seen = new Map<string, { classId: string; section: string; subjects: Set<string> }>();
    const add = (classId: string, section: string, subj?: string) => {
      const sec = section || 'A';
      const key = `${classId}::${sec}`;
      if (!seen.has(key)) seen.set(key, { classId, section: sec, subjects: new Set() });
      if (subj) seen.get(key)!.subjects.add(subj);
    };

    if (teacher.classTeacherOf) {
      const cls = db.classes.find((c) => c.id === teacher.classTeacherOf);
      if (cls) add(cls.id, cls.sections[0] || 'A');
    }

    db.timetable
      .filter((t) => t.teacherId === teacher.id)
      .forEach((t) => add(t.classId, t.section, t.subject));

    db.classes
      .filter((c) => !c.archived)
      .forEach((c) => {
        c.subjects
          .filter((s) => s.teacherId === teacher.id)
          .forEach((s) => add(c.id, c.sections[0] || 'A', s.subjectName));
      });

    if (seen.size === 0) {
      db.classes
        .filter((c) => !c.archived)
        .slice(0, 3)
        .forEach((c) => add(c.id, c.sections[0] || 'A', teacher.subjectSpecialty?.split(',')[0]?.trim() || 'General'));
    }

    const list: AssignedSectionInfo[] = [];
    seen.forEach((val, key) => {
      const cls = db.classes.find((c) => c.id === val.classId);
      if (!cls) return;
      const students = getSectionStudents(db, cls.id, val.section);
      const isCT =
        teacher.classTeacherOf === cls.id &&
        (!teacher.classTeacherSectionId ||
          db.sections.find((s) => s.id === teacher.classTeacherSectionId)?.name === val.section);
      list.push({
        key,
        classId: cls.id,
        className: cls.name,
        section: val.section,
        label: formatClassSection(cls.name, val.section),
        isClassTeacher: isCT || (!teacher.classTeacherOf && list.length === 0),
        subjects: val.subjects.size > 0 ? Array.from(val.subjects) : [teacher.subjectSpecialty?.split(',')[0]?.trim() || 'General'],
        students: students.length > 0 ? students : db.students.filter((s) => s.status === 'Active' && s.classId === cls.id),
        room: cls.room || 'Room 101',
      });
    });
    return list.slice(0, 4);
  }, [db, teacher]);

  const homeroomSection = assignedSections.find((s) => s.isClassTeacher) || assignedSections[0];
  const myStudentIds = useMemo(() => {
    const ids = new Set<string>();
    assignedSections.forEach((sec) => sec.students.forEach((s) => ids.add(s.id)));
    return ids;
  }, [assignedSections]);
  const myStudents = useMemo(
    () => db.students.filter((s) => myStudentIds.has(s.id)),
    [db.students, myStudentIds]
  );
  const myClasses = useMemo(
    () => db.classes.filter((c) => assignedSections.some((s) => s.classId === c.id)),
    [db.classes, assignedSections]
  );
  const mySubjects = useMemo(() => {
    const s = new Set<string>();
    assignedSections.forEach((sec) => sec.subjects.forEach((sub) => s.add(sub)));
    return Array.from(s);
  }, [assignedSections]);
  const myTimetable = useMemo(
    () => db.timetable.filter((t) => t.teacherId === teacher?.id),
    [db.timetable, teacher?.id]
  );

  const unreadNoticesCount = useMemo(
    () =>
      db.notices.filter((n) => n.audience === 'All' || n.audience === 'Teachers').length +
      (db.studentMeetings || []).filter((m) => m.teacherId === teacher?.id && m.status === 'Pending').length,
    [db.notices, db.studentMeetings, teacher?.id]
  );

  const handleSearchNavigate = useCallback(
    (target: SearchNavigationTarget) => {
      if (target.portal === 'teacher' && target.teacherTab) {
        const mapped =
          target.teacherTab in TAB_META
            ? (target.teacherTab as TeacherTabId)
            : LEGACY_TAB_MAP[target.teacherTab] || 'dashboard';
        handleNavigate(mapped);
      }
      setSearchOpen(false);
    },
    [handleNavigate]
  );

  const navGroups: { label: string; items: { id: TeacherTabId; icon: React.FC<{ className?: string }> }[] }[] = [
    {
      label: 'MY CLASSES',
      items: [
        { id: 'my-classes', icon: Users },
        { id: 'timetable', icon: CalendarClock },
        { id: 'attendance', icon: CheckSquare },
        { id: 'homework', icon: ClipboardList },
        { id: 'online', icon: Video },
        { id: 'lessons', icon: BookOpen },
      ],
    },
    {
      label: 'EXAMS',
      items: [
        { id: 'marks', icon: FileSpreadsheet },
        { id: 'exam-schedule', icon: Calendar },
        { id: 'report-cards', icon: FileText },
        { id: 'paper-generator', icon: Sparkles },
        { id: 'papers', icon: FileCheck2 },
      ],
    },
    {
      label: 'SCHOOL',
      items: [
        { id: 'notices', icon: Bell },
        { id: 'meetings', icon: CalendarClock },
        { id: 'messages', icon: MessageSquare },
        { id: 'remarks', icon: FileText },
        { id: 'cert-requests', icon: FileCheck2 },
        { id: 'library', icon: BookOpen },
      ],
    },
    {
      label: 'MY WORK',
      items: [
        { id: 'my-attendance', icon: CheckSquare },
        { id: 'leave', icon: Calendar },
        { id: 'salary', icon: Banknote },
        { id: 'id-card', icon: CreditCard },
      ],
    },
    {
      label: 'HELP',
      items: [
        { id: 'ai-assistant', icon: Sparkles },
        { id: 'settings', icon: Settings },
      ],
    },
  ];

  if (!teacher) return null;

  const viewProps: TeacherViewProps = {
    db,
    setDb,
    teacher,
    assignedSections,
    homeroomSection,
    myStudents,
    myStudentIds,
    myClasses,
    mySubjects,
    myTimetable,
    currentAcademicYear,
    isUrdu,
    darkMode,
    onNavigate: handleNavigate,
    logActivity,
    notify,
    updateSessionAvatar,
    pendingClassKey,
    clearPendingClassKey: () => setPendingClassKey(null),
    pendingMessageDraft,
    clearPendingMessageDraft: () => setPendingMessageDraft(null),
    pendingOnlineId,
    clearPendingOnlineId: () => setPendingOnlineId(null),
  };

  const renderContent = () => {
    switch (tab) {
      case 'dashboard':
        return <DashboardView {...viewProps} />;
      case 'my-classes':
        return <MyClassesView {...viewProps} />;
      case 'timetable':
        return <TimetableView {...viewProps} />;
      case 'attendance':
        return <StudentAttendanceView {...viewProps} />;
      case 'homework':
        return <HomeworkView {...viewProps} />;
      case 'online':
        return <OnlineClassesView {...viewProps} />;
      case 'lessons':
        return <LessonPlansResourcesView {...viewProps} />;
      case 'marks':
        return <MarksEntryView {...viewProps} />;
      case 'exam-schedule':
        return <ExamScheduleView {...viewProps} />;
      case 'report-cards':
        return <ReportCardsView {...viewProps} />;
      case 'paper-generator':
        return <PaperGeneratorView {...viewProps} />;
      case 'papers':
        return <PaperManagementWrapperView {...viewProps} />;
      case 'notices':
        return <NoticesView {...viewProps} />;
      case 'meetings':
        return <MeetingsView {...viewProps} />;
      case 'messages':
        return <MessagesView {...viewProps} />;
      case 'remarks':
        return <StudentRemarksView {...viewProps} />;
      case 'cert-requests':
        return <CertRequestsView {...viewProps} />;
      case 'library':
        return (
          <MyLibraryView
            memberType="Teacher"
            memberId={teacher.id}
            memberName={teacher.fullName}
            isUrdu={isUrdu}
            darkMode={darkMode}
          />
        );
      case 'my-attendance':
        return <MyAttendanceView {...viewProps} />;
      case 'leave':
        return <LeaveRequestsView {...viewProps} />;
      case 'salary':
        return <SalaryPayslipsView {...viewProps} />;
      case 'id-card':
        return <TeacherIdCardView {...viewProps} />;
      case 'ai-assistant':
        return <AiTeachingAssistantView {...viewProps} />;
      case 'settings':
        return <SettingsPrivacyView {...viewProps} />;
      case 'profile':
        return <ProfileView {...viewProps} />;
      default:
        return <DashboardView {...viewProps} />;
    }
  };

  const activeMeta = TAB_META[tab];

  const SidebarBody = (
    <div className="flex flex-col h-full">
      {/* Brand header */}
      <div className={`px-4 py-4 border-b flex items-center gap-3 ${darkMode ? 'border-[#243B5E]' : 'border-[#E3E8EE]'}`}>
        <img
          src={db.settings.logoUrl}
          alt={db.settings.schoolName}
          className="w-9 h-9 rounded-lg object-contain bg-white border border-[#E3E8EE] p-0.5 shrink-0"
        />
        <div className="min-w-0">
          <p className="text-xs font-bold truncate">{db.settings.schoolName}</p>
          <p className={`text-[10px] font-semibold uppercase tracking-wider ${darkMode ? 'text-[#A5B4FC]' : 'text-[#4A55B5]'}`}>Teacher Portal</p>
        </div>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="ml-auto lg:hidden p-1 rounded-lg hover:bg-[#EEF0FB]"
          aria-label="Close sidebar"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Nav links */}
      <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-4">
        <button
          type="button"
          onClick={() => handleNavigate('dashboard')}
          className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-full text-xs font-semibold transition-all cursor-pointer ${
            tab === 'dashboard'
              ? darkMode
                ? 'bg-[#2B3373] text-white'
                : 'bg-[#EEF0FB] text-[#4A55B5]'
              : darkMode
              ? 'text-[#C5D3EA] hover:bg-[#1D325B]'
              : 'text-[#1B2140] hover:bg-[#F4F6FA]'
          }`}
        >
          <Home className="w-4 h-4 shrink-0" />
          <span className="truncate">{isUrdu ? TAB_META.dashboard.urduLabel : TAB_META.dashboard.label}</span>
        </button>

        {navGroups.map((grp) => {
          const isOpen = openGroups[grp.label] ?? true;
          return (
            <div key={grp.label} className="space-y-1">
              <button
                type="button"
                onClick={() => setOpenGroups((p) => ({ ...p, [grp.label]: !isOpen }))}
                className={`w-full px-3 flex items-center justify-between text-[10px] font-bold uppercase tracking-[0.08em] cursor-pointer ${
                  darkMode ? 'text-[#90A4C4] hover:text-white' : 'text-[#64748B] hover:text-[#4A55B5]'
                }`}
              >
                <span>{grp.label}</span>
                {isOpen ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
              </button>
              {isOpen && (
                <div className="space-y-0.5 pt-0.5">
                  {grp.items.map((item) => {
                    const Icon = item.icon;
                    const active = tab === item.id;
                    const meta = TAB_META[item.id];
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleNavigate(item.id)}
                        className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-full text-xs font-medium transition-all cursor-pointer ${
                          active
                            ? darkMode
                              ? 'bg-[#2B3373] text-white font-semibold'
                              : 'bg-[#EEF0FB] text-[#4A55B5] font-semibold'
                            : darkMode
                            ? 'text-[#C5D3EA] hover:bg-[#1D325B]'
                            : 'text-[#1B2140] hover:bg-[#F4F6FA]'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">{isUrdu ? meta.urduLabel : meta.label}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </nav>

      {/* Footer: Profile + Red Logout */}
      <div className={`p-3 border-t space-y-1 ${darkMode ? 'border-[#243B5E]' : 'border-[#E3E8EE]'}`}>
        <button
          type="button"
          onClick={() => handleNavigate('profile')}
          className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-full text-xs font-semibold cursor-pointer ${
            tab === 'profile'
              ? darkMode
                ? 'bg-[#2B3373] text-white'
                : 'bg-[#EEF0FB] text-[#4A55B5]'
              : darkMode
              ? 'text-[#C5D3EA] hover:bg-[#1D325B]'
              : 'text-[#1B2140] hover:bg-[#F4F6FA]'
          }`}
        >
          <User className="w-4 h-4 shrink-0" />
          <span>{isUrdu ? 'پروفائل' : 'Profile'}</span>
        </button>
        <button
          type="button"
          onClick={() => setLogoutConfirm(true)}
          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-full text-xs font-semibold text-[#C0392B] hover:bg-[#FDECEA] transition-colors cursor-pointer"
        >
          <LogOut className="w-4 h-4 shrink-0" />
          <span>{isUrdu ? 'لاگ آؤٹ' : 'Logout'}</span>
        </button>
      </div>
    </div>
  );

  return (
    <div
      dir={isUrdu ? 'rtl' : 'ltr'}
      className={`min-h-screen w-full max-w-full overflow-x-hidden flex ${
        darkMode ? 'bg-[#0F203B] text-white' : 'bg-[#F6F7F9] text-[#1B2140]'
      } ${isUrdu ? 'font-urdu' : ''}`}
    >
      {/* Desktop Sidebar */}
      <aside
        className={`hidden lg:flex lg:flex-col w-64 shrink-0 border-r sticky top-0 h-screen ${
          darkMode ? 'bg-[#132645] border-[#243B5E]' : 'bg-white border-[#E3E8EE]'
        }`}
      >
        {SidebarBody}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-black/45" onClick={() => setMobileOpen(false)} />
          <aside
            className={`relative w-72 max-w-[85vw] h-full shadow-2xl ${
              darkMode ? 'bg-[#132645] text-white' : 'bg-white text-[#1B2140]'
            }`}
          >
            {SidebarBody}
          </aside>
        </div>
      )}

      {/* Main area */}
      <div className="flex-1 flex flex-col min-w-0 max-w-full overflow-x-hidden">
        {/* Navy Top Bar */}
        <header className="sticky top-0 z-30 h-14 px-3 sm:px-6 bg-[#0F1F3D] text-white flex items-center justify-between gap-2 sm:gap-3 shadow-sm">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-1.5 rounded-lg hover:bg-white/10 shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="text-xs truncate">
              <span className="hidden sm:inline text-white/65">{activeMeta.group}</span>
              <span className="hidden sm:inline mx-1.5 text-white/40">&rsaquo;</span>
              <span className="font-semibold text-white">{isUrdu ? activeMeta.urduLabel : activeMeta.label}</span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="hidden sm:inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 border border-white/15 text-xs text-white/85 cursor-pointer"
            >
              <Search className="w-3.5 h-3.5" />
              <span>Search...</span>
              <kbd className="text-[10px] px-1.5 py-0.5 rounded bg-white/15 text-white/80">Ctrl+K</kbd>
            </button>
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              aria-label="Search"
              className="sm:hidden p-1.5 rounded-lg bg-white/10 hover:bg-white/15 cursor-pointer"
            >
              <Search className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setUiLanguage(isUrdu ? 'en' : 'ur')}
              className="px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-semibold cursor-pointer"
            >
              {isUrdu ? 'EN' : 'اردو'}
            </button>
            <button
              type="button"
              onClick={() => setDarkMode((d) => !d)}
              aria-label="Toggle dark mode"
              className="p-1.5 rounded-lg bg-white/10 hover:bg-white/15 cursor-pointer"
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => handleNavigate('notices')}
              aria-label="Notifications"
              className="relative p-1.5 rounded-lg bg-white/10 hover:bg-white/15 cursor-pointer"
            >
              <Bell className="w-4 h-4" />
              {unreadNoticesCount > 0 && (
                <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-[#D9902F] text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                  {unreadNoticesCount > 9 ? '9+' : unreadNoticesCount}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => handleNavigate('profile')}
              className="flex items-center gap-2 pl-1.5 pr-2 py-1 rounded-full bg-white/15 hover:bg-white/25 cursor-pointer"
            >
              <PersonAvatar name={teacher.fullName} photoUrl={teacher.photoUrl} size="sm" />
              <span className="hidden md:inline text-xs font-semibold max-w-[110px] truncate">{teacher.fullName}</span>
            </button>
          </div>
        </header>

        {/* Page Content */}
        <main className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto space-y-5">
          {tab !== 'dashboard' && (
            <div>
              <h1 className="text-xl sm:text-2xl font-bold tracking-[-0.01em]">
                {isUrdu ? activeMeta.urduLabel : activeMeta.label}
              </h1>
              <p className={`text-xs sm:text-sm mt-0.5 ${darkMode ? 'text-[#A6B8D6]' : 'text-[#4B5875]'}`}>
                {activeMeta.subtitle}
              </p>
            </div>
          )}
          {renderContent()}
        </main>
      </div>

      {/* Global Search Panel */}
      <SearchPanel
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        onNavigateTarget={handleSearchNavigate}
      />

      {/* Toast */}
      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-50 px-4 py-2.5 rounded-xl shadow-lg text-xs font-semibold border ${
            toast.tone === 'success'
              ? 'bg-[#E8F6EF] text-[#1E754E] border-[#BBE5CF]'
              : toast.tone === 'warning'
              ? 'bg-[#FDF3E3] text-[#9A6216] border-[#F0D3A1]'
              : toast.tone === 'danger'
              ? 'bg-[#FDECEA] text-[#A8382E] border-[#F2C0BB]'
              : 'bg-[#EEF0FB] text-[#4A55B5] border-[#C7CCF0]'
          }`}
        >
          {toast.msg}
        </div>
      )}

      {/* Logout Confirmation Dialog */}
      {logoutConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/45">
          <div
            className={`w-full max-w-sm rounded-2xl border p-6 space-y-4 shadow-2xl ${
              darkMode ? 'bg-[#132645] border-[#243B5E] text-white' : 'bg-white border-[#E3E8EE] text-[#1B2140]'
            }`}
          >
            <h3 className="text-base font-bold">Sign out of Teacher Portal?</h3>
            <p className={`text-xs ${darkMode ? 'text-[#A6B8D6]' : 'text-[#4B5875]'}`}>
              Your saved attendance, marks, homework, and notices are preserved in the shared school system.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setLogoutConfirm(false)}
                className="px-4 py-2 rounded-lg border border-[#CBD5E1] text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  setLogoutConfirm(false);
                  logout();
                }}
                className="px-4 py-2 rounded-lg bg-[#D4574B] text-white text-xs font-semibold cursor-pointer"
              >
                Logout
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

import React, { useRef, useState } from 'react';
import {
  Users,
  UserCheck,
  CheckSquare,
  Wallet,
  ArrowRight,
  PackageOpen,
  Clock,
  CalendarDays,
  Bell,
  PhoneCall,
  Camera,
} from 'lucide-react';
import { useSchool } from '../../context/SchoolContext';
import { AdminRoute } from '../../components/AdminLayout';
import { formatPKR, todayISO } from '../../utils/formatters';
import { StatusLabel } from '../../components/CommonUI';

export const HomePage: React.FC<{ onNavigate: (r: AdminRoute) => void }> = ({ onNavigate }) => {
  const { db, setDb, session, hasPermission, logActivity } = useSchool();
  const today = todayISO();
  const logoInputRef = useRef<HTMLInputElement | null>(null);
  const [logoError, setLogoError] = useState('');

  const activeStudents = db.students.filter((s) => s.status === 'Active');
  const activeTeachers = db.teachers.filter((t) => t.status !== 'Archived');

  const currentUserRecord = db.roleUsers.find((u) => u.id === session?.userId);
  const adminEmail = currentUserRecord?.email || db.settings.email;
  const canEditLogo =
    session?.subRoleLabel === 'Admin' ||
    session?.subRoleLabel === 'Principal' ||
    hasPermission('manage_settings');

  // Live Today & Overall Student Attendance Metrics (zero hardcoded figures)
  const todayStudentAtt = db.studentAttendance.filter((a) => a.date === today);
  const stuPresentToday = todayStudentAtt.filter((a) => a.status === 'Present' || a.status === 'Late').length;
  const stuAbsentToday = todayStudentAtt.filter((a) => a.status === 'Absent').length;
  const stuLeaveToday = todayStudentAtt.filter((a) => a.status === 'Leave').length;
  const stuAttDenominator = activeStudents.length > 0 ? activeStudents.length : todayStudentAtt.length;
  const stuTodayPct =
    todayStudentAtt.length > 0 && stuAttDenominator > 0
      ? Math.round((stuPresentToday / stuAttDenominator) * 100)
      : 0;

  // Live Teacher Attendance Metrics
  const todayTeacherAtt = db.teacherAttendance.filter((a) => a.date === today);
  const tchPresentToday = todayTeacherAtt.filter(
    (a) => a.status === 'Present' || a.status === 'Late'
  ).length;
  const tchOnLeaveToday = todayTeacherAtt.filter((a) => a.status === 'On Leave').length;
  const tchAttDenominator = activeTeachers.length > 0 ? activeTeachers.length : todayTeacherAtt.length;
  const tchTodayPct =
    todayTeacherAtt.length > 0 && tchAttDenominator > 0
      ? Math.round((tchPresentToday / tchAttDenominator) * 100)
      : 0;

  // Overall Attendance Ring & Prior Comparison
  const totalAttRecords = db.studentAttendance.length;
  const totalAttPresent = db.studentAttendance.filter(
    (a) => a.status === 'Present' || a.status === 'Late'
  ).length;
  const overallAttPct = totalAttRecords > 0 ? (totalAttPresent / totalAttRecords) * 100 : 0;

  const priorAttRecords = db.studentAttendance.filter((a) => a.date !== today);
  const todayAttPctVal =
    todayStudentAtt.length > 0 ? (stuPresentToday / todayStudentAtt.length) * 100 : overallAttPct;
  const priorPct =
    priorAttRecords.length > 0
      ? (priorAttRecords.filter((a) => a.status === 'Present' || a.status === 'Late').length /
          priorAttRecords.length) *
        100
      : todayAttPctVal;
  const attDelta = totalAttRecords > 0 ? Number((todayAttPctVal - priorPct).toFixed(1)) : 0;
  const attDisplay =
    totalAttRecords === 0 ? '0%' : Number.isInteger(overallAttPct) ? `${overallAttPct}%` : `${overallAttPct.toFixed(1)}%`;

  // Ring geometry (viewBox 84x84, stroke 8)
  const ringRadius = 34;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - Math.min(100, Math.max(0, overallAttPct)) / 100);

  // Live Revenue Metrics
  const totalCollected = db.fees.reduce((sum, f) => sum + f.paidAmount, 0);
  const totalBilled = db.fees.reduce((sum, f) => sum + f.totalAmount, 0);
  const revenuePct = totalBilled > 0 ? Math.round((totalCollected / totalBilled) * 100) : 0;

  // Operational summaries
  const lowStockItemsList = db.inventoryItems.filter(
    (i) => i.quantity <= db.settings.lowStockThreshold
  );
  const staffOnLeaveList = db.teacherAttendance.filter(
    (a) => a.date === today && a.status === 'On Leave'
  );
  const upcomingMeetingsList = db.meetings.filter((m) => m.status === 'Scheduled');
  const urgentSafetyFollowUps = (db.safetyFollowUps || []).filter(
    (f) => f.date === today && f.responseStatus === 'Urgent Call Required'
  );

  const handleSpotlightMove = (e: React.MouseEvent<HTMLElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty('--x', `${e.clientX - rect.left}px`);
    e.currentTarget.style.setProperty('--y', `${e.clientY - rect.top}px`);
  };

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !canEditLogo) return;
    if (!['image/jpeg', 'image/png', 'image/webp', 'image/svg+xml'].includes(file.type)) {
      setLogoError('Please upload a PNG or JPG image for the school logo.');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setLogoError('Logo image must be 2MB or smaller.');
      return;
    }
    setLogoError('');
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setDb((prev) => ({
          ...prev,
          settings: { ...prev.settings, logoUrl: reader.result as string },
        }));
        logActivity('School Logo Updated', 'Updated campus logo from Admin Home banner');
      }
    };
    reader.readAsDataURL(file);
  };

  const quickLinks: { title: string; sub: string; route: AdminRoute }[] = [
    {
      title: 'Student Attendance',
      sub: 'Mark daily roll call & monitor attendance records.',
      route: '/admin/attendance',
    },
    {
      title: 'Leave Approval',
      sub: 'Review pending teacher and student leave requests.',
      route: '/admin/leave-approval',
    },
    {
      title: 'Voucher Generator',
      sub: 'Issue 3-copy printable class fee challans in PKR.',
      route: '/admin/voucher-generator',
    },
    {
      title: 'Exam Dashboard',
      sub: 'Manage assessments, schedules, and published grades.',
      route: '/admin/exam-dashboard',
    },
  ];

  const kpiSpotlightVar = { '--spotlight-color': 'rgba(255, 255, 255, 0.50)' } as React.CSSProperties;

  return (
    <div className="space-y-6">
      {/* 1) FULL-WIDTH WELCOME BANNER */}
      <section
        className="relative overflow-hidden w-full rounded-[16px] border p-5 sm:p-6 flex flex-col md:flex-row md:items-center md:justify-between gap-5 shadow-md text-white"
        style={{
          background: 'linear-gradient(135deg, #0F1F3D 0%, #163A9F 55%, #1D4ED8 100%)',
          borderColor: '#1E40AF',
        }}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-16 -right-12 w-56 h-56 rounded-full bg-white/[0.08]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-20 left-1/3 w-48 h-48 rounded-full border border-white/15"
        />

        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center gap-4 min-w-0">
          <div className="relative w-16 h-16 shrink-0">
            <img
              src={db.settings.logoUrl}
              alt={db.settings.schoolName}
              className="w-16 h-16 rounded-full border-2 border-white/90 bg-white object-contain p-1 shadow-md"
              referrerPolicy="no-referrer"
            />
            {canEditLogo && (
              <>
                <input
                  ref={logoInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleLogoUpload}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => logoInputRef.current?.click()}
                  title="Change school logo"
                  aria-label="Change school logo"
                  className="absolute -bottom-0.5 -right-0.5 w-7 h-7 rounded-full bg-[#0F1F3D] text-white border-2 border-white flex items-center justify-center shadow hover:bg-[#1D4ED8] transition-colors"
                >
                  <Camera className="w-3.5 h-3.5" />
                </button>
              </>
            )}
          </div>

          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#BFDBFE]">
              Assalam o Alaikum
            </p>
            <h1 className="text-xl sm:text-2xl font-bold text-white leading-tight mt-0.5 truncate">
              {session?.displayName || 'Administrator'}
            </h1>
            <p className="text-xs sm:text-sm text-[#E2E8F0] mt-1 break-words">
              {session?.subRoleLabel || 'Administrator'} · {db.settings.schoolName} · {adminEmail}
            </p>
            {logoError && (
              <p className="text-xs font-semibold text-[#FCA5A5] mt-1">{logoError}</p>
            )}
          </div>
        </div>

        <div className="relative z-10 flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('/admin/classes')}
            className="px-4 py-2.5 rounded-[10px] text-sm font-semibold bg-white/15 text-white border border-white/30 hover:bg-white/25 transition-colors backdrop-blur-xs"
          >
            View Classes
          </button>
          <button
            type="button"
            onClick={() => onNavigate('/admin/fees-report')}
            className="px-4 py-2.5 rounded-[10px] text-sm font-semibold text-[#0F1F3D] bg-white hover:bg-[#EFF6FF] transition-colors shadow-sm"
          >
            Fees Report
          </button>
        </div>
      </section>

      {urgentSafetyFollowUps.length > 0 && (
        <div
          className="rounded-[12px] border p-4 flex flex-wrap items-center justify-between gap-3"
          style={{
            backgroundColor: '#FEF2F2',
            borderColor: '#FCA5A5',
          }}
        >
          <div className="flex items-center gap-3">
            <PhoneCall className="w-5 h-5 shrink-0 text-[#D4574B]" />
            <div>
              <p className="text-sm font-bold text-[#D4574B]">
                Urgent Gate Safety Alert: {urgentSafetyFollowUps.length} parent(s) reported student left for school with no gate scan
              </p>
              <p className="text-xs text-[#0F1F3D]">
                {urgentSafetyFollowUps.map((u) => `${u.studentName} (${u.contact})`).join(' · ')}
              </p>
            </div>
          </div>
          <button
            onClick={() => onNavigate('/admin/gate-scan')}
            className="px-3.5 py-2 rounded-[10px] text-xs font-semibold text-white bg-[#D4574B] hover:opacity-90 shrink-0"
          >
            Open Gate Scan Follow-Up
          </button>
        </div>
      )}

      {/* 2) FOUR TOP CARDS IN SOFT SKY / TEAL / PEACH / AMBER GRADIENTS */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {/* 1. Total Students */}
        <button
          type="button"
          onMouseMove={handleSpotlightMove}
          onClick={() => onNavigate('/admin/classes')}
          className="spotlight-card text-left rounded-[16px] border p-3.5 sm:p-5 transition-transform hover:-translate-y-0.5 flex flex-col justify-between min-h-[168px] min-w-0 shadow-xs"
          style={{
            ...kpiSpotlightVar,
            background: 'linear-gradient(135deg, #A9CDF8 0%, #DCEBFD 100%)',
            borderColor: '#9AC0F0',
            color: '#0F1F3D',
          }}
        >
          <div className="flex items-start justify-between gap-2 w-full">
            <div className="w-9 h-9 rounded-full bg-white flex items-center justify-center shadow-xs shrink-0">
              <Users className="w-4 h-4 text-[#1D4ED8]" />
            </div>
            <span className="text-[11px] font-semibold uppercase tracking-wide text-[#0F1F3D]/80 text-right">
              Total Students
            </span>
          </div>

          <div className="mt-3 flex items-end justify-between gap-2 w-full min-w-0">
            <div className="min-w-0 flex-1 space-y-1.5">
              <p className="text-2xl sm:text-[32px] font-bold leading-none tabular-nums text-[#0F1F3D]">
                {activeStudents.length}
              </p>
              <p className="text-[11px] sm:text-xs font-semibold text-[#0F1F3D] leading-snug">
                {todayStudentAtt.length > 0
                  ? `Present today ${stuPresentToday} · ${stuTodayPct}%`
                  : '0% · No data yet'}
              </p>
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] font-semibold text-[#0F1F3D]">
                <span className="inline-flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-[#1E754E] inline-block shrink-0" />
                  <span className="tabular-nums">P {stuPresentToday}</span>
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-[#C0392B] inline-block shrink-0" />
                  <span className="tabular-nums">A {stuAbsentToday}</span>
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-[#2E5FA8] inline-block shrink-0" />
                  <span className="tabular-nums">L {stuLeaveToday}</span>
                </span>
              </div>
            </div>
            <ArrowRight className="w-4 h-4 shrink-0 mb-0.5 text-[#0F1F3D]" />
          </div>
        </button>

        {/* 2. Total Teachers */}
        <button
          type="button"
          onMouseMove={handleSpotlightMove}
          onClick={() => onNavigate('/admin/teachers')}
          className="spotlight-card text-left rounded-[16px] border p-3.5 sm:p-5 transition-transform hover:-translate-y-0.5 flex flex-col justify-between min-h-[168px] min-w-0 shadow-xs"
          style={{
            ...kpiSpotlightVar,
            background: 'linear-gradient(135deg, #7CC8BC 0%, #DDEFE6 100%)',
            borderColor: '#72BDB1',
            color: '#0F1F3D',
          }}
        >
          <div className="flex items-start justify-between gap-2 w-full">
            <div className="w-9 h-9 rounded-full bg-white flex items-center justify-center shadow-xs shrink-0">
              <UserCheck className="w-4 h-4 text-[#0F766E]" />
            </div>
            <span className="text-[11px] font-semibold uppercase tracking-wide text-[#0F1F3D]/80 text-right">
              Total Teachers
            </span>
          </div>

          <div className="mt-3 flex items-end justify-between gap-2 w-full min-w-0">
            <div className="min-w-0 flex-1 space-y-1.5">
              <p className="text-2xl sm:text-[32px] font-bold leading-none tabular-nums text-[#0F1F3D]">
                {activeTeachers.length}
              </p>
              <p className="text-[11px] sm:text-xs font-semibold text-[#0F1F3D] leading-snug">
                {todayTeacherAtt.length > 0
                  ? `Present today ${tchPresentToday} · ${tchTodayPct}%`
                  : '0% · No data yet'}
              </p>
              <p className="text-[11px] font-semibold text-[#334155]">
                {todayTeacherAtt.length > 0
                  ? `${tchOnLeaveToday} on leave`
                  : 'No attendance marked today'}
              </p>
            </div>
            <ArrowRight className="w-4 h-4 shrink-0 mb-0.5 text-[#0F1F3D]" />
          </div>
        </button>

        {/* 3. Attendance with Donut Ring */}
        <button
          type="button"
          onMouseMove={handleSpotlightMove}
          onClick={() => onNavigate('/admin/attendance')}
          className="spotlight-card text-left rounded-[16px] border p-3.5 sm:p-5 transition-transform hover:-translate-y-0.5 flex flex-col justify-between min-h-[168px] min-w-0 shadow-xs"
          style={{
            ...kpiSpotlightVar,
            background: 'linear-gradient(135deg, #FBD3B0 0%, #FDEBDA 100%)',
            borderColor: '#F0C49E',
            color: '#0F1F3D',
          }}
        >
          <div className="flex items-start justify-between gap-2 w-full">
            <div className="w-9 h-9 rounded-full bg-white flex items-center justify-center shadow-xs shrink-0">
              <CheckSquare className="w-4 h-4 text-[#C25E12]" />
            </div>
            <span className="text-[11px] font-semibold uppercase tracking-wide text-[#0F1F3D]/80 text-right">
              Attendance
            </span>
          </div>

          <div className="mt-2 flex items-end justify-between gap-2 w-full min-w-0">
            <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
              <div className="relative w-16 h-16 sm:w-[84px] sm:h-[84px] shrink-0">
                <svg viewBox="0 0 84 84" className="w-full h-full -rotate-90" aria-hidden="true">
                  <circle
                    cx="42"
                    cy="42"
                    r={ringRadius}
                    fill="none"
                    stroke="rgba(255,255,255,0.72)"
                    strokeWidth={8}
                  />
                  <circle
                    cx="42"
                    cy="42"
                    r={ringRadius}
                    fill="none"
                    stroke="#2E9E6B"
                    strokeWidth={8}
                    strokeLinecap="round"
                    strokeDasharray={ringCircumference}
                    strokeDashoffset={ringOffset}
                  />
                </svg>
                <div className="absolute inset-0 flex items-center justify-center">
                  <span className="text-[12px] sm:text-[14px] font-bold tabular-nums text-[#0F1F3D]">
                    {attDisplay}
                  </span>
                </div>
              </div>

              <div className="min-w-0">
                <p className="text-[11px] sm:text-xs font-semibold text-[#0F1F3D] leading-tight">
                  Overall Attendance
                </p>
                {totalAttRecords === 0 ? (
                  <p className="text-[11px] font-medium text-[#4B5875] mt-1">No data yet</p>
                ) : attDelta === 0 ? (
                  <p className="text-[11px] font-semibold text-[#4B5875] mt-1">– no change</p>
                ) : (
                  <p
                    className="text-[11px] font-bold tabular-nums mt-1"
                    style={{ color: attDelta > 0 ? '#1E754E' : '#C0392B' }}
                  >
                    {attDelta > 0 ? `▲ +${attDelta}%` : `▼ ${attDelta}%`} vs prior
                  </p>
                )}
              </div>
            </div>
            <ArrowRight className="w-4 h-4 shrink-0 mb-0.5 text-[#0F1F3D]" />
          </div>
        </button>

        {/* 4. Total Revenue */}
        <button
          type="button"
          onMouseMove={handleSpotlightMove}
          onClick={() => onNavigate('/admin/fees-report')}
          className="spotlight-card text-left rounded-[16px] border p-3.5 sm:p-5 transition-transform hover:-translate-y-0.5 flex flex-col justify-between min-h-[168px] min-w-0 shadow-xs"
          style={{
            ...kpiSpotlightVar,
            background: 'linear-gradient(135deg, #F7A55A 0%, #FBD7B0 100%)',
            borderColor: '#EC9A4F',
            color: '#0F1F3D',
          }}
        >
          <div className="flex items-start justify-between gap-2 w-full">
            <div className="w-9 h-9 rounded-full bg-white flex items-center justify-center shadow-xs shrink-0">
              <Wallet className="w-4 h-4 text-[#B45309]" />
            </div>
            <span className="text-[11px] font-semibold uppercase tracking-wide text-[#0F1F3D]/80 text-right">
              Total Revenue
            </span>
          </div>

          <div className="mt-3 flex items-end justify-between gap-2 w-full min-w-0">
            <div className="min-w-0 flex-1 space-y-1.5">
              <p
                className="text-[17px] sm:text-[21px] xl:text-[24px] font-bold leading-tight tabular-nums text-[#0F1F3D] break-words"
                title={formatPKR(totalCollected)}
              >
                {formatPKR(totalCollected)}
              </p>
              <p className="text-[11px] sm:text-xs font-semibold text-[#0F1F3D]/85 leading-snug break-words">
                {totalBilled > 0
                  ? `Collected ${revenuePct}% of ${formatPKR(totalBilled)} billed`
                  : '0% · No data yet'}
              </p>
              <div className="w-full h-1.5 rounded-full bg-white/60 overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#B45309] transition-all"
                  style={{ width: `${Math.min(100, Math.max(0, revenuePct))}%` }}
                />
              </div>
            </div>
            <ArrowRight className="w-4 h-4 shrink-0 mb-0.5 text-[#0F1F3D]" />
          </div>
        </button>
      </div>

      {/* ROW 2: FOUR QUICK ACTION CARDS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {quickLinks.map((ql) => (
          <button
            key={ql.route}
            type="button"
            onClick={() => onNavigate(ql.route)}
            className="group bg-white rounded-[12px] border border-[#E3E8EE] p-4 text-left flex items-start justify-between gap-3 hover:border-[#1D4ED8]/40 hover:bg-[#F8FAFC] transition-colors shadow-xs"
          >
            <div className="min-w-0">
              <p className="text-sm font-semibold text-[#0F1F3D] group-hover:text-[#1D4ED8] group-hover:underline">
                {ql.title}
              </p>
              <p className="text-xs mt-1 leading-relaxed text-[#4B5875]">
                {ql.sub}
              </p>
            </div>
            <ArrowRight className="w-4 h-4 shrink-0 mt-0.5 text-[#1D4ED8] transition-transform group-hover:translate-x-0.5" />
          </button>
        ))}
      </div>

      {/* ROW 3: Clean Operational Summary Cards (No Graphs) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Latest Notices */}
        <div className="lg:col-span-5 surface-card p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="section-title flex items-center gap-2">
              <Bell className="w-4 h-4 text-[#1D4ED8]" />
              Latest Notices
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('/admin/notices')}
              className="text-xs font-semibold text-[#1D4ED8] hover:text-[#1E3A8A] hover:underline"
            >
              View all
            </button>
          </div>
          <div className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
            {db.notices.slice(0, 4).map((n) => (
              <div key={n.id} className="py-2.5 first:pt-0 last:pb-0">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-semibold truncate" title={n.title} style={{ color: 'var(--text-main)' }}>
                    {n.title}
                  </p>
                  <span className="text-[12px] shrink-0 tabular-nums" style={{ color: 'var(--text-secondary)' }}>
                    {n.scheduledFor}
                  </span>
                </div>
                <p className="text-[12px] line-clamp-2 mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                  {n.body}
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* Upcoming Meetings */}
        <div className="lg:col-span-4 surface-card p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="section-title flex items-center gap-2">
              <CalendarDays className="w-4 h-4 text-[#1D4ED8]" />
              Upcoming Meetings
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('/admin/teacher-meeting')}
              className="text-xs font-semibold text-[#1D4ED8] hover:text-[#1E3A8A] hover:underline"
            >
              Schedule
            </button>
          </div>
          {upcomingMeetingsList.length === 0 ? (
            <p className="text-[12px]" style={{ color: 'var(--text-secondary)' }}>
              No upcoming faculty meetings scheduled.
            </p>
          ) : (
            <div className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
              {upcomingMeetingsList.slice(0, 4).map((m) => (
                <div key={m.id} className="py-2.5 first:pt-0 last:pb-0 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-semibold truncate" title={m.title} style={{ color: 'var(--text-main)' }}>
                      {m.title}
                    </p>
                    <StatusLabel tone="info" text={m.status} />
                  </div>
                  <p className="text-[12px] tabular-nums" style={{ color: 'var(--text-secondary)' }}>
                    {m.date} · {m.time} · {m.venue}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Low Stock Alerts & Staff on Leave Small Cards */}
        <div className="lg:col-span-3 flex flex-col gap-4">
          <button
            type="button"
            onClick={() => onNavigate('/admin/stock-directory')}
            className="surface-card p-4 text-left hover:bg-[#F8FAFC] transition-colors flex-1 flex flex-col justify-between"
          >
            <div className="flex items-center justify-between w-full">
              <span className="section-title">Low Stock Alerts</span>
              <PackageOpen className="w-4 h-4 text-[#D97706]" />
            </div>
            <div className="mt-3">
              <p className="stat-value">{lowStockItemsList.length}</p>
              <p className="text-[12px] mt-1 truncate text-[#D97706]">
                {lowStockItemsList.length > 0
                  ? lowStockItemsList.slice(0, 2).map((i) => i.name).join(', ')
                  : `All items above ${db.settings.lowStockThreshold} units`}
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('/admin/leave-approval')}
            className="surface-card p-4 text-left hover:bg-[#F8FAFC] transition-colors flex-1 flex flex-col justify-between"
          >
            <div className="flex items-center justify-between w-full">
              <span className="section-title">Staff on Leave</span>
              <Clock className="w-4 h-4 text-[#1D4ED8]" />
            </div>
            <div className="mt-3">
              <p className="stat-value">{staffOnLeaveList.length}</p>
              <p className="text-[12px] mt-1 truncate" style={{ color: 'var(--text-secondary)' }}>
                {staffOnLeaveList.length > 0
                  ? staffOnLeaveList
                      .map((a) => db.teachers.find((t) => t.id === a.teacherId)?.fullName)
                      .filter(Boolean)
                      .join(', ')
                  : `${db.leaveRequests.filter((l) => l.status === 'Pending').length} pending leave approvals`}
              </p>
            </div>
          </button>
        </div>
      </div>
    </div>
  );
};

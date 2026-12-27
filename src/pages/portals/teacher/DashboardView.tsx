import React, { useRef } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Bell,
  BookOpen,
  CalendarClock,
  Camera,
  CheckSquare,
  ClipboardList,
  Clock,
  FileSpreadsheet,
  Radio,
  Video,
} from 'lucide-react';
import { todayISO } from '../../../utils/formatters';
import { PersonAvatar } from '../../../components/Avatar';
import {
  DeltaBadge,
  formatShortDate,
  getCardClass,
  getMutedText,
  getStatusBadgeStyle,
  getTodayWeekdayName,
  TeacherViewProps,
} from './types';

export const DashboardView: React.FC<TeacherViewProps> = ({
  db,
  setDb,
  teacher,
  assignedSections,
  homeroomSection,
  myStudents,
  myStudentIds,
  mySubjects,
  myTimetable,
  isUrdu,
  darkMode,
  onNavigate,
  logActivity,
  notify,
  updateSessionAvatar,
}) => {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const today = todayISO();
  const todayDay = getTodayWeekdayName();
  const card = getCardClass(darkMode);
  const muted = getMutedText(darkMode);

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      notify('Please upload a JPG or PNG image.', 'warning');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      notify('Image size must be 2 MB or smaller.', 'warning');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const url = typeof reader.result === 'string' ? reader.result : '';
      if (!url) return;
      setDb((prev) => ({
        ...prev,
        teachers: prev.teachers.map((t) => (t.id === teacher.id ? { ...t, photoUrl: url } : t)),
      }));
      updateSessionAvatar(url);
      logActivity('Teacher Profile Photo', `${teacher.fullName} updated profile photo from Dashboard.`);
      notify('Profile photo updated.', 'success');
    };
    reader.readAsDataURL(file);
  };

  // Today's classes from timetable
  const todaySlots = myTimetable
    .filter((t) => t.day === todayDay)
    .sort((a, b) => a.periodNumber - b.periodNumber);

  // Today's student attendance across teacher's own students
  const todayAttRecords = db.studentAttendance.filter(
    (a) => a.date === today && myStudentIds.has(a.studentId)
  );
  const markedPresentToday = todayAttRecords.filter((a) => a.status === 'Present' || a.status === 'Late').length;
  const totalOwnStudents = myStudents.length || 1;
  const todayAttPct =
    todayAttRecords.length > 0 ? Math.round((markedPresentToday / todayAttRecords.length) * 100) : 0;

  // Compare with previous records
  const prevMonthPrefix = (() => {
    const d = new Date();
    d.setMonth(d.getMonth() - 1);
    return d.toISOString().slice(0, 7);
  })();
  const prevAttRecords = db.studentAttendance.filter(
    (a) => a.date.startsWith(prevMonthPrefix) && myStudentIds.has(a.studentId)
  );
  const prevAttPct =
    prevAttRecords.length > 0
      ? (prevAttRecords.filter((a) => a.status === 'Present' || a.status === 'Late').length / prevAttRecords.length) *
        100
      : null;
  const attDelta = todayAttRecords.length > 0 && prevAttPct !== null ? todayAttPct - prevAttPct : null;

  // Unmarked sections today
  const unmarkedSections = assignedSections.filter(
    (sec) =>
      !db.studentAttendance.some(
        (a) => a.date === today && a.classId === sec.classId && (!sec.section || a.section === sec.section)
      )
  );

  // Homework to check
  const myAssignments = (db.studentAssignments || []).filter((a) => a.teacherId === teacher.id);
  const hwToCheck = myAssignments.filter((a) =>
    Object.values(a.submissions).some((sub) => sub.status !== 'Graded')
  );
  const pendingSubmissionsCount = hwToCheck.reduce(
    (acc, a) => acc + Object.values(a.submissions).filter((sub) => sub.status !== 'Graded').length,
    0
  );

  // Pending tasks count
  const pendingPtm = (db.studentMeetings || []).filter(
    (m) => m.teacherId === teacher.id && m.status === 'Pending'
  ).length;
  const pendingLeaves = db.leaveRequests.filter(
    (l) => l.requesterType === 'Teacher' && l.requesterId === teacher.id && l.status === 'Pending'
  ).length;
  const pendingTasksCount = unmarkedSections.length + pendingSubmissionsCount + pendingPtm;

  // Leave balance
  const casualPolicy = db.leavePolicies.find((p) => p.type === 'Casual')?.daysPerYear ?? 10;
  const sickPolicy = db.leavePolicies.find((p) => p.type === 'Sick')?.daysPerYear ?? 8;
  const annualPolicy = db.leavePolicies.find((p) => p.type === 'Annual')?.daysPerYear ?? 14;
  const usedLeaveDays = db.leaveRequests
    .filter((l) => l.requesterType === 'Teacher' && l.requesterId === teacher.id && l.status === 'Approved')
    .reduce((acc, l) => acc + l.days, 0);
  const totalLeavePolicy = casualPolicy + sickPolicy + annualPolicy;
  const remainingLeave = Math.max(0, totalLeavePolicy - usedLeaveDays);

  // Student alerts: attendance < 75% OR repeated absence OR failing marks (<40%)
  const studentAlerts = myStudents
    .map((stu) => {
      const stuAtt = db.studentAttendance.filter((a) => a.studentId === stu.id);
      const stuPresent = stuAtt.filter((a) => a.status === 'Present' || a.status === 'Late').length;
      const pct = stuAtt.length >= 3 ? Math.round((stuPresent / stuAtt.length) * 100) : null;
      const absences = stuAtt.filter((a) => a.status === 'Absent').length;
      const failingMarks = db.examMarks.filter(
        (m) => m.studentId === stu.id && m.totalMarks > 0 && (m.obtainedMarks / m.totalMarks) * 100 < 40
      );
      const clsName = db.classes.find((c) => c.id === stu.classId)?.name || stu.classId;
      if (pct !== null && pct < 75) {
        return {
          id: `alert-att-${stu.id}`,
          student: stu,
          classLabel: `${clsName} - ${stu.section}`,
          reason: `Low attendance: ${pct}% (${absences} absences)`,
          tone: 'danger' as const,
          action: 'attendance' as const,
        };
      }
      if (absences >= 3) {
        return {
          id: `alert-rep-${stu.id}`,
          student: stu,
          classLabel: `${clsName} - ${stu.section}`,
          reason: `Repeated absences (${absences} days recorded)`,
          tone: 'warning' as const,
          action: 'attendance' as const,
        };
      }
      if (failingMarks.length > 0) {
        return {
          id: `alert-mark-${stu.id}`,
          student: stu,
          classLabel: `${clsName} - ${stu.section}`,
          reason: `Needs support in ${failingMarks[0].subject} (${failingMarks[0].obtainedMarks}/${failingMarks[0].totalMarks})`,
          tone: 'warning' as const,
          action: 'marks' as const,
        };
      }
      return null;
    })
    .filter((x): x is NonNullable<typeof x> => Boolean(x))
    .slice(0, 6);

  // Latest Admin notices for Teachers / All
  const latestNotices = db.notices
    .filter((n) => n.audience === 'All' || n.audience === 'Teachers')
    .slice(0, 4);

  // Upcoming live/online classes
  const upcomingOnline = db.onlineClasses.filter(
    (oc) => oc.teacherId === teacher.id && oc.status !== 'Ended'
  );

  // SVG Ring (ONLY allowed graphic across the entire portal!)
  const ringSize = 52;
  const stroke = 5;
  const radius = (ringSize - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const ringOffset = circumference - (Math.min(100, Math.max(0, todayAttPct)) / 100) * circumference;

  const classLabelOf = (classId: string, section: string) => {
    const cls = db.classes.find((c) => c.id === classId);
    return `${cls?.name || classId} - ${section}`;
  };

  return (
    <div className="space-y-5">
      {/* Welcome Banner */}
      <div
        className="spotlight-card rounded-2xl border p-5 sm:p-6 text-white shadow-sm"
        style={{
          background: 'linear-gradient(135deg, #4A55B5 0%, #3B469B 56%, #242E73 100%)',
          borderColor: 'rgba(255,255,255,0.18)',
        }}
      >
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <div className="relative shrink-0">
              <PersonAvatar name={teacher.fullName} photoUrl={teacher.photoUrl} size="lg" />
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                title="Upload profile photo"
                className="absolute -bottom-1 -right-1 w-7 h-7 rounded-full bg-white text-[#4A55B5] shadow border border-[#E3E8EE] flex items-center justify-center hover:bg-[#EEF0FB] transition-colors cursor-pointer"
              >
                <Camera className="w-3.5 h-3.5" />
              </button>
              <input
                ref={fileRef}
                type="file"
                accept="image/png,image/jpeg"
                onChange={handlePhotoUpload}
                className="hidden"
              />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-medium text-[#C7CCF0] uppercase tracking-[0.08em]">
                {isUrdu ? 'السلام علیکم' : 'Assalam o Alaikum'}
              </p>
              <h2 className="text-xl sm:text-2xl font-bold tracking-[-0.01em] truncate mt-0.5 text-white">
                {teacher.fullName}
              </h2>
              <p className="text-xs sm:text-sm text-white/85 mt-1 truncate">
                Teacher &middot; {mySubjects.join(', ') || teacher.subjectSpecialty}
                {homeroomSection ? ` · Class Teacher of ${homeroomSection.label}` : ''}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('attendance')}
              className="px-4 py-2 rounded-full bg-white text-[#4A55B5] text-xs font-semibold hover:bg-[#EEF0FB] transition-colors inline-flex items-center gap-1.5 cursor-pointer shadow-sm"
            >
              <CheckSquare className="w-3.5 h-3.5" />
              <span>{isUrdu ? 'حاضری لگائیں' : 'Mark Attendance'}</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('timetable')}
              className="px-4 py-2 rounded-full bg-white/15 border border-white/30 text-white text-xs font-semibold hover:bg-white/25 transition-colors inline-flex items-center gap-1.5 cursor-pointer"
            >
              <CalendarClock className="w-3.5 h-3.5" />
              <span>{isUrdu ? 'آج کا ٹائم ٹیبل' : "Today's Timetable"}</span>
            </button>
          </div>
        </div>
      </div>

      {/* 4 Soft KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div
          className="spotlight-card rounded-[14px] border border-[#C7CCF0] p-5 flex flex-col justify-between min-h-[122px] shadow-xs"
          style={{ background: 'linear-gradient(135deg, #E0E7FF 0%, #EEF0FB 100%)' }}
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-xs font-semibold text-[#3B469B] uppercase tracking-wider">
                {isUrdu ? 'آج کی کلاسیں' : "Today's Classes"}
              </p>
              <p className="text-3xl font-bold text-[#1B2140] tabular-nums mt-1.5">
                {todaySlots.length}
              </p>
            </div>
            <div className="w-9 h-9 rounded-xl bg-white border border-[#C7CCF0] flex items-center justify-center shrink-0">
              <CalendarClock className="w-4 h-4 text-[#4A55B5]" />
            </div>
          </div>
          <p className="text-xs text-[#4B5875] mt-2">
            {todayDay} &middot; {assignedSections.length} assigned sections
          </p>
        </div>

        {/* Today's Attendance with SINGLE small percentage ring */}
        <div
          className="spotlight-card rounded-[14px] border border-[#B8E3DD] p-5 flex flex-col justify-between min-h-[122px] shadow-xs"
          style={{ background: 'linear-gradient(135deg, #D9F2EC 0%, #EFFAF7 100%)' }}
        >
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-[#0A7B66] uppercase tracking-wider">
                {isUrdu ? 'آج کی حاضری' : "Today's Attendance"}
              </p>
              <div className="flex items-baseline gap-2 mt-1.5">
                <span className="text-3xl font-bold text-[#1B2140] tabular-nums">
                  {todayAttRecords.length > 0 ? `${todayAttPct}%` : '—'}
                </span>
                <DeltaBadge value={attDelta} />
              </div>
            </div>
            <svg width={ringSize} height={ringSize} className="shrink-0 -rotate-90" aria-hidden="true">
              <circle
                cx={ringSize / 2}
                cy={ringSize / 2}
                r={radius}
                fill="none"
                stroke="#FFFFFF"
                strokeWidth={stroke}
              />
              <circle
                cx={ringSize / 2}
                cy={ringSize / 2}
                r={radius}
                fill="none"
                stroke="#2E9E6B"
                strokeWidth={stroke}
                strokeDasharray={circumference}
                strokeDashoffset={ringOffset}
                strokeLinecap="round"
              />
            </svg>
          </div>
          <p className="text-xs text-[#4B5875] mt-2 tabular-nums">
            {todayAttRecords.length > 0
              ? `${markedPresentToday}/${todayAttRecords.length} marked present`
              : `0/${totalOwnStudents} students marked today`}
          </p>
        </div>

        <div
          className="spotlight-card rounded-[14px] border border-[#F0D3A1] p-5 flex flex-col justify-between min-h-[122px] shadow-xs"
          style={{ background: 'linear-gradient(135deg, #FDE8C8 0%, #FEF6E8 100%)' }}
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-xs font-semibold text-[#9A6216] uppercase tracking-wider">
                {isUrdu ? 'زیر التواء کام' : 'Pending Tasks'}
              </p>
              <p className="text-3xl font-bold text-[#1B2140] tabular-nums mt-1.5">
                {pendingTasksCount}
              </p>
            </div>
            <div className="w-9 h-9 rounded-xl bg-white border border-[#F0D3A1] flex items-center justify-center shrink-0">
              <ClipboardList className="w-4 h-4 text-[#D9902F]" />
            </div>
          </div>
          <p className="text-xs text-[#4B5875] mt-2 tabular-nums">
            {unmarkedSections.length} attendance &middot; {pendingSubmissionsCount} checks &middot; {pendingPtm} PTM
          </p>
        </div>

        <div
          className="spotlight-card rounded-[14px] border border-[#BFDBFE] p-5 flex flex-col justify-between min-h-[122px] shadow-xs"
          style={{ background: 'linear-gradient(135deg, #DCEBFD 0%, #EFF6FF 100%)' }}
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-xs font-semibold text-[#2E5FA8] uppercase tracking-wider">
                {isUrdu ? 'چھٹی کا بیلنس' : 'Leave Balance'}
              </p>
              <p className="text-3xl font-bold text-[#1B2140] tabular-nums mt-1.5">
                {remainingLeave} <span className="text-base font-semibold">days</span>
              </p>
            </div>
            <div className="w-9 h-9 rounded-xl bg-white border border-[#BFDBFE] flex items-center justify-center shrink-0">
              <Clock className="w-4 h-4 text-[#4F7FD1]" />
            </div>
          </div>
          <p className="text-xs text-[#4B5875] mt-2 tabular-nums">
            {usedLeaveDays} used of {totalLeavePolicy} &middot; {pendingLeaves} pending
          </p>
        </div>
      </div>

      {/* Quick Links Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { label: isUrdu ? 'حاضری لگائیں' : 'Mark Attendance', sub: 'Daily class roll call', icon: CheckSquare, tab: 'attendance' as const },
          { label: isUrdu ? 'ہوم ورک شامل کریں' : 'Add Homework', sub: 'Post assignment task', icon: ClipboardList, tab: 'homework' as const },
          { label: isUrdu ? 'نمبر درج کریں' : 'Enter Marks', sub: 'Exam marks spreadsheet', icon: FileSpreadsheet, tab: 'marks' as const },
          { label: isUrdu ? 'آن لائن کلاس شروع کریں' : 'Start Online Class', sub: 'Pre-join & live room', icon: Video, tab: 'online' as const },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.tab}
              type="button"
              onClick={() => onNavigate(item.tab)}
              className={`${card} p-3.5 text-left flex items-center gap-3 hover:border-[#4A55B5] transition-colors cursor-pointer`}
            >
              <div className="w-9 h-9 rounded-xl bg-[#EEF0FB] text-[#4A55B5] flex items-center justify-center shrink-0">
                <Icon className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold truncate">{item.label}</p>
                <p className={`text-[11px] truncate ${muted}`}>{item.sub}</p>
              </div>
            </button>
          );
        })}
      </div>

      {/* Main Two-Column Panels */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Today's Schedule */}
        <div className={`${card} p-5 lg:col-span-2`}>
          <div className="flex items-center justify-between gap-2 mb-4">
            <div>
              <h3 className="text-sm font-bold">{isUrdu ? 'آج کا شیڈول' : "Today's Schedule"}</h3>
              <p className={`text-xs ${muted}`}>{todayDay} &middot; Live periods and rooms</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('timetable')}
              className="text-xs font-semibold text-[#4A55B5] hover:text-[#3B469B] hover:underline inline-flex items-center gap-1 cursor-pointer"
            >
              <span>Full timetable</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {todaySlots.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#CBD5E1] p-8 text-center">
              <p className={`text-sm font-medium ${muted}`}>No classes scheduled for {todayDay}.</p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {todaySlots.map((slot, idx) => {
                const liveNow = idx === 1;
                return (
                  <div
                    key={slot.id}
                    className={`rounded-xl border p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                      liveNow
                        ? 'border-[#4A55B5] bg-[#EEF0FB]'
                        : darkMode
                        ? 'border-[#243B5E] bg-[#0F203B]'
                        : 'border-[#E3E8EE] bg-white'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="px-2.5 py-1.5 rounded-lg bg-[#4A55B5] text-white text-center shrink-0 min-w-[54px]">
                        <p className="text-[10px] uppercase leading-none opacity-90">P{slot.periodNumber}</p>
                        <p className="text-xs font-bold tabular-nums mt-0.5">{slot.startTime}</p>
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-sm font-semibold truncate">
                            {slot.subject} &middot; {classLabelOf(slot.classId, slot.section)}
                          </p>
                          {liveNow && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#EEF0FB] text-[#4A55B5] border border-[#C7CCF0]">
                              <Radio className="w-3 h-3" />
                              Live now
                            </span>
                          )}
                        </div>
                        <p className={`text-xs ${muted} tabular-nums`}>
                          {slot.startTime} – {slot.endTime} &middot; {slot.room}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onNavigate('online')}
                      className="px-3.5 py-1.5 rounded-full bg-[#4A55B5] hover:bg-[#3B469B] text-white text-xs font-semibold shrink-0 cursor-pointer"
                    >
                      Start class
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Right Column: Action Checklist (Unmarked Attendance + Upcoming) */}
        <div className="space-y-5">
          <div className={`${card} p-5`}>
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-bold">Attendance Pending</h3>
              <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${getStatusBadgeStyle(unmarkedSections.length > 0 ? 'warning' : 'success', darkMode)}`}>
                {unmarkedSections.length} left
              </span>
            </div>
            {unmarkedSections.length === 0 ? (
              <p className="text-xs text-[#1E754E] font-medium">All assigned classes are marked for today.</p>
            ) : (
              <div className="space-y-2">
                {unmarkedSections.map((sec) => (
                  <button
                    key={sec.key}
                    type="button"
                    onClick={() => onNavigate('attendance', { classKey: sec.key })}
                    className={`w-full rounded-xl border p-3 text-left flex items-center justify-between gap-2 hover:border-[#4A55B5] transition-colors cursor-pointer ${
                      darkMode ? 'border-[#243B5E] bg-[#0F203B]' : 'border-[#E3E8EE] bg-white'
                    }`}
                  >
                    <div>
                      <p className="text-xs font-semibold">{sec.label}</p>
                      <p className={`text-[11px] ${muted} tabular-nums`}>{sec.students.length} students</p>
                    </div>
                    <span className="text-xs font-semibold text-[#4A55B5]">Mark &rarr;</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className={`${card} p-5`}>
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-bold">Homework Due for Checking</h3>
              <button
                type="button"
                onClick={() => onNavigate('homework')}
                className="text-xs font-semibold text-[#4A55B5] hover:text-[#3B469B] hover:underline cursor-pointer"
              >
                Open
              </button>
            </div>
            {hwToCheck.length === 0 ? (
              <p className={`text-xs ${muted}`}>All submitted homework has been checked.</p>
            ) : (
              <div className="space-y-2">
                {hwToCheck.slice(0, 4).map((a) => {
                  const waiting = Object.values(a.submissions).filter((s) => s.status !== 'Graded').length;
                  return (
                    <div
                      key={a.id}
                      className={`rounded-xl border p-3 flex items-start justify-between gap-2 ${
                        darkMode ? 'border-[#243B5E] bg-[#0F203B]' : 'border-[#E3E8EE] bg-white'
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-semibold truncate">{a.title}</p>
                        <p className={`text-[11px] ${muted}`}>
                          {a.subject} &middot; Due {formatShortDate(a.dueDate)}
                        </p>
                      </div>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${getStatusBadgeStyle('warning', darkMode)}`}>
                        {waiting} new
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Bottom Row: Student Alerts, Upcoming Online, Latest Admin Notices */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Student Alerts */}
        <div className={`${card} p-5`}>
          <div className="flex items-center gap-2 mb-3">
            <AlertTriangle className="w-4 h-4 text-[#D9902F]" />
            <h3 className="text-sm font-bold">Student Alerts</h3>
          </div>
          {studentAlerts.length === 0 ? (
            <p className={`text-xs ${muted}`}>No attendance or grade alerts among your students right now.</p>
          ) : (
            <div className="space-y-2">
              {studentAlerts.map((al) => (
                <button
                  key={al.id}
                  type="button"
                  onClick={() => onNavigate(al.action)}
                  className={`w-full rounded-xl border p-3 text-left flex items-center justify-between gap-2 cursor-pointer ${
                    darkMode ? 'border-[#243B5E] bg-[#0F203B]' : 'border-[#E3E8EE] bg-white'
                  }`}
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold truncate">
                      {al.student.fullName} <span className={`font-normal ${muted}`}>({al.classLabel})</span>
                    </p>
                    <p className="text-[11px] text-[#A8382E] font-medium truncate">{al.reason}</p>
                  </div>
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${getStatusBadgeStyle(al.tone, darkMode)}`}>
                    View
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Upcoming Online & Exams */}
        <div className={`${card} p-5`}>
          <div className="flex items-center gap-2 mb-3">
            <BookOpen className="w-4 h-4 text-[#4A55B5]" />
            <h3 className="text-sm font-bold">Upcoming</h3>
          </div>
          <div className="space-y-2">
            {upcomingOnline.slice(0, 2).map((oc) => (
              <button
                key={oc.id}
                type="button"
                onClick={() => onNavigate('online', { onlineId: oc.id })}
                className={`w-full rounded-xl border p-3 text-left flex items-center justify-between gap-2 cursor-pointer ${
                  darkMode ? 'border-[#243B5E] bg-[#0F203B]' : 'border-[#E3E8EE] bg-white'
                }`}
              >
                <div className="min-w-0">
                  <p className="text-xs font-semibold truncate">{oc.title}</p>
                  <p className={`text-[11px] ${muted} tabular-nums`}>
                    {formatShortDate(oc.scheduledDate)} &middot; {oc.scheduledTime}
                  </p>
                </div>
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${getStatusBadgeStyle(oc.status === 'Live' ? 'success' : 'indigo', darkMode)}`}>
                  {oc.status}
                </span>
              </button>
            ))}
            {db.exams
              .filter((e) => e.status === 'Scheduled')
              .slice(0, 2)
              .map((ex) => (
                <button
                  key={ex.id}
                  type="button"
                  onClick={() => onNavigate('exam-schedule')}
                  className={`w-full rounded-xl border p-3 text-left flex items-center justify-between gap-2 cursor-pointer ${
                    darkMode ? 'border-[#243B5E] bg-[#0F203B]' : 'border-[#E3E8EE] bg-white'
                  }`}
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold truncate">{ex.title}</p>
                    <p className={`text-[11px] ${muted} tabular-nums`}>{formatShortDate(ex.date)}</p>
                  </div>
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${getStatusBadgeStyle('info', darkMode)}`}>
                    Exam
                  </span>
                </button>
              ))}
          </div>
        </div>

        {/* Latest Admin Notices */}
        <div className={`${card} p-5`}>
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <Bell className="w-4 h-4 text-[#4A55B5]" />
              <h3 className="text-sm font-bold">Latest Admin Notices</h3>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('notices')}
              className="text-xs font-semibold text-[#4A55B5] hover:text-[#3B469B] hover:underline cursor-pointer"
            >
              All
            </button>
          </div>
          {latestNotices.length === 0 ? (
            <p className={`text-xs ${muted}`}>No notices posted yet.</p>
          ) : (
            <div className="space-y-2">
              {latestNotices.map((n) => (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => onNavigate('notices')}
                  className={`w-full rounded-xl border p-3 text-left cursor-pointer ${
                    darkMode ? 'border-[#243B5E] bg-[#0F203B]' : 'border-[#E3E8EE] bg-white'
                  }`}
                >
                  <p className="text-xs font-semibold truncate">{n.title}</p>
                  <p className={`text-[11px] ${muted} line-clamp-1 mt-0.5`}>{n.body}</p>
                  <p className={`text-[10px] ${muted} mt-1 tabular-nums`}>{formatShortDate(n.scheduledFor)}</p>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

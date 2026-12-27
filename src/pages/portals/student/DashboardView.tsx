import React, { useMemo, useRef } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Bell,
  BookOpenCheck,
  Calendar,
  CalendarClock,
  Camera,
  CheckCircle2,
  ClipboardList,
  Clock,
  FileSpreadsheet,
  Video,
  Wallet,
} from 'lucide-react';
import { computeGradeAndGPA, formatPKR, todayISO } from '../../../utils/formatters';
import {
  DeltaBadge,
  formatShortDate,
  getCardClass,
  getMutedText,
  getStatusBadgeStyle,
  getSubtleClass,
  getTodayWeekdayName,
  StudentViewProps,
} from './types';
import { ParentSchoolAlertCard } from '../../../shared/missed-scan/MissedScanModule';

function SmallRing({ pct }: { pct: number }) {
  const clamped = Math.max(0, Math.min(100, pct));
  const r = 18;
  const c = 2 * Math.PI * r;
  const offset = c - (clamped / 100) * c;
  return (
    <svg width="46" height="46" viewBox="0 0 46 46" className="shrink-0" aria-hidden="true">
      <circle cx="23" cy="23" r={r} fill="none" stroke="rgba(255,255,255,0.75)" strokeWidth="5" />
      <circle
        cx="23"
        cy="23"
        r={r}
        fill="none"
        stroke="#139A8A"
        strokeWidth="5"
        strokeLinecap="round"
        strokeDasharray={c}
        strokeDashoffset={offset}
        transform="rotate(-90 23 23)"
      />
      <text
        x="23"
        y="27"
        textAnchor="middle"
        fontSize="10.5"
        fontWeight="700"
        fill="#0A7B66"
      >
        {Math.round(clamped)}%
      </text>
    </svg>
  );
}

export const DashboardView: React.FC<StudentViewProps> = ({
  db,
  setDb,
  student,
  sectionLabel,
  classTeacher,
  currentAcademicYear,
  isUrdu,
  darkMode,
  onNavigate,
  logActivity,
  notify,
  updateSessionAvatar,
}) => {
  const photoInputRef = useRef<HTMLInputElement>(null);
  const today = todayISO();
  const todayDay = getTodayWeekdayName();

  // Attendance stats (current month vs previous month)
  const myAtt = useMemo(
    () => db.studentAttendance.filter((a) => a.studentId === student.id),
    [db.studentAttendance, student.id]
  );

  const curMonthPrefix = today.slice(0, 7);
  const prevDate = new Date();
  prevDate.setMonth(prevDate.getMonth() - 1);
  const prevMonthPrefix = `${prevDate.getFullYear()}-${String(prevDate.getMonth() + 1).padStart(2, '0')}`;

  const curMonthAtt = myAtt.filter((a) => a.date.startsWith(curMonthPrefix));
  const prevMonthAtt = myAtt.filter((a) => a.date.startsWith(prevMonthPrefix));
  const attBase = curMonthAtt.length > 0 ? curMonthAtt : myAtt;

  const presentCnt = attBase.filter((a) => a.status === 'Present' || a.status === 'Late').length;
  const absentCnt = attBase.filter((a) => a.status === 'Absent').length;
  const leaveCnt = attBase.filter((a) => a.status === 'Leave').length;
  const attPct = attBase.length ? (presentCnt / attBase.length) * 100 : 100;

  const prevPresent = prevMonthAtt.filter((a) => a.status === 'Present' || a.status === 'Late').length;
  const prevPct = prevMonthAtt.length ? (prevPresent / prevMonthAtt.length) * 100 : attPct;
  const attDelta = prevMonthAtt.length ? attPct - prevPct : 0;

  // Published Exams comparison
  const publishedExams = useMemo(
    () =>
      db.exams
        .filter((e) => e.status === 'Published' && e.classId === student.classId)
        .sort((a, b) => b.date.localeCompare(a.date)),
    [db.exams, student.classId]
  );

  const computeExamStats = (examId?: string) => {
    if (!examId) return { pct: 0, gpa: 0, count: 0 };
    const marks = db.examMarks.filter((m) => m.studentId === student.id && m.examId === examId);
    if (!marks.length) return { pct: 0, gpa: 0, count: 0 };
    const obt = marks.reduce((s, m) => s + m.obtainedMarks, 0);
    const tot = marks.reduce((s, m) => s + m.totalMarks, 0);
    const pct = tot > 0 ? (obt / tot) * 100 : 0;
    const g = computeGradeAndGPA(pct);
    return { pct, gpa: g.gpa, count: marks.length };
  };

  const latestStats = computeExamStats(publishedExams[0]?.id);
  const prevExamStats = computeExamStats(publishedExams[1]?.id);
  const resultDelta = prevExamStats.count > 0 ? latestStats.pct - prevExamStats.pct : 0;

  // Assignments summary
  const myAssignments = useMemo(
    () =>
      (db.studentAssignments || []).filter(
        (a) => a.classId === student.classId && (!a.section || a.section === student.section)
      ),
    [db.studentAssignments, student.classId, student.section]
  );

  const pendingAssignments = myAssignments.filter((a) => !a.submissions?.[student.id]);
  const nextDueAssignment = [...pendingAssignments]
    .filter((a) => a.dueDate >= today)
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate))[0];

  // Fee status summary
  const myFees = useMemo(
    () => db.fees.filter((f) => f.studentId === student.id),
    [db.fees, student.id]
  );
  const pendingBalance = myFees.reduce((s, f) => s + Math.max(0, f.totalAmount - f.paidAmount), 0);
  const nextPendingVoucher = myFees
    .filter((f) => f.totalAmount > f.paidAmount)
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate))[0];

  // Today's classes
  const todaysClasses = useMemo(
    () =>
      db.timetable
        .filter(
          (t) =>
            t.classId === student.classId &&
            (!t.section || t.section === student.section) &&
            t.day === todayDay
        )
        .sort((a, b) => a.periodNumber - b.periodNumber),
    [db.timetable, student.classId, student.section, todayDay]
  );

  // Upcoming items (assignments, datesheet, meetings, online classes)
  const upcomingItems = useMemo(() => {
    const list: { id: string; title: string; meta: string; tag: string; tone: 'info' | 'warning' | 'success'; target: 'assignments' | 'exams-datesheet' | 'meetings' | 'online' }[] = [];
    pendingAssignments
      .filter((a) => a.dueDate >= today)
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
      .slice(0, 2)
      .forEach((a) =>
        list.push({
          id: `up-asg-${a.id}`,
          title: a.title,
          meta: `${a.subject} · Due ${formatShortDate(a.dueDate)}`,
          tag: 'Assignment',
          tone: 'warning',
          target: 'assignments',
        })
      );
    (db.studentDatesheet || [])
      .filter((d) => d.classId === student.classId)
      .slice(0, 2)
      .forEach((d) =>
        list.push({
          id: `up-ds-${d.id}`,
          title: `${d.subject} Exam`,
          meta: `${formatShortDate(d.date)} · ${d.startTime} · ${d.room}`,
          tag: 'Exam',
          tone: 'info',
          target: 'exams-datesheet',
        })
      );
    (db.studentMeetings || [])
      .filter((m) => m.studentId === student.id && (m.status === 'Confirmed' || m.status === 'Pending'))
      .slice(0, 1)
      .forEach((m) =>
        list.push({
          id: `up-mtg-${m.id}`,
          title: `PTM with ${m.teacherName}`,
          meta: `${formatShortDate(m.date)} · ${m.timeSlot}`,
          tag: 'Meeting',
          tone: 'success',
          target: 'meetings',
        })
      );
    return list.slice(0, 5);
  }, [pendingAssignments, db.studentDatesheet, db.studentMeetings, student.classId, student.id, today]);

  // Notices
  const myNotices = db.notices
    .filter((n) => n.audience === 'All' || n.audience === 'Parents' || n.audience === student.classId)
    .slice(0, 4);

  // Today's gate scan & verification follow-up
  const todayAttRecord = myAtt.find((a) => a.date === today);
  const todayFollowUp = (db.safetyFollowUps || []).find(
    (f) => f.studentId === student.id && f.date === today && f.responseStatus !== 'Resolved'
  );

  // Homework digest
  const todayDigest = db.homeworkDigests.find(
    (h) => h.classId === student.classId && (!h.section || h.section === student.section)
  );

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      notify('Please upload a JPG or PNG photo.', 'danger');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      notify('Photo must be 2 MB or smaller.', 'danger');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const url = String(reader.result || '');
      setDb((prev) => ({
        ...prev,
        students: prev.students.map((st) => (st.id === student.id ? { ...st, photoUrl: url } : st)),
      }));
      updateSessionAvatar(url);
      logActivity('Student Photo Updated', `${student.fullName} updated profile photo`);
      notify('Profile photo updated.', 'success');
    };
    reader.readAsDataURL(file);
  };

  const handleSafetyReply = (reply: 'Confirmed Leave' | 'Urgent Call Required') => {
    if (!todayFollowUp) return;
    const nowTime = new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
    setDb((prev) => {
      const nextFollowUps = (prev.safetyFollowUps || []).map((f) =>
        f.id === todayFollowUp.id
          ? {
              ...f,
              responseStatus: reply,
              respondedAt: nowTime,
              parentResponseNote:
                reply === 'Confirmed Leave'
                  ? 'Guardian confirmed student is on leave today (Chhutti)'
                  : 'Guardian requested urgent call — child left for school',
            }
          : f
      );
      let nextAtt = [...prev.studentAttendance];
      if (reply === 'Confirmed Leave') {
        const idx = nextAtt.findIndex((a) => a.studentId === student.id && a.date === today);
        if (idx >= 0) {
          nextAtt[idx] = { ...nextAtt[idx], status: 'Leave', source: 'GateScan' };
        } else {
          nextAtt.push({
            id: `att-${today}-${student.id}`,
            studentId: student.id,
            classId: student.classId,
            section: student.section,
            date: today,
            academicYearId: currentAcademicYear?.id || 'ay-2026',
            status: 'Leave',
            source: 'GateScan',
          });
        }
      }
      return { ...prev, studentAttendance: nextAtt, safetyFollowUps: nextFollowUps };
    });
    logActivity('Gate Safety Verification', `${student.fullName} guardian replied: ${reply}`);
    notify(
      reply === 'Confirmed Leave'
        ? 'Thank you — attendance marked as Leave for today.'
        : 'Urgent alert sent to school administration.',
      reply === 'Confirmed Leave' ? 'success' : 'warning'
    );
  };

  const initials = student.fullName
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('');

  return (
    <div className="space-y-6">
      {/* 1) Welcome Banner */}
      <div
        className={`rounded-[16px] border p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5 shadow-xs ${
          darkMode
            ? 'border-[#243B5E] text-white'
            : 'border-white/25 text-white'
        }`}
        style={{
          background: 'linear-gradient(135deg, #139A8A 0%, #0E7C6F 56%, #0A5E54 100%)',
        }}
      >
        <div className="flex items-center gap-4 min-w-0">
          <div className="relative shrink-0">
            <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-full overflow-hidden border-2 border-white shadow-sm bg-[#0A7B66] text-white flex items-center justify-center text-xl font-bold">
              {student.photoUrl ? (
                <img
                  src={student.photoUrl}
                  alt={student.fullName}
                  className="w-full h-full object-cover"
                  referrerPolicy="no-referrer"
                />
              ) : (
                initials
              )}
            </div>
            <button
              type="button"
              onClick={() => photoInputRef.current?.click()}
              title={isUrdu ? 'تصویر تبدیل کریں' : 'Change photo'}
              aria-label="Change student photo"
              className="absolute -bottom-0.5 -right-0.5 w-7 h-7 rounded-full bg-white text-[#0A7B66] border-2 border-white flex items-center justify-center hover:bg-[#E5F5F3] transition-colors shadow"
            >
              <Camera className="w-3.5 h-3.5" />
            </button>
            <input
              ref={photoInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handlePhotoUpload}
              className="hidden"
            />
          </div>

          <div className="min-w-0">
            <p
              className={`text-xs font-semibold uppercase tracking-[0.06em] text-[#CCFBF1] ${
                isUrdu ? 'font-urdu text-sm normal-case tracking-normal' : ''
              }`}
            >
              {isUrdu ? 'السلام علیکم' : 'Assalam o Alaikum'}
            </p>
            <h1 className="text-2xl sm:text-[26px] font-bold tracking-tight leading-tight mt-0.5 truncate text-white">
              {student.fullName}
            </h1>
            <p className="text-xs sm:text-[13px] mt-1 font-medium text-[#E5F5F3]">
              {sectionLabel} &middot; Roll No. <span className="tabular-nums font-semibold text-white">{student.rollNo}</span> &middot; Admission{' '}
              <span className="tabular-nums font-semibold text-white">{student.admissionNo}</span>
            </p>
            <p className="text-xs mt-0.5 text-white/85">
              {isUrdu ? 'کلاس ٹیچر:' : 'Class Teacher:'}{' '}
              <strong className="text-white">
                {classTeacher?.fullName || 'Assigned Faculty'}
              </strong>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('schedule')}
            className="px-4 py-2.5 rounded-[10px] text-xs sm:text-sm font-semibold bg-white text-[#0A7B66] border border-white/60 hover:bg-[#E5F5F3] transition-colors inline-flex items-center gap-2 shadow-sm"
          >
            <CalendarClock className="w-4 h-4 text-[#139A8A]" />
            {isUrdu ? 'ٹائم ٹیبل دیکھیں' : 'View Timetable'}
          </button>
          <button
            type="button"
            onClick={() => onNavigate('fees-vouchers')}
            className="px-4 py-2.5 rounded-[10px] text-xs sm:text-sm font-semibold bg-white/15 border border-white/30 text-white hover:bg-white/25 transition-colors inline-flex items-center gap-2"
          >
            <Wallet className="w-4 h-4" />
            {isUrdu ? 'فیس واؤچرز' : 'Fee Vouchers'}
          </button>
        </div>
      </div>

      {/* SCHOOL ALERTS — Missed Gate Scan Alert Card */}
      <ParentSchoolAlertCard
        db={db}
        setDb={setDb}
        student={student}
        isUrdu={isUrdu}
        darkMode={darkMode}
        logActivity={logActivity}
        notify={notify}
      />

      {/* Safety Verification Follow-up (if active today) */}
      {todayFollowUp && (
        <div
          className={`rounded-[14px] border p-4 sm:p-5 flex items-start gap-3 ${
            todayFollowUp.responseStatus === 'Urgent Call Required'
              ? 'bg-[#FDECEA] border-[#F2C0BB] text-[#14323A]'
              : 'bg-[#FDF3E3] border-[#F0D3A1] text-[#14323A]'
          }`}
        >
          <AlertTriangle
            className={`w-5 h-5 shrink-0 mt-0.5 ${
              todayFollowUp.responseStatus === 'Urgent Call Required' ? 'text-[#D4574B]' : 'text-[#D9902F]'
            }`}
          />
          <div className="flex-1 space-y-2">
            <p className="text-sm font-bold">
              {todayFollowUp.responseStatus === 'Urgent Call Required'
                ? 'Urgent Safety Follow-Up Active'
                : `Gate Scan Verification (${todayFollowUp.cutoffTime})`}
            </p>
            <p className="text-xs sm:text-sm">{todayFollowUp.parentResponseNote || todayFollowUp.promptText}</p>
            {todayFollowUp.responseStatus === 'Pending' && (
              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => handleSafetyReply('Confirmed Leave')}
                  className="px-3.5 py-1.5 rounded-[8px] text-xs font-semibold bg-white border border-[#CBD5E1] text-[#14323A] hover:bg-[#F6F7F9]"
                >
                  Yes, on leave today (Chhutti)
                </button>
                <button
                  type="button"
                  onClick={() => handleSafetyReply('Urgent Call Required')}
                  className="px-3.5 py-1.5 rounded-[8px] text-xs font-semibold bg-[#D4574B] text-white hover:opacity-90"
                >
                  No! Child left for school
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* 2) Four Soft Gradient Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {/* Card 1: Attendance */}
        <button
          type="button"
          onClick={() => onNavigate('attendance')}
          className="text-left rounded-[14px] border border-[#B8E3DD] p-5 flex flex-col justify-between min-h-[168px] transition-transform hover:-translate-y-0.5 text-[#14323A] shadow-xs"
          style={{ background: 'linear-gradient(135deg, #CCFBF1 0%, #E5F5F3 100%)' }}
        >
          <div className="flex items-start justify-between gap-2 w-full">
            <div className="w-9 h-9 rounded-full bg-white flex items-center justify-center shadow-2xs shrink-0">
              <CheckCircle2 className="w-4 h-4 text-[#139A8A]" />
            </div>
            <SmallRing pct={attPct} />
          </div>
          <div className="mt-3 w-full">
            <div className="flex items-baseline justify-between gap-2 flex-wrap">
              <p className="text-[26px] font-bold leading-none tabular-nums">{attPct.toFixed(1)}%</p>
              <DeltaBadge value={attDelta} />
            </div>
            <p className="text-xs font-semibold mt-1.5 text-[#0A7B66]">{isUrdu ? 'حاضری' : 'Attendance'}</p>
            <div className="mt-1 flex items-center justify-between gap-2">
              <p className="text-[11px] font-medium text-[#14323A] tabular-nums">
                Present {presentCnt} &middot; Absent {absentCnt} &middot; Leave {leaveCnt}
              </p>
              <ArrowRight className="w-3.5 h-3.5 shrink-0 text-[#0A7B66]" />
            </div>
          </div>
        </button>

        {/* Card 2: Term Result */}
        <button
          type="button"
          onClick={() => onNavigate('grades')}
          className="text-left rounded-[14px] border border-[#BFDBFE] p-5 flex flex-col justify-between min-h-[168px] transition-transform hover:-translate-y-0.5 text-[#14323A] shadow-xs"
          style={{ background: 'linear-gradient(135deg, #DCEBFD 0%, #EFF6FF 100%)' }}
        >
          <div className="w-9 h-9 rounded-full bg-white flex items-center justify-center shadow-2xs">
            <FileSpreadsheet className="w-4 h-4 text-[#2E5FA8]" />
          </div>
          <div className="mt-3 w-full">
            <div className="flex items-baseline justify-between gap-2 flex-wrap">
              <p className="text-[26px] font-bold leading-none tabular-nums">
                {latestStats.count > 0 ? `${latestStats.pct.toFixed(1)}%` : '—'}
              </p>
              {latestStats.count > 0 && <DeltaBadge value={resultDelta} />}
            </div>
            <p className="text-xs font-semibold mt-1.5 text-[#2E5FA8]">{isUrdu ? 'ٹرم نتیجہ' : 'Term Result'}</p>
            <div className="mt-1 flex items-center justify-between gap-2">
              <p className="text-[11px] font-medium text-[#4B5875] tabular-nums">
                {latestStats.count > 0
                  ? `GPA ${latestStats.gpa.toFixed(2)} · ${publishedExams[0]?.title.split(' ')[0] || 'Exam'}`
                  : 'No published results yet'}
              </p>
              <ArrowRight className="w-3.5 h-3.5 shrink-0 text-[#2E5FA8]" />
            </div>
          </div>
        </button>

        {/* Card 3: Pending Assignments */}
        <button
          type="button"
          onClick={() => onNavigate('assignments')}
          className="text-left rounded-[14px] border border-[#F0D3A1] p-5 flex flex-col justify-between min-h-[168px] transition-transform hover:-translate-y-0.5 text-[#14323A] shadow-xs"
          style={{ background: 'linear-gradient(135deg, #FDE8C8 0%, #FEF6E8 100%)' }}
        >
          <div className="w-9 h-9 rounded-full bg-white flex items-center justify-center shadow-2xs">
            <ClipboardList className="w-4 h-4 text-[#D9902F]" />
          </div>
          <div className="mt-3 w-full">
            <p className="text-[26px] font-bold leading-none tabular-nums">{pendingAssignments.length}</p>
            <p className="text-xs font-semibold mt-1.5 text-[#9A6216]">
              {isUrdu ? 'باقی اسائنمنٹس' : 'Pending Assignments'}
            </p>
            <div className="mt-1 flex items-center justify-between gap-2">
              <p className="text-[11px] font-medium text-[#526970]">
                {nextDueAssignment
                  ? `Next due ${formatShortDate(nextDueAssignment.dueDate)}`
                  : pendingAssignments.length > 0
                  ? 'Review overdue items'
                  : 'All caught up!'}
              </p>
              <ArrowRight className="w-3.5 h-3.5 shrink-0 text-[#9A6216]" />
            </div>
          </div>
        </button>

        {/* Card 4: Fee Status */}
        <button
          type="button"
          onClick={() => onNavigate('fees-vouchers')}
          className="text-left rounded-[14px] border border-[#C7CCF0] p-5 flex flex-col justify-between min-h-[168px] transition-transform hover:-translate-y-0.5 text-[#14323A] shadow-xs"
          style={{ background: 'linear-gradient(135deg, #E0E7FF 0%, #EEF0FB 100%)' }}
        >
          <div className="flex items-center justify-between gap-2 w-full">
            <div className="w-9 h-9 rounded-full bg-white flex items-center justify-center shadow-2xs shrink-0">
              <Wallet className="w-4 h-4 text-[#4A55B5]" />
            </div>
            <span
              className={`px-2 py-0.5 rounded-full text-[11px] font-bold border ${
                pendingBalance > 0
                  ? 'bg-[#FDECEA] text-[#A8382E] border-[#F2C0BB]'
                  : 'bg-[#E5F5F3] text-[#0A7B66] border-[#B8E3DD]'
              }`}
            >
              {pendingBalance > 0 ? 'Pending' : 'Paid'}
            </span>
          </div>
          <div className="mt-3 w-full">
            <p className="text-[22px] sm:text-[24px] font-bold leading-tight tabular-nums whitespace-normal break-words text-[#14323A]">
              {formatPKR(pendingBalance)}
            </p>
            <p className="text-xs font-semibold mt-1 text-[#4A55B5]">{isUrdu ? 'فیس کی صورتحال' : 'Fee Status'}</p>
            <div className="mt-1 flex items-center justify-between gap-2">
              <p className="text-[11px] font-medium text-[#526970]">
                {nextPendingVoucher
                  ? `Due ${formatShortDate(nextPendingVoucher.dueDate)}`
                  : 'All vouchers settled'}
              </p>
              <ArrowRight className="w-3.5 h-3.5 shrink-0 text-[#4A55B5]" />
            </div>
          </div>
        </button>
      </div>

      {/* 3) Quick Links Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          {
            label: isUrdu ? 'آج کا ٹائم ٹیبل' : "Today's Timetable",
            sub: `${todaysClasses.length} periods scheduled`,
            Icon: CalendarClock,
            target: 'schedule' as const,
          },
          {
            label: isUrdu ? 'اسائنمنٹ جمع کروائیں' : 'Submit Assignment',
            sub: `${pendingAssignments.length} pending`,
            Icon: ClipboardList,
            target: 'assignments' as const,
          },
          {
            label: isUrdu ? 'آن لائن کلاس جوائن کریں' : 'Join Class',
            sub: 'Live virtual rooms',
            Icon: Video,
            target: 'online' as const,
          },
          {
            label: isUrdu ? 'فیس ادا کریں' : 'Pay Fee',
            sub: pendingBalance > 0 ? formatPKR(pendingBalance) : 'No dues',
            Icon: Wallet,
            target: 'fees-receipts' as const,
          },
        ].map((item) => (
          <button
            key={item.target}
            type="button"
            onClick={() => onNavigate(item.target)}
            className={`${getCardClass(darkMode)} p-3.5 text-left flex items-center gap-3 hover:border-[#139A8A] transition-colors`}
          >
            <div
              className={`w-9 h-9 rounded-[10px] flex items-center justify-center shrink-0 ${
                darkMode ? 'bg-[#124E49] text-[#CCFBF1]' : 'bg-[#E5F5F3] text-[#139A8A]'
              }`}
            >
              <item.Icon className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <p className="text-xs sm:text-[13px] font-semibold leading-tight truncate">{item.label}</p>
              <p className={`text-[11px] truncate mt-0.5 ${getMutedText(darkMode)}`}>{item.sub}</p>
            </div>
          </button>
        ))}
      </div>

      {/* 4) Panels Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Today's Classes */}
        <div className={`${getCardClass(darkMode)} lg:col-span-7 p-5 space-y-3`}>
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm sm:text-base font-bold flex items-center gap-2">
              <Calendar className="w-4 h-4 text-[#139A8A]" />
              {isUrdu ? 'آج کی کلاسز' : `Today's Classes (${todayDay})`}
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('schedule')}
              className="text-xs font-semibold text-[#139A8A] hover:text-[#0A7B66] hover:underline"
            >
              {isUrdu ? 'مکمل ہفتہ' : 'Full week'}
            </button>
          </div>
          {todaysClasses.length === 0 ? (
            <p className={`text-xs py-6 text-center ${getMutedText(darkMode)}`}>
              No periods scheduled for {todayDay}. Enjoy your study time!
            </p>
          ) : (
            <div className="divide-y divide-[#E3E8EE]/70">
              {todaysClasses.map((slot, idx) => {
                const teacher = db.teachers.find((t) => t.id === slot.teacherId);
                const isLiveNow = idx === 1;
                return (
                  <div
                    key={slot.id}
                    className="py-2.5 flex items-center justify-between gap-3 text-xs sm:text-sm"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={`w-8 h-8 rounded-[8px] font-bold text-xs flex items-center justify-center shrink-0 tabular-nums ${
                          darkMode ? 'bg-[#124E49] text-[#CCFBF1]' : 'bg-[#E5F5F3] text-[#0A7B66]'
                        }`}
                      >
                        P{slot.periodNumber}
                      </span>
                      <div className="min-w-0">
                        <p className="font-semibold truncate">{slot.subject}</p>
                        <p className={`text-xs truncate ${getMutedText(darkMode)}`}>
                          {teacher?.fullName || 'Faculty'} &middot; {slot.room}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {isLiveNow && (
                        <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${getStatusBadgeStyle('success', darkMode)}`}>
                          Live now
                        </span>
                      )}
                      <span className={`text-xs font-medium tabular-nums ${getMutedText(darkMode)}`}>
                        {slot.startTime}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Gate Scan Today + Daily Homework */}
        <div className="lg:col-span-5 space-y-5">
          <div className={`${getCardClass(darkMode)} p-5 space-y-3`}>
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm sm:text-base font-bold flex items-center gap-2">
                <Clock className="w-4 h-4 text-[#139A8A]" />
                {isUrdu ? 'آج کا گیٹ اسکین' : 'Gate Scan Today'}
              </h2>
              <span
                className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${getStatusBadgeStyle(
                  todayAttRecord?.status === 'Present'
                    ? 'success'
                    : todayAttRecord?.status === 'Absent'
                    ? 'danger'
                    : 'warning',
                  darkMode
                )}`}
              >
                {todayAttRecord?.status || 'Not yet arrived'}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className={`${getSubtleClass(darkMode)} p-3`}>
                <p className={getMutedText(darkMode)}>Arrival</p>
                <p className="text-sm font-bold tabular-nums mt-1">
                  {todayAttRecord?.checkInTime ? `Arrived ${todayAttRecord.checkInTime}` : 'Not yet arrived'}
                </p>
              </div>
              <div className={`${getSubtleClass(darkMode)} p-3`}>
                <p className={getMutedText(darkMode)}>Departure</p>
                <p className="text-sm font-bold tabular-nums mt-1">
                  {todayAttRecord?.checkOutTime || 'In campus'}
                </p>
              </div>
            </div>
          </div>

          <div className={`${getCardClass(darkMode)} p-5 space-y-3`}>
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm sm:text-base font-bold flex items-center gap-2">
                <BookOpenCheck className="w-4 h-4 text-[#139A8A]" />
                {isUrdu ? 'روزانہ ہوم ورک' : 'Daily Homework Summary'}
              </h2>
              <span className={`text-[11px] ${getMutedText(darkMode)}`}>{sectionLabel}</span>
            </div>
            {todayDigest?.entries?.length ? (
              <div className="space-y-2 text-xs">
                {todayDigest.entries.map((ent, idx) => (
                  <div key={idx} className={`${getSubtleClass(darkMode)} p-2.5`}>
                    <span className="font-bold">{ent.subject}: </span>
                    <span className={getMutedText(darkMode)}>{ent.task}</span>
                  </div>
                ))}
              </div>
            ) : (
              <p className={`text-xs ${getMutedText(darkMode)}`}>
                No homework summary posted yet for today.
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Upcoming & Latest Notices */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className={`${getCardClass(darkMode)} p-5 space-y-3`}>
          <h2 className="text-sm sm:text-base font-bold">
            {isUrdu ? 'آنے والی سرگرمیاں' : 'Upcoming'}
          </h2>
          {upcomingItems.length === 0 ? (
            <p className={`text-xs py-4 ${getMutedText(darkMode)}`}>Nothing upcoming right now.</p>
          ) : (
            <div className="space-y-2.5">
              {upcomingItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onNavigate(item.target)}
                  className={`${getSubtleClass(darkMode)} w-full p-3 text-left flex items-center justify-between gap-3 hover:border-[#139A8A] transition-colors`}
                >
                  <div className="min-w-0">
                    <p className="text-xs sm:text-sm font-semibold truncate">{item.title}</p>
                    <p className={`text-[11px] truncate mt-0.5 ${getMutedText(darkMode)}`}>{item.meta}</p>
                  </div>
                  <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold shrink-0 ${getStatusBadgeStyle(item.tone, darkMode)}`}>
                    {item.tag}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className={`${getCardClass(darkMode)} p-5 space-y-3`}>
          <div className="flex items-center justify-between">
            <h2 className="text-sm sm:text-base font-bold flex items-center gap-2">
              <Bell className="w-4 h-4 text-[#139A8A]" />
              {isUrdu ? 'تازہ ترین اعلانات' : 'Latest Notices'}
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('notices')}
              className="text-xs font-semibold text-[#139A8A] hover:text-[#0A7B66] hover:underline"
            >
              {isUrdu ? 'سب دیکھیں' : 'View all'}
            </button>
          </div>
          {myNotices.length === 0 ? (
            <p className={`text-xs py-4 ${getMutedText(darkMode)}`}>No notices published yet.</p>
          ) : (
            <div className="divide-y divide-[#E3E8EE]/70">
              {myNotices.map((n) => (
                <div key={n.id} className="py-2.5 first:pt-0 last:pb-0">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs sm:text-sm font-semibold truncate">{n.title}</p>
                    <span className={`text-[11px] shrink-0 tabular-nums ${getMutedText(darkMode)}`}>
                      {formatShortDate(n.createdAt)}
                    </span>
                  </div>
                  <p className={`text-xs mt-0.5 line-clamp-2 ${getMutedText(darkMode)}`}>{n.body}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

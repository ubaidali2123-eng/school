import {
  ExamAssessment,
  LeaveRequest,
  PayrollRunRow,
  SchoolDatabase,
  StudentAssignment,
  StudentCertificateRequest,
  StudentMeetingRequest,
  StudentResourceItem,
  Teacher,
  TeacherAttendanceRecord,
  TeacherLessonPlan,
  TeacherMessageItem,
  TeacherStudentRemark,
  TimetableSlot,
} from '../types/school';
import { todayISO } from '../utils/formatters';

function shiftDays(iso: string, delta: number): string {
  const d = new Date(`${iso}T00:00:00`);
  d.setDate(d.getDate() + delta);
  return d.toISOString().slice(0, 10);
}

function monthKeyOffset(offsetMonths: number): string {
  const now = new Date();
  const d = new Date(now.getFullYear(), now.getMonth() + offsetMonths, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export function ensureTeacherPortalSeed(prev: SchoolDatabase, teacher: Teacher): SchoolDatabase {
  const today = todayISO();
  const yearId = prev.academicYears.find((y) => y.isCurrent)?.id || prev.academicYears[0]?.id || 'yr-2026';

  // Ensure teacher has at least 3 assigned sections if fewer exist
  const baseClasses = prev.classes.filter((c) => !c.archived);
  const ownedClassIds = new Set<string>();
  if (teacher.classTeacherOf) ownedClassIds.add(teacher.classTeacherOf);
  baseClasses.forEach((c) => {
    if (c.subjects.some((s) => s.teacherId === teacher.id)) ownedClassIds.add(c.id);
  });
  prev.timetable.forEach((tt) => {
    if (tt.teacherId === teacher.id) ownedClassIds.add(tt.classId);
  });

  let updatedTimetable = prev.timetable;
  const teacherSlots = prev.timetable.filter((tt) => tt.teacherId === teacher.id);
  if (teacherSlots.length < 15 && baseClasses.length > 0) {
    const days: TimetableSlot['day'][] = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];
    const targetClasses = baseClasses.slice(0, 3);
    const subjList = teacher.subjectSpecialty
      ? teacher.subjectSpecialty.split(/[,&/]/).map((s) => s.trim()).filter(Boolean)
      : [];
    const subjectA = subjList[0] || 'Mathematics';
    const subjectB = subjList[1] || (subjectA === 'Physics' ? 'Mathematics' : 'General Science');
    const times = [
      { p: 1, s: '08:10', e: '08:50' },
      { p: 2, s: '08:55', e: '09:35' },
      { p: 3, s: '09:40', e: '10:20' },
      { p: 4, s: '10:50', e: '11:30' },
      { p: 5, s: '11:35', e: '12:15' },
    ];
    const extraSlots: TimetableSlot[] = [];
    days.forEach((day, di) => {
      times.forEach((slot, ti) => {
        const already = prev.timetable.some(
          (t) => t.teacherId === teacher.id && t.day === day && t.periodNumber === slot.p
        );
        if (already) return;
        const cls = targetClasses[(di + ti) % targetClasses.length];
        const sec = cls.sections[0] || 'A';
        extraSlots.push({
          id: `tseed-tt-${teacher.id}-${day}-${slot.p}`,
          classId: cls.id,
          section: sec,
          day,
          periodNumber: slot.p,
          startTime: slot.s,
          endTime: slot.e,
          subject: ti % 2 === 0 ? subjectA : subjectB,
          teacherId: teacher.id,
          room: cls.room || `Room ${101 + ((di + ti) % 4)}`,
        });
      });
    });
    if (extraSlots.length > 0) {
      updatedTimetable = [...prev.timetable, ...extraSlots];
    }
  }

  // Recompute teacher classes
  const activeClassPool = baseClasses.filter(
    (c) =>
      c.id === teacher.classTeacherOf ||
      c.subjects.some((s) => s.teacherId === teacher.id) ||
      updatedTimetable.some((t) => t.teacherId === teacher.id && t.classId === c.id)
  );
  const seedClasses = activeClassPool.length > 0 ? activeClassPool.slice(0, 3) : baseClasses.slice(0, 3);
  const primaryClass = seedClasses[0] || baseClasses[0];
  const primarySec = primaryClass?.sections[0] || 'A';
  const subjPrimary =
    (teacher.subjectSpecialty || '').split(/[,&/]/)[0]?.trim() ||
    primaryClass?.subjects[0]?.subjectName ||
    'Mathematics';
  const subjSecondary =
    (teacher.subjectSpecialty || '').split(/[,&/]/)[1]?.trim() ||
    primaryClass?.subjects[1]?.subjectName ||
    'Science';

  // Ensure 3 months teacher attendance
  let updatedTeacherAtt = prev.teacherAttendance;
  const ownAttCount = prev.teacherAttendance.filter((a) => a.teacherId === teacher.id).length;
  const attendanceSources: Record<string, 'Scanned' | 'Manual'> = { ...(prev.teacherAttendanceSources || {}) };
  if (ownAttCount < 45) {
    const existingDates = new Set(
      prev.teacherAttendance.filter((a) => a.teacherId === teacher.id).map((a) => a.date)
    );
    const added: TeacherAttendanceRecord[] = [];
    for (let i = 1; i <= 75; i++) {
      const dt = shiftDays(today, -i);
      const day = new Date(`${dt}T00:00:00`).getDay();
      if (day === 0) continue; // Sunday off
      if (existingDates.has(dt)) continue;
      const status: TeacherAttendanceRecord['status'] =
        i % 19 === 0 ? 'On Leave' : i % 11 === 0 ? 'Late' : 'Present';
      const id = `tseed-att-${teacher.id}-${dt}`;
      added.push({
        id,
        teacherId: teacher.id,
        date: dt,
        academicYearId: yearId,
        checkInTime: status === 'On Leave' ? '—' : status === 'Late' ? '08:17 AM' : '07:52 AM',
        status,
        notes: status === 'On Leave' ? 'Approved casual leave' : status === 'Late' ? 'Traffic delay' : '',
      });
      attendanceSources[id] = i % 5 === 0 ? 'Manual' : 'Scanned';
    }
    if (added.length > 0) updatedTeacherAtt = [...prev.teacherAttendance, ...added];
  }

  // Ensure 8 homework/assignments in shared db.studentAssignments
  let updatedAssignments = prev.studentAssignments || [];
  const teacherAsgCount = updatedAssignments.filter((a) => a.teacherId === teacher.id).length;
  if (teacherAsgCount < 8 && seedClasses.length > 0) {
    const classStudents = prev.students.filter((s) => s.status === 'Active' && s.classId === primaryClass?.id);
    const topics = [
      { title: 'Chapter 4 Linear Equations Worksheet', days: 3, subj: subjPrimary, marks: 20 },
      { title: 'Weekly Practice Quiz Preparation', days: 5, subj: subjSecondary, marks: 15 },
      { title: 'Lab Observation Summary Sheet', days: -1, subj: subjSecondary, marks: 25 },
      { title: 'Word Problems Set B (Exercise 3.2)', days: 1, subj: subjPrimary, marks: 20 },
      { title: 'Concept Map & Short Questions', days: -3, subj: subjPrimary, marks: 15 },
      { title: 'Unit Review Past Paper Drills', days: 7, subj: subjSecondary, marks: 30 },
      { title: 'Mid-Term Revision Booklet', days: -5, subj: subjPrimary, marks: 25 },
      { title: 'Diagrams & Definitions Assignment', days: -2, subj: subjSecondary, marks: 10 },
    ];
    const additions: StudentAssignment[] = [];
    topics.slice(0, Math.max(0, 8 - teacherAsgCount)).forEach((t, idx) => {
      const cls = seedClasses[idx % seedClasses.length];
      const sec = cls.sections[0] || 'A';
      const id = `tseed-asg-${teacher.id}-${idx + 1}`;
      if (updatedAssignments.some((a) => a.id === id)) return;
      const submissions: StudentAssignment['submissions'] = {};
      const pool = prev.students.filter((s) => s.status === 'Active' && s.classId === cls.id).slice(0, 4);
      pool.forEach((stu, si) => {
        if (idx % 3 === 0 && si >= 2) return;
        const graded = t.days < -2 && si < 2;
        submissions[stu.id] = {
          submittedAt: `${shiftDays(today, Math.min(0, t.days))} 04:15 PM`,
          status: graded ? 'Graded' : si === 2 && t.days < 0 ? 'Late' : 'Submitted',
          textAnswer: `Completed ${t.title} solutions and attached working steps.`,
          fileName: `${stu.fullName.split(' ')[0].toLowerCase()}_work_${idx + 1}.pdf`,
          fileSizeLabel: `${180 + si * 40} KB`,
          marks: graded ? Math.max(10, t.marks - si * 2) : undefined,
          feedback: graded ? 'Neat presentation and accurate steps. Keep it up.' : undefined,
          gradedAt: graded ? today : undefined,
        };
      });
      additions.push({
        id,
        classId: cls.id,
        section: sec,
        subject: t.subj,
        title: t.title,
        teacherId: teacher.id,
        teacherName: teacher.fullName,
        dueDate: shiftDays(today, t.days),
        totalMarks: t.marks,
        instructions: `Complete all questions neatly on lined pages or upload a clear PDF/image scan before the due date.`,
        attachments: [{ name: `${t.subj.toLowerCase().replace(/\s+/g, '_')}_sheet_${idx + 1}.pdf`, type: 'PDF', sizeLabel: '240 KB' }],
        createdAt: shiftDays(today, -6 + idx),
        submissions,
      });
    });
    if (additions.length > 0) updatedAssignments = [...additions, ...updatedAssignments];
  }

  // Ensure at least 2 exams (1 published, 1 scheduled)
  let updatedExams = prev.exams;
  if (updatedExams.filter((e) => !primaryClass || e.classId === primaryClass.id).length < 2 && primaryClass) {
    const etId = prev.examTypes[0]?.id || 'et-mid';
    const extraExams: ExamAssessment[] = [];
    if (!updatedExams.some((e) => e.id === `tseed-exam-pub-${primaryClass.id}`)) {
      extraExams.push({
        id: `tseed-exam-pub-${primaryClass.id}`,
        title: 'First Term Examination 2026',
        examTypeId: etId,
        classId: primaryClass.id,
        academicYearId: yearId,
        date: shiftDays(today, -35),
        totalMarks: 100,
        status: 'Published',
      });
    }
    if (!updatedExams.some((e) => e.id === `tseed-exam-next-${primaryClass.id}`)) {
      extraExams.push({
        id: `tseed-exam-next-${primaryClass.id}`,
        title: 'Winter Unit Assessment',
        examTypeId: etId,
        classId: primaryClass.id,
        academicYearId: yearId,
        date: shiftDays(today, 9),
        totalMarks: 50,
        status: 'Scheduled',
      });
    }
    if (extraExams.length > 0) updatedExams = [...updatedExams, ...extraExams];
  }

  // Ensure 1 pending leave request for teacher
  let updatedLeaves = prev.leaveRequests;
  const ownPendingLeave = prev.leaveRequests.some(
    (l) => l.requesterType === 'Teacher' && l.requesterId === teacher.id && l.status === 'Pending'
  );
  if (!ownPendingLeave && !prev.leaveRequests.some((l) => l.id === `tseed-leave-${teacher.id}`)) {
    const lr: LeaveRequest = {
      id: `tseed-leave-${teacher.id}`,
      requesterType: 'Teacher',
      requesterId: teacher.id,
      requesterName: teacher.fullName,
      subLabel: `${teacher.department} · Substitute suggested`,
      leaveType: 'Casual',
      fromDate: shiftDays(today, 5),
      toDate: shiftDays(today, 5),
      days: 1,
      reason: 'Family commitment (substitute arrangement discussed with department head).',
      academicYearId: yearId,
      status: 'Pending',
      createdAt: today,
    };
    updatedLeaves = [lr, ...prev.leaveRequests];
  }

  // Ensure 6 months payslips in payrollRuns
  let updatedPayroll = prev.payrollRuns;
  const ownSlips = prev.payrollRuns.filter((p) => p.staffId === teacher.id);
  if (ownSlips.length < 6) {
    const existingMonths = new Set(ownSlips.map((p) => p.month));
    const basic = 48000;
    const houseRent = 9500;
    const medical = 4500;
    const transport = 4000;
    const allowances = houseRent + medical + transport;
    const taxDeduction = 1650;
    const eobiDeduction = 750;
    const pfDeduction = 2400;
    const additions: PayrollRunRow[] = [];
    for (let m = 0; m < 6; m++) {
      const mk = monthKeyOffset(-m);
      if (existingMonths.has(mk)) continue;
      const attDed = m === 2 ? 1200 : 0;
      const net = basic + allowances - taxDeduction - eobiDeduction - pfDeduction - attDed;
      additions.push({
        id: `tseed-pay-${teacher.id}-${mk}`,
        month: mk,
        staffId: teacher.id,
        staffName: teacher.fullName,
        role: teacher.designation || 'Teacher',
        basic,
        allowances,
        houseRent,
        medical,
        transport,
        attendanceDeduction: attDed,
        loanDeduction: 0,
        taxEobiDeduction: taxDeduction + eobiDeduction,
        taxDeduction,
        eobiDeduction,
        pfDeduction,
        presentDays: m === 2 ? 23 : 25,
        lateDays: m === 2 ? 2 : 0,
        absentDays: m === 2 ? 1 : 0,
        leaveDays: 1,
        bonus: m === 1 ? 2500 : 0,
        netPayable: net + (m === 1 ? 2500 : 0),
        status: m === 0 ? 'Approved' : 'Paid',
        paidAt: m === 0 ? undefined : `${mk}-28`,
        paymentMethod: teacher.paymentMethod || 'Bank',
      });
    }
    if (additions.length > 0) updatedPayroll = [...additions, ...prev.payrollRuns];
  }

  // Ensure lesson plans
  let updatedLessonPlans: TeacherLessonPlan[] = prev.teacherLessonPlans || [];
  if (!updatedLessonPlans.some((lp) => lp.teacherId === teacher.id) && primaryClass) {
    updatedLessonPlans = [
      {
        id: `tseed-lp-1-${teacher.id}`,
        teacherId: teacher.id,
        classId: primaryClass.id,
        section: primarySec,
        subject: subjPrimary,
        weekLabel: 'Week 1 (Current)',
        periodType: 'Weekly',
        topic: 'Quadratic Equations & Factorisation',
        objectives: 'Students solve standard and word problems using factorisation and formula methods.',
        syllabusPct: 68,
        status: 'Planned',
        approvalStatus: 'Approved',
        updatedAt: today,
      },
      {
        id: `tseed-lp-2-${teacher.id}`,
        teacherId: teacher.id,
        classId: seedClasses[1]?.id || primaryClass.id,
        section: seedClasses[1]?.sections[0] || primarySec,
        subject: subjSecondary,
        weekLabel: 'Week 2 (Previous)',
        periodType: 'Weekly',
        topic: 'Measurements, Units & Error Estimation',
        objectives: 'Demonstrate vernier caliper readings and tabulate experimental uncertainty.',
        syllabusPct: 74,
        status: 'Done',
        approvalStatus: 'Approved',
        updatedAt: shiftDays(today, -7),
      },
      {
        id: `tseed-lp-3-${teacher.id}`,
        teacherId: teacher.id,
        classId: seedClasses[2]?.id || primaryClass.id,
        section: seedClasses[2]?.sections[0] || primarySec,
        subject: subjPrimary,
        weekLabel: 'December Plan',
        periodType: 'Monthly',
        topic: 'Trigonometric Ratios & Revision Mock',
        objectives: 'Complete syllabus review and run timed mock exercises ahead of winter test.',
        syllabusPct: 52,
        status: 'Delayed',
        approvalStatus: 'Pending Approval',
        updatedAt: shiftDays(today, -2),
      },
    ];
  }

  // Ensure student resources exist (shared with Student Portal)
  let updatedResources: StudentResourceItem[] = prev.studentResources || [];
  if (updatedResources.filter((r) => r.uploadedBy === teacher.fullName).length === 0 && primaryClass) {
    updatedResources = [
      {
        id: `tseed-res-1-${teacher.id}`,
        classId: primaryClass.id,
        section: primarySec,
        subject: subjPrimary,
        title: `${subjPrimary} Chapter 4 Summary Notes`,
        type: 'Notes',
        url: '',
        fileName: 'chapter4_summary.pdf',
        description: 'Key formulas, worked examples, and quick revision checklist.',
        uploadedBy: teacher.fullName,
        uploadedAt: shiftDays(today, -4),
        sizeLabel: '420 KB',
      },
      {
        id: `tseed-res-2-${teacher.id}`,
        classId: primaryClass.id,
        section: primarySec,
        subject: subjSecondary,
        title: `${subjSecondary} Practice Worksheet`,
        type: 'Worksheet',
        url: '',
        fileName: 'practice_worksheet_unit3.pdf',
        description: '20 graded practice items with answer outline for weekend study.',
        uploadedBy: teacher.fullName,
        uploadedAt: shiftDays(today, -2),
        sizeLabel: '310 KB',
      },
      ...updatedResources,
    ];
  }

  // Ensure student remarks
  let updatedRemarks: TeacherStudentRemark[] = prev.teacherStudentRemarks || [];
  if (!updatedRemarks.some((r) => r.teacherId === teacher.id) && primaryClass) {
    const stu = prev.students.find((s) => s.classId === primaryClass.id && s.status === 'Active');
    if (stu) {
      updatedRemarks = [
        {
          id: `tseed-rem-1-${teacher.id}`,
          teacherId: teacher.id,
          studentId: stu.id,
          studentName: stu.fullName,
          classId: primaryClass.id,
          classLabel: `${primaryClass.name} - ${stu.section}`,
          category: 'Achievement',
          visibility: 'Class teacher only',
          note: 'Consistently leads group problem solving and submitted neat homework.',
          createdAt: shiftDays(today, -3),
        },
      ];
    }
  }

  // Ensure teacher messages (parent & admin threads)
  let updatedMessages: TeacherMessageItem[] = prev.teacherMessages || [];
  if (!updatedMessages.some((m) => m.teacherId === teacher.id)) {
    const stu = prev.students.find((s) => s.status === 'Active' && (!primaryClass || s.classId === primaryClass.id));
    updatedMessages = [
      {
        id: `tseed-msg-1-${teacher.id}`,
        teacherId: teacher.id,
        threadType: 'Admin Office',
        recipientLabel: 'Admin Office',
        sender: 'other',
        senderName: 'Academic Coordinator',
        text: 'Reminder: Please finalize Winter Unit Assessment question papers by Friday 2:00 PM.',
        timestamp: `${shiftDays(today, -1)} 11:20 AM`,
        read: false,
      },
      ...(stu
        ? [
            {
              id: `tseed-msg-2-${teacher.id}`,
              teacherId: teacher.id,
              threadType: 'Parent' as const,
              studentId: stu.id,
              recipientLabel: `Parent of ${stu.fullName}`,
              sender: 'other' as const,
              senderName: stu.fatherName,
              text: 'Assalam o Alaikum, could we briefly review homework progress after school this week?',
              timestamp: `${shiftDays(today, -1)} 04:05 PM`,
              read: false,
            },
          ]
        : []),
    ];
  }

  // Ensure at least one PTM request exists for teacher
  let updatedMeetingsReq: StudentMeetingRequest[] = prev.studentMeetings || [];
  if (!updatedMeetingsReq.some((m) => m.teacherId === teacher.id) && primaryClass) {
    const stu = prev.students.find((s) => s.classId === primaryClass.id && s.status === 'Active');
    if (stu) {
      updatedMeetingsReq = [
        {
          id: `tseed-ptm-${teacher.id}`,
          studentId: stu.id,
          studentName: stu.fullName,
          classLabel: `${primaryClass.name} - ${stu.section}`,
          teacherId: teacher.id,
          teacherName: teacher.fullName,
          date: shiftDays(today, 3),
          timeSlot: '02:15 PM - 02:30 PM',
          topic: 'Mid-term subject performance & homework habits',
          mode: 'In-Person',
          status: 'Pending',
          createdAt: today,
        },
        ...updatedMeetingsReq,
      ];
    }
  }

  // Ensure at least one certificate request for teacher's class
  let updatedCerts: StudentCertificateRequest[] = prev.studentCertRequests || [];
  if (updatedCerts.length === 0 && primaryClass) {
    const stu = prev.students.find((s) => s.classId === primaryClass.id && s.status === 'Active');
    if (stu) {
      updatedCerts = [
        {
          id: `tseed-cert-${teacher.id}`,
          studentId: stu.id,
          studentName: stu.fullName,
          classLabel: `${primaryClass.name} - ${stu.section}`,
          certType: 'Bonafide',
          reason: 'Required for passport / scholarship verification.',
          copies: 1,
          status: 'Requested',
          requestedAt: shiftDays(today, -1),
          updatedAt: shiftDays(today, -1),
        },
      ];
    }
  }

  // Default teacher prefs
  const teacherPrefs = { ...(prev.teacherPortalPrefs || {}) };
  if (!teacherPrefs[teacher.id]) {
    teacherPrefs[teacher.id] = {
      inAppAlerts: true,
      smsAlerts: true,
      whatsappAlerts: false,
      leaveAlerts: true,
      faceConsent: Boolean(teacher.faceDescriptor?.length),
      qrConsent: true,
      activeSessions: [
        {
          id: 'sess-current',
          device: 'Chrome on Windows · Desktop',
          location: 'School Campus Network',
          lastActive: 'Active now',
          current: true,
        },
        {
          id: 'sess-phone',
          device: 'Mobile Browser · Android',
          location: 'Lahore, PK',
          lastActive: 'Yesterday, 6:40 PM',
        },
      ],
    };
  }

  return {
    ...prev,
    timetable: updatedTimetable,
    teacherAttendance: updatedTeacherAtt,
    teacherAttendanceSources: attendanceSources,
    studentAssignments: updatedAssignments,
    studentResources: updatedResources,
    exams: updatedExams,
    leaveRequests: updatedLeaves,
    payrollRuns: updatedPayroll,
    teacherLessonPlans: updatedLessonPlans,
    teacherStudentRemarks: updatedRemarks,
    teacherMessages: updatedMessages,
    studentMeetings: updatedMeetingsReq,
    studentCertRequests: updatedCerts,
    teacherPortalPrefs: teacherPrefs,
  };
}

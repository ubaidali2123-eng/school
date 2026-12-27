import {
  ExamAssessment,
  ExamMark,
  FeeRecord,
  SchoolDatabase,
  Student,
  StudentAssignment,
  StudentAttendanceRecord,
  StudentCertificateRequest,
  StudentDatesheetEntry,
  StudentMeetingRequest,
  StudentMessageItem,
  StudentPortalPreferences,
  StudentResourceItem,
} from '../types/school';

/**
 * Generates deterministic, realistic 3-month attendance, 12 assignments,
 * 2 exams (published Mid-Term + previous Quarterly test for comparison),
 * fee vouchers, datesheet, resources, meetings, messages, and certificate requests
 * scoped to the active student (Class 8 - A by default).
 * Only populates missing collections so existing shared Admin edits are preserved.
 */
export function ensureStudentPortalSeed(db: SchoolDatabase, student: Student | undefined): SchoolDatabase {
  if (!student) return db;
  const studentId = student.id;
  const classId = student.classId;
  const section = student.section;
  const sectionTeacher =
    db.teachers.find((t) => t.classTeacherOf === classId) ||
    db.teachers[0] || { id: 'tch-1', fullName: 'Mr. Imran Siddiqui' };

  const needsAttendanceBackfill =
    db.studentAttendance.filter((a) => a.studentId === studentId).length < 40;
  const needsAssignments = !db.studentAssignments || db.studentAssignments.length === 0;
  const needsResources = !db.studentResources || db.studentResources.length === 0;
  const needsDatesheet = !db.studentDatesheet || db.studentDatesheet.length === 0;
  const needsMeetings = !db.studentMeetings || db.studentMeetings.length === 0;
  const needsCertReqs = !db.studentCertRequests || db.studentCertRequests.length === 0;
  const needsMessages = !db.studentMessages || db.studentMessages.length === 0;
  const needsPrefs = !db.studentPortalPrefs?.[studentId];
  const needsVouchers = db.fees.filter((f) => f.studentId === studentId).length < 3;

  const existingPublishedForStudent = db.examMarks.filter(
    (m) =>
      m.studentId === studentId &&
      db.exams.some((e) => e.id === m.examId && e.status === 'Published')
  );
  const needsComparisonExams =
    db.exams.filter((e) => e.status === 'Published' && e.classId === classId).length < 2 ||
    existingPublishedForStudent.length < 5;

  if (
    !needsAttendanceBackfill &&
    !needsAssignments &&
    !needsResources &&
    !needsDatesheet &&
    !needsMeetings &&
    !needsCertReqs &&
    !needsMessages &&
    !needsPrefs &&
    !needsVouchers &&
    !needsComparisonExams
  ) {
    return db;
  }

  const ayId = db.academicYears.find((y) => y.isCurrent)?.id || 'ay-2026';
  const className = db.classes.find((c) => c.id === classId)?.name || 'Class 8';
  const classLabel = `${className} - ${section}`;

  // 1) 3 months of attendance (Oct, Nov, Dec 2026 weekdays)
  let studentAttendance = [...db.studentAttendance];
  if (needsAttendanceBackfill) {
    const existingKeys = new Set(
      studentAttendance.filter((a) => a.studentId === studentId).map((a) => a.date)
    );
    const months = [
      { year: 2026, month: 9, days: 31 }, // October
      { year: 2026, month: 10, days: 30 }, // November
      { year: 2026, month: 11, days: Math.min(new Date().getDate(), 19) }, // December up to today
    ];
    const additions: StudentAttendanceRecord[] = [];
    months.forEach((m, mi) => {
      for (let d = 1; d <= m.days; d++) {
        const dt = new Date(m.year, m.month, d);
        const dow = dt.getDay();
        if (dow === 0) continue; // Sunday holiday
        const iso = `${m.year}-${String(m.month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
        if (existingKeys.has(iso)) continue;

        let status: StudentAttendanceRecord['status'] = 'Present';
        let checkInTime = `07:${String(48 + ((d * 3 + mi) % 16)).padStart(2, '0')} AM`;
        let checkOutTime = `01:${String(32 + (d % 8)).padStart(2, '0')} PM`;
        let source: StudentAttendanceRecord['source'] = 'GateScan';

        if ((mi === 0 && (d === 9 || d === 22)) || (mi === 1 && d === 13) || (mi === 2 && d === 8)) {
          status = 'Absent';
          checkInTime = '';
          checkOutTime = '';
          source = 'Manual';
        } else if ((mi === 0 && d === 16) || (mi === 1 && d === 25) || (mi === 2 && d === 11)) {
          status = 'Leave';
          checkInTime = '';
          checkOutTime = '';
          source = 'Manual';
        } else if ((mi === 0 && d === 6) || (mi === 1 && d === 19) || (mi === 2 && d === 14)) {
          status = 'Late';
          checkInTime = `08:${String(12 + (d % 10)).padStart(2, '0')} AM`;
        }

        additions.push({
          id: `att-seed-${studentId}-${iso}`,
          studentId,
          classId,
          section,
          date: iso,
          academicYearId: ayId,
          status,
          source,
          checkInTime: checkInTime || undefined,
          checkOutTime: checkOutTime || undefined,
        });
      }
    });
    studentAttendance = [...studentAttendance, ...additions];
  }

  // 2) 12 Assignments across subjects (Pending, Submitted, Graded, Overdue)
  const studentAssignments: StudentAssignment[] = needsAssignments
    ? [
        {
          id: 'asg-1',
          classId,
          section,
          subject: 'Mathematics',
          title: 'Linear Equations Worksheet (Ex 6.2)',
          teacherId: sectionTeacher.id,
          teacherName: 'Mr. Imran Siddiqui',
          dueDate: '2026-12-23',
          totalMarks: 20,
          instructions:
            'Solve questions 1 to 10 neatly in your notebook showing every algebraic step. Upload clear photos or a single PDF before the due date.',
          attachments: [{ name: 'Ex_6_2_Worksheet.pdf', type: 'PDF', sizeLabel: '420 KB' }],
          createdAt: '2026-12-16',
          submissions: {},
        },
        {
          id: 'asg-2',
          classId,
          section,
          subject: 'English',
          title: 'Essay: Role of Science in Everyday Life',
          teacherId: sectionTeacher.id,
          teacherName: 'Ms. Ayesha Rehman',
          dueDate: '2026-12-25',
          totalMarks: 25,
          instructions:
            'Write a 300-word structured essay with introduction, 3 body paragraphs, and conclusion. Avoid copying directly from online sources.',
          attachments: [{ name: 'Essay_Rubric.pdf', type: 'PDF', sizeLabel: '185 KB' }],
          createdAt: '2026-12-17',
          submissions: {},
        },
        {
          id: 'asg-3',
          classId,
          section,
          subject: 'General Science',
          title: 'Diagram: Human Digestive System',
          teacherId: sectionTeacher.id,
          teacherName: 'Mr. Kamran Malik',
          dueDate: '2026-12-27',
          totalMarks: 15,
          instructions:
            'Draw and label all major organs of the digestive system on an A4 sheet. Add one line explaining the role of each organ.',
          attachments: [{ name: 'Lab_Reference_Sheet.png', type: 'PNG', sizeLabel: '640 KB' }],
          createdAt: '2026-12-18',
          submissions: {},
        },
        {
          id: 'asg-4',
          classId,
          section,
          subject: 'Computer Science',
          title: 'Flowchart for Grade Calculator',
          teacherId: sectionTeacher.id,
          teacherName: 'Mr. Saad Qureshi',
          dueDate: '2026-12-21',
          totalMarks: 20,
          instructions:
            'Create a neat flowchart showing input marks, percentage calculation, and grade branching (A+, A, B, C, D, F).',
          attachments: [{ name: 'Flowchart_Symbols.pdf', type: 'PDF', sizeLabel: '310 KB' }],
          createdAt: '2026-12-15',
          submissions: {},
        },
        {
          id: 'asg-5',
          classId,
          section,
          subject: 'Urdu',
          title: 'مضمون: وقت کی پابندی',
          teacherId: sectionTeacher.id,
          teacherName: 'Ms. Nadia Farooq',
          dueDate: '2026-12-16',
          totalMarks: 20,
          instructions: 'خوش خط دو صفحات پر مضمون تحریر کریں اور صاف تصویر اپلوڈ کریں۔',
          attachments: [{ name: 'Urdu_Guidelines.pdf', type: 'PDF', sizeLabel: '210 KB' }],
          createdAt: '2026-12-09',
          submissions: {},
        },
        {
          id: 'asg-6',
          classId,
          section,
          subject: 'Pakistan Studies',
          title: 'Timeline of Major Constitutional Milestones',
          teacherId: sectionTeacher.id,
          teacherName: 'Mr. Tariq Mahmood',
          dueDate: '2026-12-15',
          totalMarks: 15,
          instructions: 'Prepare a chronological table covering 1947 to 1973 with key highlights for each milestone.',
          attachments: [{ name: 'Chapter_4_Hints.pdf', type: 'PDF', sizeLabel: '160 KB' }],
          createdAt: '2026-12-08',
          submissions: {},
        },
        {
          id: 'asg-7',
          classId,
          section,
          subject: 'Mathematics',
          title: 'Ratio & Proportion Word Problems',
          teacherId: sectionTeacher.id,
          teacherName: 'Mr. Imran Siddiqui',
          dueDate: '2026-12-18',
          totalMarks: 20,
          instructions: 'Complete all 8 real-world proportion problems from page 94.',
          attachments: [],
          createdAt: '2026-12-11',
          submissions: {
            [studentId]: {
              submittedAt: '2026-12-17 04:15 PM',
              status: 'Submitted',
              textAnswer: 'Completed all 8 word problems with unit checks and attached neat PDF scan.',
              fileName: 'Ratio_Solutions_Class8A.pdf',
              fileSizeLabel: '540 KB',
            },
          },
        },
        {
          id: 'asg-8',
          classId,
          section,
          subject: 'Islamiyat',
          title: 'Short Notes: Rights of Parents & Neighbors',
          teacherId: sectionTeacher.id,
          teacherName: 'Ms. Nadia Farooq',
          dueDate: '2026-12-17',
          totalMarks: 15,
          instructions: 'Summarize three Quranic teachings or Hadiths highlighting kindness toward parents and neighbors.',
          attachments: [],
          createdAt: '2026-12-10',
          submissions: {
            [studentId]: {
              submittedAt: '2026-12-16 07:40 PM',
              status: 'Submitted',
              textAnswer: 'Submitted neatly written summary notes with references from textbook Chapter 3.',
              fileName: 'Islamiyat_Notes_Ch3.jpg',
              fileSizeLabel: '820 KB',
            },
          },
        },
        {
          id: 'asg-9',
          classId,
          section,
          subject: 'General Science',
          title: 'Acids, Bases & Salts Lab Observation',
          teacherId: sectionTeacher.id,
          teacherName: 'Mr. Kamran Malik',
          dueDate: '2026-12-10',
          totalMarks: 20,
          instructions: 'Record litmus paper test observations for vinegar, soap water, lemon juice, and baking soda.',
          attachments: [{ name: 'Lab_Table_Template.pdf', type: 'PDF', sizeLabel: '190 KB' }],
          createdAt: '2026-12-03',
          submissions: {
            [studentId]: {
              submittedAt: '2026-12-09 05:20 PM',
              status: 'Graded',
              textAnswer: 'Completed full table with color changes and pH estimates.',
              fileName: 'Litmus_Lab_Report.pdf',
              fileSizeLabel: '480 KB',
              marks: 18,
              feedback: 'Well-organized observation table. Include chemical formulas next time for full credit.',
              gradedAt: '2026-12-12',
            },
          },
        },
        {
          id: 'asg-10',
          classId,
          section,
          subject: 'English',
          title: 'Active & Passive Voice Practice',
          teacherId: sectionTeacher.id,
          teacherName: 'Ms. Ayesha Rehman',
          dueDate: '2026-12-05',
          totalMarks: 15,
          instructions: 'Convert 15 sentences from active to passive voice while preserving exact tense.',
          attachments: [],
          createdAt: '2026-11-28',
          submissions: {
            [studentId]: {
              submittedAt: '2026-12-04 06:05 PM',
              status: 'Graded',
              textAnswer: 'All 15 transformations completed and double-checked.',
              fileName: 'Grammar_Unit7.pdf',
              fileSizeLabel: '260 KB',
              marks: 14,
              feedback: 'Excellent grasp of past continuous passive forms. Keep it up!',
              gradedAt: '2026-12-07',
            },
          },
        },
        {
          id: 'asg-11',
          classId,
          section,
          subject: 'Computer Science',
          title: 'HTML Basics: School Profile Webpage',
          teacherId: sectionTeacher.id,
          teacherName: 'Mr. Saad Qureshi',
          dueDate: '2026-12-01',
          totalMarks: 25,
          instructions: 'Build a simple HTML page using headings, lists, and a table showing your weekly class subjects.',
          attachments: [],
          createdAt: '2026-11-22',
          submissions: {
            [studentId]: {
              submittedAt: '2026-11-30 03:50 PM',
              status: 'Graded',
              textAnswer: 'Created semantic HTML structure with timetable table and clean labels.',
              fileName: 'school_profile_html.pdf',
              fileSizeLabel: '390 KB',
              marks: 23,
              feedback: 'Great work! Clean indentation and proper table header tags.',
              gradedAt: '2026-12-04',
            },
          },
        },
        {
          id: 'asg-12',
          classId,
          section,
          subject: 'Mathematics',
          title: 'Geometry: Properties of Quadrilaterals',
          teacherId: sectionTeacher.id,
          teacherName: 'Mr. Imran Siddiqui',
          dueDate: '2026-11-26',
          totalMarks: 20,
          instructions: 'Compare angle sum and diagonal properties of square, rectangle, rhombus, and parallelogram.',
          attachments: [],
          createdAt: '2026-11-18',
          submissions: {
            [studentId]: {
              submittedAt: '2026-11-25 04:45 PM',
              status: 'Graded',
              textAnswer: 'Submitted comparison chart and neat protractor diagrams.',
              fileName: 'Quadrilaterals_Chart.pdf',
              fileSizeLabel: '610 KB',
              marks: 19,
              feedback: 'Very clear diagrams and accurate measurements.',
              gradedAt: '2026-11-29',
            },
          },
        },
      ]
    : db.studentAssignments!;

  // 3) Subject-wise Resource Library
  const studentResources: StudentResourceItem[] = needsResources
    ? [
        {
          id: 'res-1',
          classId,
          section,
          subject: 'Mathematics',
          title: 'Algebra & Linear Equations Revision Notes',
          type: 'Notes',
          url: '#notes-algebra',
          fileName: 'Class8_Algebra_Notes.pdf',
          description: 'Step-by-step solved examples covering substitution, elimination, and word problems.',
          uploadedBy: 'Mr. Imran Siddiqui',
          uploadedAt: '2026-12-17',
          sizeLabel: '1.2 MB',
        },
        {
          id: 'res-2',
          classId,
          section,
          subject: 'General Science',
          title: 'Human Body Systems — Complete Chapter Summary',
          type: 'Notes',
          url: '#notes-science',
          fileName: 'Digestive_Respiratory_Summary.pdf',
          description: 'Illustrated quick-review booklet for Final Term exam preparation.',
          uploadedBy: 'Mr. Kamran Malik',
          uploadedAt: '2026-12-15',
          sizeLabel: '2.1 MB',
        },
        {
          id: 'res-3',
          classId,
          section,
          subject: 'English',
          title: 'Class 8 Annual Term Syllabus 2026–27',
          type: 'Syllabus',
          url: '#syllabus-english',
          fileName: 'English_Annual_Syllabus.pdf',
          description: 'Full breakdown of prose, poetry, grammar units, and essay writing topics.',
          uploadedBy: 'Ms. Ayesha Rehman',
          uploadedAt: '2026-12-10',
          sizeLabel: '410 KB',
        },
        {
          id: 'res-4',
          classId,
          section,
          subject: 'Computer Science',
          title: 'Flowcharts & Algorithms Practice Worksheet',
          type: 'Worksheet',
          url: '#worksheet-cs',
          fileName: 'Algorithms_Practice_Set.pdf',
          description: '12 graded problem statements to practice loop and condition logic.',
          uploadedBy: 'Mr. Saad Qureshi',
          uploadedAt: '2026-12-16',
          sizeLabel: '520 KB',
        },
        {
          id: 'res-5',
          classId,
          section,
          subject: 'Mathematics',
          title: 'Visual Guide: Geometry Proofs & Angles',
          type: 'Video',
          url: 'https://www.youtube.com/results?search_query=class+8+geometry+angles+proofs',
          description: 'Short guided video walkthrough covering complementary, supplementary, and alternate angles.',
          uploadedBy: 'Mr. Imran Siddiqui',
          uploadedAt: '2026-12-18',
          sizeLabel: '14 min video',
        },
        {
          id: 'res-6',
          classId,
          section,
          subject: 'Urdu',
          title: 'قواعد اور رموزِ اوقاف مشقی شیٹ',
          type: 'Worksheet',
          url: '#worksheet-urdu',
          fileName: 'Urdu_Grammar_Sheet.pdf',
          description: 'امتحان کی تیاری کے لیے جملوں کی درستگی اور الفاظ متضاد۔',
          uploadedBy: 'Ms. Nadia Farooq',
          uploadedAt: '2026-12-12',
          sizeLabel: '380 KB',
        },
        {
          id: 'res-7',
          classId,
          section,
          subject: 'Pakistan Studies',
          title: 'Map Reading & Independence Timeline',
          type: 'Syllabus',
          url: '#syllabus-pst',
          fileName: 'PakStudies_Term_Outline.pdf',
          description: 'Key dates, constitutional articles, and map labeling checklist.',
          uploadedBy: 'Mr. Tariq Mahmood',
          uploadedAt: '2026-12-08',
          sizeLabel: '690 KB',
        },
        {
          id: 'res-8',
          classId,
          section,
          subject: 'General Science',
          title: 'Acids & Bases Video Demonstration',
          type: 'Video',
          url: 'https://www.youtube.com/results?search_query=acids+bases+litmus+indicator+class+8',
          description: 'Safe classroom demonstration showing litmus and universal indicator color shifts.',
          uploadedBy: 'Mr. Kamran Malik',
          uploadedAt: '2026-12-14',
          sizeLabel: '11 min video',
        },
      ]
    : db.studentResources!;

  // 4) Two published exams for Class 8-A so comparison table & GPA work out of the box
  let exams: ExamAssessment[] = [...db.exams];
  let examMarks: ExamMark[] = [...db.examMarks];
  if (needsComparisonExams) {
    const midId = 'ex-cls8-mid-2026';
    const q1Id = 'ex-cls8-q1-2026';
    if (!exams.some((e) => e.id === q1Id)) {
      exams.push({
        id: q1Id,
        title: 'First Quarterly Assessment 2026',
        examTypeId: db.examTypes[0]?.id || 'et-1',
        classId,
        academicYearId: ayId,
        date: '2026-09-24',
        totalMarks: 100,
        status: 'Published',
      });
    }
    if (!exams.some((e) => e.id === midId)) {
      exams.push({
        id: midId,
        title: 'Mid-Term Examination 2026',
        examTypeId: db.examTypes[1]?.id || db.examTypes[0]?.id || 'et-2',
        classId,
        academicYearId: ayId,
        date: '2026-11-18',
        totalMarks: 100,
        status: 'Published',
      });
    } else {
      exams = exams.map((e) => (e.id === midId ? { ...e, status: 'Published' } : e));
    }

    const q1Marks: { subject: string; obt: number; tot: number; remarks: string }[] = [
      { subject: 'Mathematics', obt: 78, tot: 100, remarks: 'Good conceptual clarity' },
      { subject: 'English', obt: 82, tot: 100, remarks: 'Strong vocabulary and grammar' },
      { subject: 'General Science', obt: 74, tot: 100, remarks: 'Focus more on diagrams' },
      { subject: 'Computer Science', obt: 86, tot: 100, remarks: 'Excellent practical work' },
      { subject: 'Urdu', obt: 79, tot: 100, remarks: 'Clean handwriting' },
      { subject: 'Pakistan Studies', obt: 72, tot: 100, remarks: 'Revise dates carefully' },
      { subject: 'Islamiyat', obt: 88, tot: 100, remarks: 'Consistent effort' },
    ];
    const midMarks: { subject: string; obt: number; tot: number; remarks: string }[] = [
      { subject: 'Mathematics', obt: 86, tot: 100, remarks: 'Notable improvement in algebra' },
      { subject: 'English', obt: 88, tot: 100, remarks: 'Well-structured essays' },
      { subject: 'General Science', obt: 81, tot: 100, remarks: 'Great lab notebook' },
      { subject: 'Computer Science', obt: 92, tot: 100, remarks: 'Top performer in practicals' },
      { subject: 'Urdu', obt: 84, tot: 100, remarks: 'Very good expression' },
      { subject: 'Pakistan Studies', obt: 69, tot: 100, remarks: 'Needs extra revision on Chapter 4' },
      { subject: 'Islamiyat', obt: 91, tot: 100, remarks: 'Outstanding comprehension' },
    ];

    q1Marks.forEach((row) => {
      if (!examMarks.some((m) => m.examId === q1Id && m.studentId === studentId && m.subject === row.subject)) {
        examMarks.push({
          id: `mk-${q1Id}-${studentId}-${row.subject.replace(/\s+/g, '')}`,
          examId: q1Id,
          studentId,
          classId,
          subject: row.subject,
          obtainedMarks: row.obt,
          totalMarks: row.tot,
          locked: true,
          remarks: row.remarks,
        });
      }
    });
    midMarks.forEach((row) => {
      if (!examMarks.some((m) => m.examId === midId && m.studentId === studentId && m.subject === row.subject)) {
        examMarks.push({
          id: `mk-${midId}-${studentId}-${row.subject.replace(/\s+/g, '')}`,
          examId: midId,
          studentId,
          classId,
          subject: row.subject,
          obtainedMarks: row.obt,
          totalMarks: row.tot,
          locked: true,
          remarks: row.remarks,
        });
      }
    });
  }

  // 5) Upcoming Exam Datesheet
  const studentDatesheet: StudentDatesheetEntry[] = needsDatesheet
    ? [
        {
          id: 'ds-1',
          examId: 'ex-annual-2027',
          examTitle: 'Winter Revision / Pre-Final 2027',
          classId,
          date: '2027-01-12',
          day: 'Tuesday',
          startTime: '08:30 AM',
          endTime: '11:00 AM',
          subject: 'Mathematics',
          room: 'Hall A · Seat 12',
          syllabusNote: 'Chapters 4 to 7 (Linear Equations, Geometry, Ratio)',
        },
        {
          id: 'ds-2',
          examId: 'ex-annual-2027',
          examTitle: 'Winter Revision / Pre-Final 2027',
          classId,
          date: '2027-01-14',
          day: 'Thursday',
          startTime: '08:30 AM',
          endTime: '11:00 AM',
          subject: 'English',
          room: 'Hall A · Seat 12',
          syllabusNote: 'Units 5 to 8, Active/Passive, Essays',
        },
        {
          id: 'ds-3',
          examId: 'ex-annual-2027',
          examTitle: 'Winter Revision / Pre-Final 2027',
          classId,
          date: '2027-01-16',
          day: 'Saturday',
          startTime: '08:30 AM',
          endTime: '11:00 AM',
          subject: 'General Science',
          room: 'Lab Wing · Room 3',
          syllabusNote: 'Digestive System, Acids & Bases, Light',
        },
        {
          id: 'ds-4',
          examId: 'ex-annual-2027',
          examTitle: 'Winter Revision / Pre-Final 2027',
          classId,
          date: '2027-01-18',
          day: 'Monday',
          startTime: '08:30 AM',
          endTime: '10:30 AM',
          subject: 'Computer Science',
          room: 'IT Lab 1',
          syllabusNote: 'Flowcharts, Algorithms, HTML Tables',
        },
        {
          id: 'ds-5',
          examId: 'ex-annual-2027',
          examTitle: 'Winter Revision / Pre-Final 2027',
          classId,
          date: '2027-01-20',
          day: 'Wednesday',
          startTime: '08:30 AM',
          endTime: '11:00 AM',
          subject: 'Urdu',
          room: 'Hall A · Seat 12',
          syllabusNote: 'اسباق ۴ تا ۷، قواعد، مضمون نویسی',
        },
        {
          id: 'ds-6',
          examId: 'ex-annual-2027',
          examTitle: 'Winter Revision / Pre-Final 2027',
          classId,
          date: '2027-01-22',
          day: 'Friday',
          startTime: '08:30 AM',
          endTime: '10:30 AM',
          subject: 'Pakistan Studies & Islamiyat',
          room: 'Hall A · Seat 12',
          syllabusNote: 'Constitutional History (1947–1973), Surahs & Hadiths',
        },
      ]
    : db.studentDatesheet!;

  // 6) Fee vouchers backfill (3 months history + current pending)
  let fees: FeeRecord[] = [...db.fees];
  if (needsVouchers) {
    const sampleVouchers: FeeRecord[] = [
      {
        id: `fee-seed-${studentId}-oct`,
        voucherNo: `VCH-8A-2026-10`,
        studentId,
        classId,
        academicYearId: ayId,
        feeType: 'Monthly Tuition',
        period: 'October 2026',
        tuition: 6500,
        labExam: 500,
        transport: 2000,
        other: 250,
        discount: 0,
        lateFine: 0,
        totalAmount: 9250,
        paidAmount: 9250,
        dueDate: '2026-10-10',
        paidDate: '2026-10-08',
        paymentMethod: 'Bank',
        status: 'Paid',
      },
      {
        id: `fee-seed-${studentId}-nov`,
        voucherNo: `VCH-8A-2026-11`,
        studentId,
        classId,
        academicYearId: ayId,
        feeType: 'Monthly Tuition',
        period: 'November 2026',
        tuition: 6500,
        labExam: 1000,
        transport: 2000,
        other: 250,
        discount: 500,
        lateFine: 0,
        totalAmount: 9250,
        paidAmount: 9250,
        dueDate: '2026-11-10',
        paidDate: '2026-11-09',
        paymentMethod: 'JazzCash',
        status: 'Paid',
      },
      {
        id: `fee-seed-${studentId}-jan`,
        voucherNo: `VCH-8A-2027-01`,
        studentId,
        classId,
        academicYearId: ayId,
        feeType: 'Monthly Tuition',
        period: 'January 2027',
        tuition: 6500,
        labExam: 500,
        transport: 2000,
        other: 250,
        discount: 0,
        lateFine: 0,
        totalAmount: 9250,
        paidAmount: 0,
        dueDate: '2027-01-10',
        status: 'Pending',
      },
    ];
    sampleVouchers.forEach((v) => {
      if (!fees.some((f) => f.voucherNo === v.voucherNo && f.studentId === studentId)) {
        fees.push(v);
      }
    });
  }

  // 7) Parent-Teacher Meetings
  const studentMeetings: StudentMeetingRequest[] = needsMeetings
    ? [
        {
          id: 'mtg-stu-1',
          studentId,
          studentName: student.fullName,
          classLabel,
          teacherId: sectionTeacher.id,
          teacherName: sectionTeacher.fullName,
          date: '2026-12-26',
          timeSlot: '10:30 AM – 10:45 AM',
          topic: 'Mid-Term performance review & Pre-Final study plan',
          mode: 'In-Person',
          status: 'Confirmed',
          remarks: 'Room 204, Senior Academic Block',
          createdAt: '2026-12-15',
        },
        {
          id: 'mtg-stu-2',
          studentId,
          studentName: student.fullName,
          classLabel,
          teacherId: sectionTeacher.id,
          teacherName: sectionTeacher.fullName,
          date: '2026-10-18',
          timeSlot: '11:00 AM – 11:15 AM',
          topic: 'First Quarterly progress & attendance discussion',
          mode: 'In-Person',
          status: 'Completed',
          remarks: 'Parent appreciated extra math worksheets.',
          createdAt: '2026-10-10',
        },
      ]
    : db.studentMeetings!;

  // 8) Certificate Requests
  const studentCertRequests: StudentCertificateRequest[] = needsCertReqs
    ? [
        {
          id: 'creq-1',
          studentId,
          studentName: student.fullName,
          classLabel,
          certType: 'Bonafide',
          reason: 'Required for city youth science scholarship application',
          copies: 1,
          status: 'Ready',
          remarks: 'Ready for pickup from Admin Desk',
          requestedAt: '2026-12-12',
          updatedAt: '2026-12-16',
        },
      ]
    : db.studentCertRequests!;

  // 9) Messages
  const studentMessages: StudentMessageItem[] = needsMessages
    ? [
        {
          id: 'msg-1',
          studentId,
          channel: 'Class Teacher',
          sender: 'school',
          senderName: sectionTeacher.fullName,
          text: `Assalam o Alaikum! Great improvement in Mathematics Mid-Term results. Please ensure the Linear Equations worksheet is uploaded before 23 Dec.`,
          timestamp: '2026-12-17 09:40 AM',
          read: true,
        },
        {
          id: 'msg-2',
          studentId,
          channel: 'Class Teacher',
          sender: 'student',
          senderName: student.fullName,
          text: 'Wa Alaikum Assalam Sir! Thank you, I will submit it by tomorrow evening.',
          timestamp: '2026-12-17 04:15 PM',
          read: true,
        },
        {
          id: 'msg-3',
          studentId,
          channel: 'School Office',
          sender: 'school',
          senderName: 'Admin Office',
          text: 'Your Bonafide certificate request is ready at the front reception during school hours (8:00 AM – 2:00 PM).',
          timestamp: '2026-12-16 11:20 AM',
          read: false,
        },
      ]
    : db.studentMessages!;

  // 10) Default preferences
  const defaultPrefs: StudentPortalPreferences = {
    inAppAlerts: true,
    smsAlerts: true,
    whatsappAlerts: false,
    bloodGroup: 'B+',
    activeSessions: [
      {
        id: 'sess-current',
        device: 'Current Browser Session',
        location: 'Campus / Local Network',
        lastActive: 'Active now',
        current: true,
      },
      {
        id: 'sess-mobile',
        device: 'Guardian Phone (Mobile Web)',
        location: 'Home Wi-Fi',
        lastActive: 'Yesterday, 7:15 PM',
      },
    ],
  };

  return {
    ...db,
    studentAttendance,
    studentAssignments,
    studentResources,
    studentDatesheet,
    exams,
    examMarks,
    fees,
    studentMeetings,
    studentCertRequests,
    studentMessages,
    studentPortalPrefs: {
      ...(db.studentPortalPrefs || {}),
      ...(needsPrefs ? { [studentId]: defaultPrefs } : {}),
    },
  };
}

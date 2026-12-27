import { ROUTE_LABELS, AdminRoute } from '../../components/AdminLayout';
import { SchoolDatabase } from '../../types/school';
import { formatPKR } from '../../utils/formatters';
import { formatClassSection } from '../../utils/sections';
import { maskCnic, maskPhone, SearchScope } from './permissions';
import { SearchFilterCategory, SearchIndexItem } from './types';

// English, Urdu script, and Roman Urdu cross-language search terms
const BILINGUAL_SYNONYMS: { triggers: string[]; expands: string[] }[] = [
  {
    triggers: ['fee', 'fees', 'فیس', 'challan', 'chalan', 'voucher', 'receipt', 'baqaya', 'defaulter'],
    expands: ['fee', 'fees', 'voucher', 'challan', 'submit fees', 'fee setup', 'overall fees report', 'فیس'],
  },
  {
    triggers: ['chhutti', 'chutti', 'leave', 'چھٹی', 'rukhsat', 'absent', 'ghair hazir'],
    expands: ['leave', 'chhutti', 'leave approval', 'leave requests', 'attendance', 'چھٹی'],
  },
  {
    triggers: ['hazri', 'attendance', 'حاضری', 'present', 'gate', 'scan'],
    expands: ['attendance', 'teacher attendance', 'gate scan', 'حاضری'],
  },
  {
    triggers: ['imtehan', 'exam', 'امتحان', 'paper', 'test', 'result', 'nateeja', 'نتیجہ', 'marks', 'grade'],
    expands: ['exam', 'results', 'report card', 'paper management', 'exam dashboard', 'امتحان', 'نتیجہ'],
  },
  {
    triggers: ['ustad', 'teacher', 'teachers', 'staff', 'استاد', 'faculty'],
    expands: ['teacher', 'teachers', 'all teachers profile', 'add teachers', 'استاد'],
  },
  {
    triggers: ['student', 'students', 'talib', 'bacha', 'طالب', 'admission', 'dakhila', 'داخلہ'],
    expands: ['student', 'add student', 'classes', 'id cards', 'admission', 'داخلہ'],
  },
  {
    triggers: ['salary', 'tankhwa', 'payroll', 'payslip', 'تنخواہ', 'wages'],
    expands: ['payroll', 'monthly payroll', 'salary setup', 'my salary', 'تنخواہ'],
  },
  {
    triggers: ['notice', 'notices', 'circular', 'announcement', 'اعلان', 'alert'],
    expands: ['notices', 'alerts & notices', 'parent communication', 'اعلان'],
  },
  {
    triggers: ['certificate', 'sanad', 'سند', 'character', 'leaving'],
    expands: ['certificates', 'student certificates', 'certificate templates', 'سند'],
  },
  {
    triggers: ['social', 'poster', 'post', 'instagram', 'facebook', 'ishtihar', 'اشتہار'],
    expands: ['social media posts', 'campus posts', 'social', 'template'],
  },
  {
    triggers: ['stock', 'inventory', 'item', 'samana', 'اسٹاک'],
    expands: ['stock directory', 'stock allocations', 'inventory'],
  },
  {
    triggers: ['timetable', 'routine', 'schedule', 'ٹائم ٹیبل', 'waqt'],
    expands: ['time table', 'timetable', 'school time table', 'classes time table'],
  },
  {
    triggers: ['library', 'book', 'books', 'کتاب', 'کتب', 'لائبریری', 'kitab', 'issue'],
    expands: ['library', 'library books', 'library issue', 'library categories', 'my library', 'لائبریری'],
  },
  {
    triggers: ['whatsapp', 'wa', 'message', 'sms', 'queue', 'پیغام', 'واٹس ایپ'],
    expands: ['whatsapp', 'whatsapp messages', 'send message', 'queue status', 'queue history', 'safety guidelines'],
  },
];

export function hasUrduScript(text: string): boolean {
  return /[\u0600-\u06FF]/.test(text);
}

function normalizeStr(str: string): string {
  return str
    .toLowerCase()
    .replace(/[\u064B-\u065F]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function makeItem(
  raw: Omit<SearchIndexItem, 'searchLower' | 'tokens'>
): SearchIndexItem {
  const combined = normalizeStr(`${raw.title} ${raw.subtitle} ${raw.menuPath || ''} ${raw.searchText} ${raw.synonyms.join(' ')}`);
  return {
    ...raw,
    searchLower: combined,
    tokens: combined.split(/\s+/).filter(Boolean),
  };
}

const ADMIN_ROUTE_PERMS: Partial<Record<AdminRoute, string>> = {
  '/admin/classes': 'manage_students',
  '/admin/attendance': 'manage_attendance',
  '/admin/add-student': 'manage_students',
  '/admin/id-cards': 'manage_students',
  '/admin/gate-scan': 'gate_scan',
  '/admin/face-enrollment': 'face_enrollment',
  '/admin/teachers': 'manage_teachers',
  '/admin/leave-approval': 'approve_leave',
  '/admin/teacher-attendance': 'manage_teachers',
  '/admin/teacher-efficiency': 'manage_teachers',
  '/admin/add-teacher': 'manage_teachers',
  '/admin/teacher-meeting': 'manage_teachers',
  '/admin/fees-report': 'manage_fees',
  '/admin/submit-fees': 'manage_fees',
  '/admin/voucher-generator': 'manage_fees',
  '/admin/fee-structure': 'manage_fees',
  '/admin/timetable-school': 'manage_academics',
  '/admin/timetable-classes': 'manage_academics',
  '/admin/timetable-teacher': 'manage_academics',
  '/admin/exam-dashboard': 'manage_exams',
  '/admin/exam-types': 'manage_exams',
  '/admin/results': 'manage_exams',
  '/admin/report-card': 'manage_exams',
  '/admin/paper-management': 'manage_exams',
  '/admin/notices': 'manage_communication',
  '/admin/parent-communication': 'manage_communication',
  '/admin/whatsapp-login': 'manage_whatsapp',
  '/admin/whatsapp-send': 'manage_whatsapp',
  '/admin/whatsapp-queue': 'manage_whatsapp',
  '/admin/whatsapp-history': 'manage_whatsapp',
  '/admin/whatsapp-safety': 'manage_whatsapp',
  '/admin/library-defaults': 'manage_library',
  '/admin/library-settings': 'manage_library',
  '/admin/library-categories': 'manage_library',
  '/admin/library-books': 'manage_library',
  '/admin/library-issue': 'manage_library',
  '/admin/social-media': 'manage_social',
  '/admin/student-certificates': 'manage_certificates',
  '/admin/certificate-templates': 'manage_certificates',
  '/admin/monthly-payroll': 'manage_payroll',
  '/admin/salary-setup': 'manage_payroll',
  '/admin/stock-directory': 'manage_inventory',
  '/admin/stock-allocations': 'manage_inventory',
  '/admin/reports': 'view_reports',
  '/admin/settings': 'manage_settings',
};

export function buildSearchIndex(
  db: SchoolDatabase,
  scope: SearchScope,
  hasPermission: (perm: any) => boolean,
  includeArchived = false
): SearchIndexItem[] {
  const items: SearchIndexItem[] = [];
  const classNameMap = new Map(db.classes.map((c) => [c.id, c.name]));
  const studentMap = new Map(db.students.map((s) => [s.id, s]));
  const teacherMap = new Map(db.teachers.map((t) => [t.id, t]));
  const examMap = new Map(db.exams.map((e) => [e.id, e]));
  const examTypeMap = new Map((db.examTypes || []).map((et) => [et.id, et.name]));

  // 1. PAGES & MENUS (role-specific)
  if (scope.portal === 'admin') {
    (Object.entries(ROUTE_LABELS) as [AdminRoute, { group: string; label: string; subtitle: string }][]).forEach(
      ([route, meta]) => {
        if (route.startsWith('/admin/social/')) return;
        const perm = ADMIN_ROUTE_PERMS[route];
        if (perm && !scope.isAdminOrPrincipal && !hasPermission(perm)) return;
        const cleanPath = `${meta.group.replace(/\s*\/\s*/g, ' > ')} > ${meta.label}`;
        items.push(
          makeItem({
            id: `page-admin-${route}`,
            kind: 'Page',
            category: 'Pages',
            title: meta.label,
            subtitle: meta.subtitle,
            menuPath: cleanPath,
            badge: 'Page',
            searchText: `${meta.label} ${meta.group} ${meta.subtitle} ${route}`,
            synonyms:
              route.includes('fee') || route.includes('voucher')
                ? ['fees', 'فیس', 'fees ki list', 'challan', 'fee plan']
                : route.includes('leave')
                ? ['chhutti', 'چھٹی', 'teacher leave']
                : route.includes('payroll') || route.includes('salary')
                ? ['tankhwa', 'تنخواہ', 'salary']
                : route.includes('attendance')
                ? ['hazri', 'حاضری']
                : route.startsWith('/admin/social')
                ? ['social', 'social media', 'poster', 'post', 'ishtihar', 'سوشل میڈیا', 'پوسٹ']
                : [],
            priority: 85,
            target: { portal: 'admin', adminRoute: route },
          })
        );
      }
    );
  } else if (scope.portal === 'teacher') {
    const teacherPages: { id: string; label: string; group: string; sub: string; syn?: string[] }[] = [
      { id: 'dashboard', label: 'Dashboard', group: 'Dashboard', sub: 'Today schedule, attendance ring, tasks, alerts & notices' },
      { id: 'my-classes', label: 'My Classes & Students', group: 'My Classes', sub: 'Assigned sections, rosters & printable class lists' },
      { id: 'timetable', label: 'Timetable', group: 'My Classes', sub: 'Weekly teaching schedule, substitutions & free periods', syn: ['routine'] },
      { id: 'attendance', label: 'Student Attendance', group: 'My Classes', sub: 'Daily roll call, scan log & monthly exports', syn: ['hazri', 'حاضری'] },
      { id: 'homework', label: 'Homework & Assignments', group: 'My Classes', sub: 'Create, grade, remind & publish homework', syn: ['assignment'] },
      { id: 'online', label: 'Online Classes', group: 'My Classes', sub: 'Live moderator classroom & recordings' },
      { id: 'lessons', label: 'Lesson Plans & Resources', group: 'My Classes', sub: 'Weekly/monthly plans, syllabus % & shared notes' },
      { id: 'marks', label: 'Marks Entry', group: 'Exams', sub: 'Spreadsheet entry, validation & submit lock', syn: ['results', 'امتحان'] },
      { id: 'exam-schedule', label: 'Exam Schedule', group: 'Exams', sub: 'Datesheet & invigilation room duty' },
      { id: 'report-cards', label: 'Report Cards', group: 'Exams', sub: 'Homeroom A4 preview, remarks & PDF' },
      { id: 'paper-generator', label: 'Paper Generator', group: 'Exams', sub: 'Bilingual EN/UR question paper builder' },
      { id: 'papers', label: 'Paper Management', group: 'Exams', sub: 'Submission tracking & script checking' },
      { id: 'notices', label: 'Notices', group: 'School', sub: 'Read Admin notices & post class notices', syn: ['اعلان'] },
      { id: 'meetings', label: 'Meetings', group: 'School', sub: 'PTM requests & staff meeting minutes' },
      { id: 'messages', label: 'Messages', group: 'School', sub: 'Parents of own students & Admin office' },
      { id: 'remarks', label: 'Student Remarks', group: 'School', sub: 'Discipline, achievement, health & counselling' },
      { id: 'cert-requests', label: 'Certificates Requests', group: 'School', sub: 'Recommend & forward class requests to Admin' },
      { id: 'library', label: 'My Library', group: 'School', sub: 'Issued books, due dates, fines & read-only catalog', syn: ['library', 'books', 'kitab', 'لائبریری'] },
      { id: 'my-attendance', label: 'My Attendance', group: 'My Work', sub: 'Own 3-month scanned/manual attendance' },
      { id: 'leave', label: 'Leave Requests', group: 'My Work', sub: 'Balances, apply with substitute & cancel', syn: ['chhutti', 'چھٹی'] },
      { id: 'salary', label: 'Salary & Payslips', group: 'My Work', sub: '6-month payslips, tax/EOBI/PF & advances', syn: ['tankhwa', 'تنخواہ'] },
      { id: 'id-card', label: 'ID Card', group: 'My Work', sub: 'Digital QR staff ID card & PDF' },
      { id: 'ai-assistant', label: 'AI Teaching Assistant', group: 'Help', sub: 'Voice EN/UR lesson plans, quizzes & drafts' },
      { id: 'settings', label: 'Settings & Privacy', group: 'Help', sub: 'Language, dark mode, consent & password' },
      { id: 'profile', label: 'Profile', group: 'Profile', sub: 'Photo upload & employment correction request' },
    ];
    teacherPages.forEach((p) => {
      items.push(
        makeItem({
          id: `page-tch-${p.id}`,
          kind: 'Page',
          category: 'Pages',
          title: p.label,
          subtitle: p.sub,
          menuPath: `${p.group} > ${p.label}`,
          badge: 'Page',
          searchText: `${p.label} ${p.group} ${p.sub}`,
          synonyms: p.syn || [],
          priority: 90,
          target: { portal: 'teacher', teacherTab: p.id },
        })
      );
    });

    // Scope teacher's own homework assignments
    (db.studentAssignments || [])
      .filter((a) => a.teacherId === scope.teacherSelfId)
      .forEach((a) => {
        items.push(
          makeItem({
            id: `tch-asg-${a.id}`,
            kind: 'Action',
            category: 'More',
            title: a.title,
            subtitle: `${a.subject} · Due ${a.dueDate} · ${Object.keys(a.submissions).length} submitted`,
            badge: 'Homework',
            searchText: `${a.title} ${a.subject} ${a.instructions}`,
            synonyms: ['homework', 'assignment'],
            priority: 72,
            target: { portal: 'teacher', teacherTab: 'homework' },
          })
        );
      });

    // Scope teacher's own lesson plans
    (db.teacherLessonPlans || [])
      .filter((lp) => lp.teacherId === scope.teacherSelfId)
      .forEach((lp) => {
        items.push(
          makeItem({
            id: `tch-lp-${lp.id}`,
            kind: 'Action',
            category: 'More',
            title: lp.topic,
            subtitle: `${lp.subject} · ${lp.periodType} · ${lp.syllabusPct}% syllabus`,
            badge: 'Lesson Plan',
            searchText: `${lp.topic} ${lp.subject} ${lp.objectives}`,
            synonyms: ['lesson plan', 'syllabus'],
            priority: 66,
            target: { portal: 'teacher', teacherTab: 'lessons' },
          })
        );
      });
  } else {
    const studentPages: { id: string; label: string; group: string; sub: string; syn?: string[] }[] = [
      { id: 'dashboard', label: 'Dashboard', group: 'Dashboard', sub: 'Attendance, term result, pending assignments & fees' },
      { id: 'schedule', label: 'Class Schedule', group: 'My Class', sub: 'Weekly timetable grid & today classes', syn: ['timetable', 'routine'] },
      { id: 'attendance', label: 'Attendance', group: 'My Class', sub: 'Monthly calendar, gate scan & subject rate', syn: ['hazri', 'حاضری'] },
      { id: 'assignments', label: 'Assignments', group: 'My Class', sub: 'Submit coursework, view marks & feedback', syn: ['homework'] },
      { id: 'online', label: 'Online Classes', group: 'My Class', sub: 'Upcoming live sessions & recordings' },
      { id: 'resources', label: 'Resource Library', group: 'My Class', sub: 'Notes, syllabus, worksheets & videos' },
      { id: 'grades', label: 'Grades & GPA', group: 'Results', sub: 'Subject marks, GPA & exam comparison', syn: ['gpa', 'nateeja'] },
      { id: 'exams-datesheet', label: 'Exam Datesheet', group: 'Results > Exams', sub: 'Dates, rooms & syllabus notes' },
      { id: 'exams-results', label: 'Exam Results', group: 'Results > Exams', sub: 'Published examination results' },
      { id: 'exams-report-card', label: 'Report Card', group: 'Results > Exams', sub: 'Printable A4 report card PDF' },
      { id: 'past-papers', label: 'Past Papers', group: 'Results', sub: 'Released past papers & recheck requests' },
      { id: 'fees-vouchers', label: 'Fee Vouchers', group: 'Fees', sub: 'Monthly challans, 3-copy preview & PDF', syn: ['fees', 'فیس', 'challan'] },
      { id: 'fees-receipts', label: 'Payments & Receipts', group: 'Fees', sub: 'Pay fee online & download receipts' },
      { id: 'notices', label: 'Notices & Alerts', group: 'School', sub: 'School notices, gate scan & fee alerts' },
      { id: 'leave', label: 'Leave Requests', group: 'School', sub: 'Submit Chhutti leave application', syn: ['chhutti', 'چھٹی'] },
      { id: 'meetings', label: 'Meetings', group: 'School', sub: 'Parent-teacher meeting slots' },
      { id: 'id-card', label: 'ID Card', group: 'School', sub: 'Digital QR student identity card & PDF' },
      { id: 'certificates', label: 'Certificates', group: 'School', sub: 'Request & download official certificates' },
      { id: 'messages', label: 'Messages', group: 'School', sub: 'Message Class Teacher or School Office' },
      { id: 'library', label: 'My Library', group: 'School', sub: 'Issued books, due dates, fines & read-only catalog', syn: ['library', 'books', 'kitab', 'لائبریری'] },
      { id: 'ai-assistant', label: 'AI Study Assistant', group: 'Help', sub: 'Guided tutoring, quizzes & leave drafts' },
      { id: 'settings', label: 'Settings & Privacy', group: 'Help', sub: 'Language, dark mode, consent & password' },
      { id: 'profile', label: 'Profile', group: 'Profile', sub: 'Photo, personal details & correction requests' },
    ];
    studentPages.forEach((p) => {
      items.push(
        makeItem({
          id: `page-stu-${p.id}`,
          kind: 'Page',
          category: 'Pages',
          title: p.label,
          subtitle: p.sub,
          menuPath: `${p.group} > ${p.label}`,
          badge: 'Page',
          searchText: `${p.label} ${p.group} ${p.sub}`,
          synonyms: p.syn || [],
          priority: 90,
          target: { portal: 'student', studentTab: p.id },
        })
      );
    });

    // Index student's own class assignments
    const ownStudent = db.students.find((s) => s.id === scope.userId);
    if (ownStudent) {
      (db.studentAssignments || [])
        .filter((a) => a.classId === ownStudent.classId && (!a.section || a.section === ownStudent.section))
        .forEach((a) => {
          items.push(
            makeItem({
              id: `stu-asg-${a.id}`,
              kind: 'Action',
              category: 'More',
              title: a.title,
              subtitle: `${a.subject} · Due ${a.dueDate} · ${a.totalMarks} marks`,
              badge: 'Assignment',
              searchText: `${a.title} ${a.subject} ${a.instructions} ${a.teacherName}`,
              synonyms: ['assignment', 'homework'],
              priority: 72,
              target: { portal: 'student', studentTab: 'assignments' },
            })
          );
        });

      (db.studentResources || [])
        .filter((r) => r.classId === ownStudent.classId && (!r.section || r.section === ownStudent.section))
        .forEach((r) => {
          items.push(
            makeItem({
              id: `stu-res-${r.id}`,
              kind: 'Action',
              category: 'More',
              title: r.title,
              subtitle: `${r.subject} · ${r.type} · ${r.uploadedBy}`,
              badge: 'Resource',
              searchText: `${r.title} ${r.subject} ${r.description} ${r.type}`,
              synonyms: ['notes', 'syllabus', 'worksheet', 'resource'],
              priority: 68,
              target: { portal: 'student', studentTab: 'resources' },
            })
          );
        });
    }
  }

  // 2. STUDENTS (Admin: all active + archived if toggle; Teacher: own sections active only; Student: none except self)
  if (scope.canViewStudents) {
    db.students.forEach((s) => {
      const archived = s.status !== 'Active';
      if (archived && !(includeArchived && scope.canViewArchived)) return;
      if (scope.portal === 'teacher' && !scope.allowedStudentIds.has(s.id)) return;

      const clsLabel = formatClassSection(classNameMap.get(s.classId), s.section);
      const maskedContact = maskPhone(s.contact, scope.canViewSensitivePII);
      const maskedCnic = maskCnic(s.bFormCnic, scope.canViewSensitivePII);

      items.push(
        makeItem({
          id: `stu-${s.id}`,
          kind: 'Student',
          category: 'Students',
          title: s.fullName,
          subtitle: `${clsLabel} · Adm ${s.admissionNo} · Roll ${s.rollNo} · S/D/o ${s.fatherName} · ${maskedContact}${
            scope.canViewSensitivePII ? ` · ${maskedCnic}` : ''
          }`,
          badge: archived ? 'Student (Archived)' : 'Student',
          avatarUrl: s.photoUrl,
          avatarName: s.fullName,
          isArchived: archived,
          exactNumbers: [
            s.admissionNo,
            s.rollNo,
            ...(scope.canViewSensitivePII ? [s.contact, s.bFormCnic] : []),
          ].filter(Boolean),
          searchText: `${s.fullName} ${s.fatherName} ${s.admissionNo} ${s.rollNo} ${clsLabel} ${
            scope.canViewSensitivePII ? `${s.bFormCnic} ${s.contact}` : ''
          }`,
          synonyms: ['student', 'talib ilm'],
          priority: archived ? 20 : 80,
          target:
            scope.portal === 'admin'
              ? {
                  portal: 'admin',
                  adminRoute: '/admin/classes',
                  filterContext: { classId: s.classId, studentId: s.id },
                }
              : {
                  portal: 'teacher',
                  teacherTab: 'my-classes',
                  filterContext: { classId: s.classId, studentId: s.id },
                },
        })
      );
    });
  }

  // 3. TEACHERS & STAFF (Admin only)
  if (scope.canViewTeachers) {
    db.teachers.forEach((t) => {
      const archived = t.status === 'Archived';
      if (archived && !(includeArchived && scope.canViewArchived)) return;
      const phoneDisplay = maskPhone(t.phone, scope.canViewSensitivePII);
      items.push(
        makeItem({
          id: `tch-${t.id}`,
          kind: 'Teacher',
          category: 'Teachers',
          title: t.fullName,
          subtitle: `${t.employeeId} · ${t.designation} (${t.department}) · ${t.subjectSpecialty} · ${phoneDisplay}`,
          badge: archived ? 'Teacher (Archived)' : 'Teacher',
          avatarUrl: t.photoUrl,
          avatarName: t.fullName,
          isArchived: archived,
          exactNumbers: [t.employeeId, ...(scope.canViewSensitivePII ? [t.phone] : [])].filter(Boolean),
          searchText: `${t.fullName} ${t.employeeId} ${t.subjectSpecialty} ${t.department} ${t.designation} ${
            scope.canViewSensitivePII ? t.phone : ''
          }`,
          synonyms: ['teacher', 'ustad', 'staff'],
          priority: archived ? 20 : 78,
          target: {
            portal: 'admin',
            adminRoute: '/admin/teachers',
            filterContext: { teacherId: t.id },
          },
        })
      );
    });
  }

  // 4. CLASSES & SECTIONS
  (db.sections || []).forEach((sec) => {
    const archived = sec.status === 'Archived';
    if (archived && !(includeArchived && scope.canViewArchived)) return;
    if (scope.portal === 'teacher' && !scope.allowedTeacherSectionIds.has(sec.id)) return;
    if (scope.portal === 'student') return;

    const clsName = classNameMap.get(sec.classId) || sec.classId;
    const displayName = formatClassSection(clsName, sec.name);
    const ct = sec.classTeacherId ? teacherMap.get(sec.classTeacherId) : undefined;
    items.push(
      makeItem({
        id: `sec-${sec.id}`,
        kind: 'Class',
        category: 'Classes',
        title: displayName,
        subtitle: `Room ${sec.room} · Capacity ${sec.capacity} · ${sec.medium} Medium${
          ct ? ` · Class Teacher: ${ct.fullName}` : ''
        }`,
        badge: archived ? 'Section (Archived)' : 'Class / Section',
        isArchived: archived,
        exactNumbers: [displayName, `${clsName} ${sec.name}`],
        searchText: `${displayName} ${clsName} ${sec.name} ${sec.room} ${sec.medium} ${ct?.fullName || ''}`,
        synonyms: ['class', 'section', 'jamaat'],
        priority: archived ? 15 : 74,
        target:
          scope.portal === 'admin'
            ? {
                portal: 'admin',
                adminRoute: '/admin/classes',
                filterContext: { classId: sec.classId, sectionId: sec.id },
              }
            : {
                portal: 'teacher',
                teacherTab: 'my-classes',
                filterContext: { classId: sec.classId, sectionId: sec.id },
              },
      })
    );
  });

  // 5. FEES & VOUCHERS (Admin with manage_fees OR Student own fees ONLY; NEVER Teacher)
  if (scope.canViewFees) {
    db.fees.forEach((f) => {
      if (scope.portal === 'student' && f.studentId !== scope.studentSelfId) return;
      const stu = studentMap.get(f.studentId);
      const clsName = classNameMap.get(f.classId) || '';
      const balance = Math.max(0, f.totalAmount - f.paidAmount);
      items.push(
        makeItem({
          id: `fee-${f.id}`,
          kind: 'Fee',
          category: 'Fees',
          title: `${f.voucherNo} — ${stu?.fullName || f.studentId}`,
          subtitle: `${f.period} · ${clsName} · ${f.status} · Billed ${formatPKR(f.totalAmount)}${
            balance > 0 ? ` · Due ${formatPKR(balance)}` : ' · Cleared'
          }`,
          badge: `Fee · ${f.status}`,
          exactNumbers: [f.voucherNo, stu?.admissionNo || ''],
          searchText: `${f.voucherNo} ${stu?.fullName || ''} ${stu?.admissionNo || ''} ${clsName} ${f.period} ${f.status} ${f.feeType}`,
          synonyms: ['fee', 'challan', 'voucher', 'receipt', 'فیس'],
          priority: 70,
          target:
            scope.portal === 'admin'
              ? {
                  portal: 'admin',
                  adminRoute: f.status === 'Paid' ? '/admin/fees-report' : '/admin/submit-fees',
                  filterContext: { classId: f.classId, studentId: f.studentId, queryHint: f.voucherNo },
                }
              : { portal: 'student', studentTab: 'fees' },
        })
      );
    });
  }

  // 6. EXAMS, PAPERS, & PUBLISHED RESULTS
  if (scope.canViewExams) {
    db.exams.forEach((ex) => {
      if (scope.portal === 'student' && ex.status !== 'Published') return;
      const exTypeName = examTypeMap.get(ex.examTypeId) || 'Exam';
      items.push(
        makeItem({
          id: `exam-${ex.id}`,
          kind: 'Exam',
          category: 'Exams',
          title: ex.title,
          subtitle: `${exTypeName} · ${ex.date} · Total ${ex.totalMarks} marks · ${ex.status}`,
          badge: 'Exam',
          searchText: `${ex.title} ${exTypeName} ${ex.status} ${ex.date}`,
          synonyms: ['exam', 'imtehan', 'امتحان', 'results'],
          priority: 65,
          target:
            scope.portal === 'admin'
              ? { portal: 'admin', adminRoute: '/admin/exam-dashboard' }
              : scope.portal === 'teacher'
              ? { portal: 'teacher', teacherTab: 'marks' }
              : { portal: 'student', studentTab: 'results' },
        })
      );
    });

    if (scope.portal === 'admin' || scope.portal === 'teacher') {
      (db.examPapers || []).forEach((p) => {
        if (scope.portal === 'teacher' && p.setterTeacherId !== scope.teacherSelfId) return;
        const clsName = classNameMap.get(p.classId) || '';
        const examName = examMap.get(p.examId)?.title || '';
        const setterName = teacherMap.get(p.setterTeacherId)?.fullName || '';
        items.push(
          makeItem({
            id: `paper-${p.id}`,
            kind: 'Exam',
            category: 'Exams',
            title: `${p.subject} Question Paper (${clsName})`,
            subtitle: `${examName} · ${p.setVariant || 'Set A'} · ${p.status} · Total ${p.totalMarks ?? 100} marks`,
            badge: 'Exam Paper',
            searchText: `${p.subject} ${clsName} ${examName} ${p.status} ${setterName}`,
            synonyms: ['paper', 'question paper', 'امتحان'],
            priority: 60,
            target:
              scope.portal === 'admin'
                ? { portal: 'admin', adminRoute: '/admin/paper-management' }
                : { portal: 'teacher', teacherTab: 'papers' },
          })
        );
      });
    }
  }

  // 7. NOTICES (Audience-scoped!)
  if (scope.canViewCommunication) {
    db.notices.forEach((n) => {
      if (scope.portal === 'teacher' && n.audience !== 'All' && n.audience !== 'Teachers') return;
      if (
        scope.portal === 'student' &&
        n.audience !== 'All' &&
        n.audience !== 'Parents' &&
        !scope.allowedClassIds.has(n.audience)
      ) {
        return;
      }
      items.push(
        makeItem({
          id: `notice-${n.id}`,
          kind: 'Notice',
          category: 'Notices',
          title: n.title,
          subtitle: `${n.audience} · ${n.scheduledFor} · ${n.body.slice(0, 72)}`,
          badge: 'Notice',
          isUrdu: hasUrduScript(n.title),
          searchText: `${n.title} ${n.body} ${n.audience} ${n.scheduledFor}`,
          synonyms: ['notice', 'circular', 'announcement', 'اعلان'],
          priority: 64,
          target:
            scope.portal === 'admin'
              ? { portal: 'admin', adminRoute: '/admin/notices' }
              : scope.portal === 'teacher'
              ? { portal: 'teacher', teacherTab: 'home' }
              : { portal: 'student', studentTab: 'home' },
        })
      );
    });
  }

  // 8. MORE: MEETINGS, CERTIFICATES, TEMPLATES, INVENTORY, PAYROLL, SOCIAL MEDIA, TIMETABLE
  if (scope.portal === 'admin' && scope.canViewTeachers) {
    db.meetings.forEach((m) => {
      items.push(
        makeItem({
          id: `mtg-${m.id}`,
          kind: 'Meeting',
          category: 'More',
          title: m.title,
          subtitle: `${m.date} · ${m.time} · ${m.venue} · ${m.status}`,
          badge: 'Meeting',
          searchText: `${m.title} ${m.venue} ${m.agenda} ${m.status}`,
          synonyms: ['meeting', 'briefing'],
          priority: 52,
          target: { portal: 'admin', adminRoute: '/admin/teacher-meeting' },
        })
      );
    });
  }

  if (scope.canViewCertificates) {
    (db.issuedCertificates || []).forEach((c) => {
      if (scope.portal === 'student' && c.studentId !== scope.studentSelfId) return;
      items.push(
        makeItem({
          id: `cert-${c.id}`,
          kind: 'Certificate',
          category: 'More',
          title: `${c.templateName} — ${c.studentName}`,
          subtitle: `Serial ${c.serialNo} · ${c.className} · Issued ${c.issuedDate}`,
          badge: 'Certificate',
          exactNumbers: [c.serialNo],
          searchText: `${c.templateName} ${c.studentName} ${c.serialNo} ${c.className} ${c.remarks}`,
          synonyms: ['certificate', 'sanad', 'سند'],
          priority: 54,
          target:
            scope.portal === 'admin'
              ? { portal: 'admin', adminRoute: '/admin/student-certificates' }
              : { portal: 'student', studentTab: 'home' },
        })
      );
    });

    if (scope.portal === 'admin') {
      db.certificateTemplates.forEach((tpl) => {
        items.push(
          makeItem({
            id: `ctpl-${tpl.id}`,
            kind: 'Template',
            category: 'More',
            title: tpl.name,
            subtitle: `${tpl.forRole} · ${tpl.layout} · Certificate Template`,
            badge: 'Template',
            searchText: `${tpl.name} ${tpl.forRole} ${tpl.layout} ${tpl.subtitle || ''}`,
            synonyms: ['certificate template', 'template', 'sanad'],
            priority: 46,
            target: { portal: 'admin', adminRoute: '/admin/certificate-templates' },
          })
        );
      });
    }
  }

  if (scope.canViewInventory) {
    db.inventoryItems.forEach((inv) => {
      const low = inv.quantity <= db.settings.lowStockThreshold;
      items.push(
        makeItem({
          id: `inv-${inv.id}`,
          kind: 'Inventory',
          category: 'More',
          title: `${inv.name} (${inv.sku})`,
          subtitle: `${inv.category} · Qty: ${inv.quantity}${low ? ' (Low Stock)' : ''} · ${inv.location} · Custodian: ${inv.custodian}`,
          badge: low ? 'Low Stock' : 'Inventory',
          exactNumbers: [inv.sku],
          searchText: `${inv.name} ${inv.sku} ${inv.category} ${inv.location} ${inv.custodian} ${low ? 'low stock' : ''}`,
          synonyms: ['inventory', 'stock', 'low stock'],
          priority: low ? 62 : 50,
          target: {
            portal: 'admin',
            adminRoute: '/admin/stock-directory',
            filterContext: { lowStockOnly: low },
          },
        })
      );
    });
  }

  // PAYROLL (STRICTLY Admin & Accountant ONLY!)
  if (scope.canViewPayroll) {
    db.salarySetups.forEach((sal) => {
      const archived = Boolean(sal.archived);
      if (archived && !(includeArchived && scope.canViewArchived)) return;
      const netEst = sal.basicSalary + sal.allowances - sal.deductions;
      items.push(
        makeItem({
          id: `sal-${sal.id}`,
          kind: 'Payroll',
          category: 'More',
          title: `${sal.staffName} — Salary Setup`,
          subtitle: `${sal.role} · ${sal.department || 'Staff'} · Net Est. ${formatPKR(netEst)} (${sal.paymentMethod || 'Bank'})`,
          badge: archived ? 'Payroll (Archived)' : 'Payroll',
          isArchived: archived,
          searchText: `${sal.staffName} ${sal.role} ${sal.department || ''} salary payroll tankhwa`,
          synonyms: ['salary', 'payroll', 'tankhwa', 'تنخواہ'],
          priority: 55,
          target: { portal: 'admin', adminRoute: '/admin/salary-setup' },
        })
      );
    });

    db.payrollRuns.slice(0, 30).forEach((run) => {
      items.push(
        makeItem({
          id: `prun-${run.id}`,
          kind: 'Payroll',
          category: 'More',
          title: `${run.staffName} (${run.month} Payslip)`,
          subtitle: `${run.role} · Net Payable ${formatPKR(run.netPayable)} · Status: ${run.status}`,
          badge: 'Payslip',
          searchText: `${run.staffName} ${run.month} ${run.role} ${run.status} payroll salary tankhwa`,
          synonyms: ['payroll', 'payslip', 'salary', 'tankhwa', 'تنخواہ'],
          priority: 48,
          target: { portal: 'admin', adminRoute: '/admin/monthly-payroll' },
        })
      );
    });
  }

  // SOCIAL MEDIA DESIGNS (Admin manage_social sees all; Teacher sees Approved/Posted only)
  if (scope.canViewSocial) {
    (db.socialSavedDesigns || []).forEach((soc) => {
      if (scope.portal === 'teacher' && soc.status !== 'Approved' && soc.status !== 'Posted') return;
      items.push(
        makeItem({
          id: `soc-${soc.id}`,
          kind: 'Social',
          category: 'More',
          title: soc.title,
          subtitle: `${soc.category} · ${soc.format} · ${soc.status} · ${soc.prompt.slice(0, 60)}`,
          badge: 'Social Post',
          isUrdu: hasUrduScript(soc.title),
          searchText: `${soc.title} ${soc.prompt} ${soc.category} ${soc.headline} ${soc.urduHeadline || ''} ${soc.status}`,
          synonyms: ['social', 'poster', 'post', 'ishtihar'],
          priority: 50,
          target:
            scope.portal === 'admin'
              ? {
                  portal: 'admin',
                  adminRoute: '/admin/social/saved',
                  filterContext: { queryHint: soc.title },
                }
              : { portal: 'teacher', teacherTab: 'social-posts' },
        })
      );
    });
  }

  // TIMETABLE ENTRIES (scoped to role)
  db.timetable.slice(0, 60).forEach((tt) => {
    if (scope.portal === 'teacher' && tt.teacherId !== scope.teacherSelfId) return;
    if (scope.portal === 'student' && !scope.allowedClassIds.has(tt.classId)) return;
    const clsLabel = formatClassSection(classNameMap.get(tt.classId), tt.section);
    const tch = teacherMap.get(tt.teacherId);
    items.push(
      makeItem({
        id: `tt-${tt.id}`,
        kind: 'Timetable',
        category: 'More',
        title: `${tt.subject} · ${clsLabel} (${tt.day})`,
        subtitle: `Period ${tt.periodNumber} (${tt.startTime}–${tt.endTime}) · Room ${tt.room}${
          tch && scope.portal !== 'student' ? ` · ${tch.fullName}` : ''
        }`,
        badge: 'Timetable',
        searchText: `${tt.subject} ${clsLabel} ${tt.day} ${tt.room} ${tch?.fullName || ''}`,
        synonyms: ['timetable', 'routine', 'period'],
        priority: 38,
        target:
          scope.portal === 'admin'
            ? { portal: 'admin', adminRoute: '/admin/timetable-classes' }
            : scope.portal === 'teacher'
            ? { portal: 'teacher', teacherTab: 'timetable' }
            : { portal: 'student', studentTab: 'timetable' },
      })
    );
  });

  return items;
}

// Fast typo-tolerant edit distance (capped at 2)
function boundedFuzzyMatch(needle: string, haystackToken: string): boolean {
  if (needle.length < 3) return haystackToken.includes(needle);
  if (haystackToken.includes(needle)) return true;
  if (Math.abs(haystackToken.length - needle.length) > 2) return false;
  let mismatches = 0;
  let i = 0;
  let j = 0;
  while (i < needle.length && j < haystackToken.length) {
    if (needle[i] === haystackToken[j]) {
      i++;
      j++;
    } else {
      mismatches++;
      if (mismatches > 1) return false;
      if (needle.length > haystackToken.length) i++;
      else if (haystackToken.length > needle.length) j++;
      else {
        i++;
        j++;
      }
    }
  }
  mismatches += needle.length - i + (haystackToken.length - j);
  return mismatches <= 1;
}

export interface SearchQueryParsed {
  effectiveQuery: string;
  prefixCategory: SearchFilterCategory | null;
}

const PREFIX_MAP: Record<string, SearchFilterCategory> = {
  s: 'Students',
  t: 'Teachers',
  c: 'Classes',
  f: 'Fees',
  e: 'Exams',
  n: 'Notices',
  p: 'Pages',
  m: 'More',
};

export function parsePrefixQuery(raw: string): SearchQueryParsed {
  const trimmed = raw.trim();
  const match = trimmed.match(/^([a-zA-Z]):\s*(.*)$/);
  if (match) {
    const key = match[1].toLowerCase();
    if (PREFIX_MAP[key]) {
      return {
        effectiveQuery: match[2].trim(),
        prefixCategory: PREFIX_MAP[key],
      };
    }
  }
  return { effectiveQuery: trimmed, prefixCategory: null };
}

export function searchIndexedItems(
  index: SearchIndexItem[],
  rawQuery: string,
  activeFilter: SearchFilterCategory
): { items: SearchIndexItem[]; tokens: string[]; usedFilter: SearchFilterCategory } {
  const { effectiveQuery, prefixCategory } = parsePrefixQuery(rawQuery);
  const usedFilter = prefixCategory || activeFilter;

  const normalized = normalizeStr(effectiveQuery);
  const baseTokens = normalized ? normalized.split(' ').filter(Boolean) : [];

  // Bilingual expansion terms
  const expandedTerms = new Set<string>();
  baseTokens.forEach((tok) => {
    BILINGUAL_SYNONYMS.forEach((entry) => {
      if (entry.triggers.some((tr) => tr === tok || tok.includes(tr) || tr.includes(tok))) {
        entry.expands.forEach((e) => expandedTerms.add(e));
      }
    });
  });

  // Filter items by selected tab / archived state
  const pool = index.filter((item) => {
    if (usedFilter === 'Archived') return Boolean(item.isArchived);
    if (item.isArchived) return false;
    if (usedFilter === 'All') return true;
    return item.category === usedFilter;
  });

  if (baseTokens.length === 0) {
    return {
      items: pool.slice().sort((a, b) => b.priority - a.priority),
      tokens: [],
      usedFilter,
    };
  }

  const digitsOnlyQuery = normalized.replace(/[^a-z0-9]/g, '');

  const scored: { item: SearchIndexItem; score: number }[] = [];

  for (let i = 0; i < pool.length; i++) {
    const item = pool[i];
    let score = 0;

    // Exact numeric/code identifier jump (admission #, voucher #, phone, CNIC, SKU)
    if (digitsOnlyQuery.length >= 3 && item.exactNumbers && item.exactNumbers.length > 0) {
      const exactHit = item.exactNumbers.some((num) => {
        const cleanNum = num.toLowerCase().replace(/[^a-z0-9]/g, '');
        return cleanNum === digitsOnlyQuery || (digitsOnlyQuery.length >= 4 && cleanNum.includes(digitsOnlyQuery));
      });
      if (exactHit) score += 1200;
    }

    const titleLower = item.title.toLowerCase();
    if (titleLower === normalized) score += 500;
    else if (titleLower.startsWith(normalized)) score += 320;
    else if (titleLower.includes(normalized)) score += 200;
    else if (item.searchLower.includes(normalized)) score += 120;

    // Multi-token match (e.g. "mu ali" -> "Muhammad Ali")
    let matchedCount = 0;
    for (let t = 0; t < baseTokens.length; t++) {
      const tok = baseTokens[t];
      if (titleLower.includes(tok)) {
        matchedCount++;
        score += 90;
      } else if (item.searchLower.includes(tok)) {
        matchedCount++;
        score += 45;
      } else if (item.tokens.some((ht) => boundedFuzzyMatch(tok, ht))) {
        matchedCount++;
        score += 22;
      }
    }

    // Bilingual synonym bonus
    if (expandedTerms.size > 0) {
      for (const syn of expandedTerms) {
        if (item.searchLower.includes(syn) || item.synonyms.includes(syn)) {
          score += 65;
          matchedCount = Math.max(matchedCount, baseTokens.length);
          break;
        }
      }
    }

    if (matchedCount === baseTokens.length && score > 0) {
      score += item.priority;
      scored.push({ item, score });
    } else if (score >= 120) {
      scored.push({ item, score: score + item.priority });
    }
  }

  scored.sort((a, b) => b.score - a.score);
  return {
    items: scored.map((s) => s.item),
    tokens: baseTokens,
    usedFilter,
  };
}

export function getSpellingSuggestions(index: SearchIndexItem[], query: string): string[] {
  const q = normalizeStr(query);
  if (q.length < 3) return [];
  const candidates = new Set<string>();
  const qTokens = q.split(' ');
  for (const item of index) {
    if (item.isArchived) continue;
    for (const qt of qTokens) {
      if (qt.length < 3) continue;
      if (item.tokens.some((t) => boundedFuzzyMatch(qt, t))) {
        candidates.add(item.title);
        if (candidates.size >= 4) return Array.from(candidates);
      }
    }
  }
  return Array.from(candidates);
}

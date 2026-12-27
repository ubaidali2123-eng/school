import { AuthSession } from '../../context/SchoolContext';
import { getTeacherSections } from '../../utils/sections';
import { PermissionKey, SchoolDatabase } from '../../types/school';

export interface SearchScope {
  portal: 'admin' | 'teacher' | 'student';
  userId: string;
  subRoleLabel: string;
  isAdminOrPrincipal: boolean;
  canViewPayroll: boolean;
  canViewStudents: boolean;
  canViewTeachers: boolean;
  canViewFees: boolean;
  canViewExams: boolean;
  canViewAcademics: boolean;
  canViewCommunication: boolean;
  canViewSocial: boolean;
  canViewCertificates: boolean;
  canViewInventory: boolean;
  canViewReports: boolean;
  canViewSettings: boolean;
  canViewSensitivePII: boolean;
  canViewArchived: boolean;
  allowedTeacherSectionIds: Set<string>;
  allowedClassIds: Set<string>;
  allowedStudentIds: Set<string>;
  studentSelfId: string | null;
  teacherSelfId: string | null;
}

export function getSearchScope(
  db: SchoolDatabase,
  session: AuthSession | null,
  hasPermission: (perm: PermissionKey) => boolean
): SearchScope {
  const portal = session?.portal || 'student';
  const subRole = session?.subRoleLabel || '';
  const isAdminOrPrincipal =
    portal === 'admin' && (subRole === 'Admin' || subRole === 'Principal');

  if (portal === 'admin') {
    return {
      portal: 'admin',
      userId: session?.userId || 'usr-admin',
      subRoleLabel: subRole,
      isAdminOrPrincipal,
      canViewPayroll: isAdminOrPrincipal || subRole === 'Accountant' || hasPermission('manage_payroll'),
      canViewStudents: isAdminOrPrincipal || hasPermission('manage_students') || hasPermission('manage_attendance'),
      canViewTeachers: isAdminOrPrincipal || hasPermission('manage_teachers'),
      canViewFees: isAdminOrPrincipal || subRole === 'Accountant' || hasPermission('manage_fees'),
      canViewExams: isAdminOrPrincipal || hasPermission('manage_exams'),
      canViewAcademics: isAdminOrPrincipal || hasPermission('manage_academics'),
      canViewCommunication: isAdminOrPrincipal || hasPermission('manage_communication'),
      canViewSocial: isAdminOrPrincipal || hasPermission('manage_social'),
      canViewCertificates: isAdminOrPrincipal || hasPermission('manage_certificates'),
      canViewInventory: isAdminOrPrincipal || hasPermission('manage_inventory'),
      canViewReports: isAdminOrPrincipal || hasPermission('view_reports'),
      canViewSettings: isAdminOrPrincipal || hasPermission('manage_settings'),
      canViewSensitivePII: isAdminOrPrincipal || subRole === 'Accountant' || hasPermission('manage_students'),
      canViewArchived: isAdminOrPrincipal,
      allowedTeacherSectionIds: new Set((db.sections || []).map((s) => s.id)),
      allowedClassIds: new Set(db.classes.map((c) => c.id)),
      allowedStudentIds: new Set(db.students.map((s) => s.id)),
      studentSelfId: null,
      teacherSelfId: null,
    };
  }

  if (portal === 'teacher') {
    const teacher = db.teachers.find((t) => t.id === session?.userId) || db.teachers[0];
    const mySections = teacher ? getTeacherSections(db, teacher.id) : [];
    const allowedSectionIds = new Set(mySections.map((s) => s.id));
    const allowedClassIds = new Set(mySections.map((s) => s.classId));
    if (teacher?.classTeacherOf) allowedClassIds.add(teacher.classTeacherOf);

    const allowedStudentIds = new Set<string>();
    db.students.forEach((s) => {
      if (s.status !== 'Active') return;
      const inOwnSec =
        mySections.some((sec) => sec.classId === s.classId && sec.name === s.section) ||
        (teacher?.classTeacherOf && s.classId === teacher.classTeacherOf);
      if (inOwnSec) allowedStudentIds.add(s.id);
    });

    return {
      portal: 'teacher',
      userId: teacher?.id || '',
      subRoleLabel: subRole,
      isAdminOrPrincipal: false,
      canViewPayroll: false, // Teachers can only open own My Salary tab, never global payroll search
      canViewStudents: true, // Scoped strictly to allowedStudentIds
      canViewTeachers: false, // Never browse other teachers' private info/salaries
      canViewFees: false, // Teachers cannot see student fee amounts
      canViewExams: true,
      canViewAcademics: true,
      canViewCommunication: true,
      canViewSocial: true, // Approved/Posted social posts only
      canViewCertificates: false,
      canViewInventory: false,
      canViewReports: false,
      canViewSettings: false,
      canViewSensitivePII: false, // Mask CNIC/phone/salary
      canViewArchived: false,
      allowedTeacherSectionIds: allowedSectionIds,
      allowedClassIds,
      allowedStudentIds,
      studentSelfId: null,
      teacherSelfId: teacher?.id || null,
    };
  }

  // Student Portal — Strictly own records only
  const student = db.students.find((s) => s.id === session?.userId) || db.students[0];
  return {
    portal: 'student',
    userId: student?.id || '',
    subRoleLabel: subRole,
    isAdminOrPrincipal: false,
    canViewPayroll: false,
    canViewStudents: false,
    canViewTeachers: false,
    canViewFees: true, // Scoped to own studentId only
    canViewExams: true, // Scoped to own published marks only
    canViewAcademics: true, // Own timetable only
    canViewCommunication: true, // Notices for All / Parents / own classId
    canViewSocial: false,
    canViewCertificates: true, // Own issued certificates only
    canViewInventory: false,
    canViewReports: false,
    canViewSettings: false,
    canViewSensitivePII: false,
    canViewArchived: false,
    allowedTeacherSectionIds: new Set(),
    allowedClassIds: new Set(student ? [student.classId] : []),
    allowedStudentIds: new Set(student ? [student.id] : []),
    studentSelfId: student?.id || null,
    teacherSelfId: null,
  };
}

export function maskPhone(phone: string | undefined, allowed: boolean): string {
  if (!phone) return '—';
  if (allowed) return phone;
  const clean = phone.trim();
  if (clean.length <= 4) return '••••';
  return `${clean.slice(0, 4)}•••••••`;
}

export function maskCnic(cnic: string | undefined, allowed: boolean): string {
  if (!cnic) return '—';
  if (allowed) return cnic;
  return '•••••-•••••••-•';
}

export function containsSensitiveIdentifier(query: string): boolean {
  const digitsOnly = query.replace(/\D/g, '');
  // CNIC (13 digits), B-Form, or Pakistani phone number / >=7 consecutive digits
  if (/\d{5}-?\d{7}-?\d/.test(query)) return true;
  if (/03\d{2}[-\s]?\d{7}/.test(query)) return true;
  if (digitsOnly.length >= 7) return true;
  return false;
}

export function isSensitivePayrollSearch(query: string): boolean {
  return /\b(salary|salaries|payroll|pay\s*slip|payslip|tankhwa|bonus|advance|loan|allowance|deduction|net\s*pay)\b|تنخواہ/i.test(
    query
  );
}

export function buildRoleScopedAiSnapshot(
  db: SchoolDatabase,
  scope: SearchScope
): Record<string, unknown> {
  if (scope.portal === 'admin') {
    const activeStudents = db.students.filter((s) => s.status === 'Active');
    const pendingFees = db.fees.filter((f) => f.status !== 'Paid');
    return {
      schoolName: db.settings.schoolName,
      activeStudentsCount: activeStudents.length,
      activeTeachersCount: db.teachers.filter((t) => t.status !== 'Archived').length,
      classes: db.classes.map((c) => ({ id: c.id, name: c.name, sections: c.sections })),
      pendingFeesCount: pendingFees.length,
      totalFeeBalancePKR: pendingFees.reduce((sum, f) => sum + Math.max(0, f.totalAmount - f.paidAmount), 0),
      lowStockItems: db.inventoryItems
        .filter((i) => i.quantity <= db.settings.lowStockThreshold)
        .map((i) => ({ name: i.name, quantity: i.quantity })),
      notices: db.notices.slice(0, 5).map((n) => ({ title: n.title, date: n.scheduledFor, audience: n.audience })),
      ...(scope.canViewPayroll
        ? {
            payrollRunsCount: db.payrollRuns.length,
            pendingAdvances: (db.advanceRequests || []).filter((a) => a.status === 'Pending').length,
          }
        : {}),
    };
  }

  if (scope.portal === 'teacher') {
    const myStudents = db.students.filter((s) => scope.allowedStudentIds.has(s.id));
    return {
      schoolName: db.settings.schoolName,
      portal: 'Teacher',
      assignedClasses: db.classes
        .filter((c) => scope.allowedClassIds.has(c.id))
        .map((c) => c.name),
      myStudentsCount: myStudents.length,
      myNotices: db.notices
        .filter((n) => n.audience === 'All' || n.audience === 'Teachers')
        .slice(0, 5)
        .map((n) => ({ title: n.title, date: n.scheduledFor })),
    };
  }

  const self = db.students.find((s) => s.id === scope.studentSelfId);
  const myFees = db.fees.filter((f) => f.studentId === scope.studentSelfId);
  return {
    schoolName: db.settings.schoolName,
    portal: 'Student',
    studentName: self?.fullName,
    classId: self?.classId,
    section: self?.section,
    pendingFeeBalancePKR: myFees.reduce((sum, f) => sum + Math.max(0, f.totalAmount - f.paidAmount), 0),
    notices: db.notices
      .filter((n) => n.audience === 'All' || n.audience === 'Parents' || n.audience === self?.classId)
      .slice(0, 5)
      .map((n) => ({ title: n.title, date: n.scheduledFor })),
  };
}

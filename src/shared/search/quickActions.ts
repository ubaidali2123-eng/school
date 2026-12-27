import { SchoolDatabase } from '../../types/school';
import { SearchScope } from './permissions';
import { QuickActionItem } from './types';

export function getRoleQuickActions(
  scope: SearchScope,
  hasPermission: (perm: any) => boolean
): QuickActionItem[] {
  if (scope.portal === 'admin') {
    const actions: QuickActionItem[] = [];
    if (scope.isAdminOrPrincipal || hasPermission('manage_students')) {
      actions.push({
        id: 'qa-add-student',
        label: 'Add Student',
        subtitle: 'Enroll a new student & generate login credentials',
        iconName: 'user-plus',
        keywords: ['add student', 'new admission', 'dakhila', 'enroll', 'داخلہ'],
        target: { portal: 'admin', adminRoute: '/admin/add-student', filterContext: { openNewForm: true } },
      });
    }
    if (scope.isAdminOrPrincipal || hasPermission('manage_teachers')) {
      actions.push({
        id: 'qa-add-teacher',
        label: 'Add Teacher',
        subtitle: 'Onboard faculty member with profile photo & role',
        iconName: 'graduation-cap',
        keywords: ['add teacher', 'new staff', 'hire teacher', 'ustad'],
        target: { portal: 'admin', adminRoute: '/admin/add-teacher', filterContext: { openNewForm: true } },
      });
      actions.push({
        id: 'qa-schedule-meeting',
        label: 'Schedule Meeting',
        subtitle: 'Set a faculty briefing or parent meeting date',
        iconName: 'calendar',
        keywords: ['schedule meeting', 'teacher meeting', 'briefing'],
        target: { portal: 'admin', adminRoute: '/admin/teacher-meeting', filterContext: { openNewForm: true } },
      });
    }
    if (scope.isAdminOrPrincipal || hasPermission('manage_attendance')) {
      actions.push({
        id: 'qa-mark-attendance',
        label: 'Mark Attendance',
        subtitle: 'Open today’s student attendance roll call',
        iconName: 'check-square',
        keywords: ['mark attendance', 'hazri', 'roll call', 'حاضری'],
        target: { portal: 'admin', adminRoute: '/admin/attendance' },
      });
    }
    if (scope.isAdminOrPrincipal || hasPermission('manage_fees')) {
      actions.push({
        id: 'qa-gen-voucher',
        label: 'Generate Voucher',
        subtitle: 'Create 3-copy bank fee challans in PKR',
        iconName: 'file-text',
        keywords: ['generate voucher', 'challan', 'fee voucher', 'فیس'],
        target: { portal: 'admin', adminRoute: '/admin/voucher-generator' },
      });
      actions.push({
        id: 'qa-receive-fee',
        label: 'Receive Fee',
        subtitle: 'Collect student fees & print official receipt',
        iconName: 'wallet',
        keywords: ['receive fee', 'submit fees', 'pay fee', 'collect fee'],
        target: { portal: 'admin', adminRoute: '/admin/submit-fees' },
      });
    }
    if (scope.isAdminOrPrincipal || hasPermission('manage_communication')) {
      actions.push({
        id: 'qa-create-notice',
        label: 'Create Notice',
        subtitle: 'Publish an alert or circular to parents & staff',
        iconName: 'bell',
        keywords: ['create notice', 'alert', 'circular', 'announcement'],
        target: { portal: 'admin', adminRoute: '/admin/notices', filterContext: { openNewForm: true } },
      });
    }
    if (scope.isAdminOrPrincipal || hasPermission('manage_social')) {
      actions.push({
        id: 'qa-create-social',
        label: 'Create Social Post',
        subtitle: 'Open Social Media Studio to design & export posters',
        iconName: 'sparkles',
        keywords: ['create social post', 'poster', 'instagram', 'facebook', 'urdu post'],
        target: { portal: 'admin', adminRoute: '/admin/social-media' },
      });
    }
    if (scope.isAdminOrPrincipal || hasPermission('gate_scan')) {
      actions.push({
        id: 'qa-gate-scan',
        label: 'Open Gate Scan',
        subtitle: 'Scan QR / face arrival & departure at school gate',
        iconName: 'scan',
        keywords: ['gate scan', 'qr scan', 'entry', 'chhutti scan'],
        target: { portal: 'admin', adminRoute: '/admin/gate-scan' },
      });
    }
    return actions;
  }

  if (scope.portal === 'teacher') {
    return [
      {
        id: 'qa-tch-att',
        label: 'Mark Attendance',
        subtitle: 'Record daily attendance for your assigned section',
        iconName: 'check-square',
        keywords: ['mark attendance', 'hazri', 'class attendance'],
        target: { portal: 'teacher', teacherTab: 'attendance' },
      },
      {
        id: 'qa-tch-hw',
        label: 'Add Homework Digest',
        subtitle: 'Submit homework for the 6:00 PM parent digest',
        iconName: 'file-text',
        keywords: ['homework', 'assignment', 'digest'],
        target: { portal: 'teacher', teacherTab: 'homework' },
      },
      {
        id: 'qa-tch-leave',
        label: 'Submit Leave Request',
        subtitle: 'Apply for casual, sick, or annual leave',
        iconName: 'bell',
        keywords: ['leave', 'chhutti', 'apply leave'],
        target: { portal: 'teacher', teacherTab: 'leave' },
      },
      {
        id: 'qa-tch-posts',
        label: 'View Campus Posts',
        subtitle: 'Browse Principal-approved school social announcements',
        iconName: 'sparkles',
        keywords: ['social', 'campus posts', 'approved posts'],
        target: { portal: 'teacher', teacherTab: 'social-posts' },
      },
    ];
  }

  return [
    {
      id: 'qa-stu-fees',
      label: 'My Fee Challans',
      subtitle: 'Inspect monthly fee status and download PDF vouchers',
      iconName: 'wallet',
      keywords: ['fees', 'challan', 'voucher', 'فیس'],
      target: { portal: 'student', studentTab: 'fees' },
    },
    {
      id: 'qa-stu-results',
      label: 'Published Results',
      subtitle: 'View grades, GPA, and printable report cards',
      iconName: 'file-text',
      keywords: ['results', 'marks', 'report card', 'نتیجہ'],
      target: { portal: 'student', studentTab: 'results' },
    },
    {
      id: 'qa-stu-leave',
      label: 'Request Leave (Chhutti)',
      subtitle: 'Submit absence request to Admin & Class Teacher',
      iconName: 'bell',
      keywords: ['chhutti', 'leave', 'absent'],
      target: { portal: 'student', studentTab: 'chhutti' },
    },
    {
      id: 'qa-stu-tt',
      label: 'My Timetable',
      subtitle: 'Check daily subjects, timings, and room numbers',
      iconName: 'calendar',
      keywords: ['timetable', 'schedule', 'classes'],
      target: { portal: 'student', studentTab: 'timetable' },
    },
  ];
}

export interface NaturalShortcutMatch {
  id: string;
  label: string;
  subtitle: string;
  target: QuickActionItem['target'];
}

export function parseNaturalLanguageShortcut(
  rawQuery: string,
  db: SchoolDatabase,
  scope: SearchScope
): NaturalShortcutMatch | null {
  const q = rawQuery.trim().toLowerCase().replace(/\s+/g, ' ');
  if (!q || q.length < 3) return null;

  // Match class number/name like "class 8", "8", "pg", "playgroup", "nursery", "kg"
  const matchedClass = db.classes.find((c) => {
    const cname = c.name.toLowerCase();
    const shortNum = cname.replace(/^class\s*/i, '');
    return (
      q.includes(cname) ||
      (shortNum && new RegExp(`\\b(class\\s*)?${shortNum}\\b`, 'i').test(q)) ||
      (cname === 'playgroup' && /\b(pg|playgroup)\b/i.test(q))
    );
  });

  // 1. Defaulters / Pending Fees shortcut
  if (
    scope.canViewFees &&
    /\b(defaulter|defaulters|unpaid|pending fee|pending fees|overdue|bakiya|baqaya)\b/i.test(q)
  ) {
    if (scope.portal === 'admin') {
      return {
        id: 'nl-defaulters',
        label: matchedClass
          ? `Open Fee Defaulters — ${matchedClass.name}`
          : 'Open All Fee Defaulters List',
        subtitle: 'Shortcut · Jumps to Fees Report filtered to Pending / Partial balances',
        target: {
          portal: 'admin',
          adminRoute: '/admin/fees-report',
          filterContext: {
            feeStatus: 'Pending',
            classId: matchedClass?.id,
          },
        },
      };
    }
    return {
      id: 'nl-stu-fees',
      label: 'Open My Pending Fee Challans',
      subtitle: 'Shortcut · View unpaid/partial monthly vouchers',
      target: { portal: 'student', studentTab: 'fees' },
    };
  }

  // 2. Absent today shortcut
  if (/\b(absent today|absentees|absent|ghair hazir|not present)\b/i.test(q)) {
    if (scope.portal === 'admin') {
      return {
        id: 'nl-absent-today',
        label: matchedClass ? `Open Today's Absentees — ${matchedClass.name}` : "Open Today's Absentees",
        subtitle: 'Shortcut · Jumps to Student Attendance filtered to Absent today',
        target: {
          portal: 'admin',
          adminRoute: '/admin/attendance',
          filterContext: { attendanceFilter: 'Absent', classId: matchedClass?.id },
        },
      };
    }
    if (scope.portal === 'teacher') {
      return {
        id: 'nl-tch-att',
        label: 'Open Class Attendance',
        subtitle: 'Shortcut · View or mark today’s attendance for your section',
        target: { portal: 'teacher', teacherTab: 'attendance' },
      };
    }
  }

  // 3. Low stock shortcut (Admin/Inventory only)
  if (scope.canViewInventory && /\b(low stock|shortage|out of stock|kam stock|reorder)\b/i.test(q)) {
    return {
      id: 'nl-low-stock',
      label: 'Open Low Stock Inventory',
      subtitle: `Shortcut · Items at or below ${db.settings.lowStockThreshold} units`,
      target: {
        portal: 'admin',
        adminRoute: '/admin/stock-directory',
        filterContext: { lowStockOnly: true },
      },
    };
  }

  // 4. Pending leaves shortcut
  if (
    scope.portal === 'admin' &&
    scope.canViewTeachers &&
    /\b(pending leave|leave requests|chhutti requests|leave approval)\b/i.test(q)
  ) {
    return {
      id: 'nl-leaves',
      label: 'Open Pending Leave Approvals',
      subtitle: 'Shortcut · Review teacher & parent chhutti applications',
      target: { portal: 'admin', adminRoute: '/admin/leave-approval' },
    };
  }

  return null;
}

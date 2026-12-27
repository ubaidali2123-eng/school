import { MissedScanAlert, MissedScanSettings, SchoolDatabase } from '../types/school';
import { todayISO } from '../utils/formatters';
import { formatClassSection } from '../utils/sections';

export const DEFAULT_MISSED_SCAN_SETTINGS: MissedScanSettings = {
  enabled: true,
  cutoffTime: '09:00',
  reminderMinutes: 30,
  schoolDays: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
  holidays: ['2026-12-25', '2026-08-14', '2026-03-23'],
  providerName: 'Mock Simulator',
  providerConnected: true,
  providerSenderId: 'SCHOOL-ALERT',
  allowInExports: false,
  defaultLanguage: 'Urdu',
};

export function ensureMissedScanSeed(prev: SchoolDatabase): SchoolDatabase {
  const today = todayISO();
  const settings = prev.missedScanSettings || DEFAULT_MISSED_SCAN_SETTINGS;
  const existingToday = (prev.missedScanAlerts || []).filter((a) => a.date === today);

  if (existingToday.length >= 12) {
    return prev.missedScanSettings ? prev : { ...prev, missedScanSettings: settings };
  }

  const activeStudents = prev.students.filter((s) => s.status === 'Active');
  const classNameMap = new Map(prev.classes.map((c) => [c.id, c.name]));

  // Exact mock distribution requested: 12 students = 1 emergency, 5 awaiting, 4 informed leave, 2 resolved
  const roles: Array<{
    status: MissedScanAlert['status'];
    reply: MissedScanAlert['parentReply'];
    reason?: MissedScanAlert['parentReplyReason'];
    note?: string;
    reminder?: boolean;
    noReply?: boolean;
    consent?: MissedScanAlert['consentStatus'];
    resolvedReason?: string;
    resolvedOutcome?: string;
    emergencyStage?: MissedScanAlert['emergencyStage'];
  }> = [
    // 1 Emergency (Nahi pressed)
    {
      status: 'Emergency',
      reply: 'Nahi! Gaya tha',
      note: 'Left home at 7:35 AM by school van stop near Main Chowk.',
      consent: 'Consented',
      emergencyStage: 'Called',
    },
    // 5 Awaiting
    { status: 'Awaiting', reply: 'Pending', reminder: true, noReply: true, consent: 'Consented' },
    { status: 'Awaiting', reply: 'Pending', reminder: true, noReply: true, consent: 'Consented' },
    { status: 'Awaiting', reply: 'Pending', consent: 'Consented' },
    { status: 'Awaiting', reply: 'Pending', consent: 'Consented' },
    { status: 'Awaiting', reply: 'Pending', consent: 'Consent pending' },
    // 4 Leave informed
    {
      status: 'Leave informed',
      reply: 'Haan, bimaar hai',
      reason: 'Bimaar',
      note: 'Mild fever since morning; medical slip will be submitted tomorrow.',
      consent: 'Consented',
    },
    {
      status: 'Leave informed',
      reply: 'Haan, bimaar hai',
      reason: 'Family kaam',
      note: 'Family appointment at clinic.',
      consent: 'Consented',
    },
    {
      status: 'Leave informed',
      reply: 'Haan, bimaar hai',
      reason: 'Safar',
      note: 'Out of city for two days.',
      consent: 'Consented',
    },
    {
      status: 'Leave informed',
      reply: 'Haan, bimaar hai',
      reason: 'Bimaar',
      note: 'Stomach upset, resting at home.',
      consent: 'Consented',
    },
    // 2 Resolved
    {
      status: 'Resolved',
      reply: 'Haan, bimaar hai',
      reason: 'Other',
      consent: 'Consented',
      resolvedReason: 'Late arrival verified at gate',
      resolvedOutcome: 'Arrived 9:12 AM with guardian.',
    },
    {
      status: 'Resolved',
      reply: 'Pending',
      consent: 'Consented',
      resolvedReason: 'Phone call confirmed at home',
      resolvedOutcome: 'Student stayed home due to rain; parent acknowledged.',
    },
  ];

  const existingIds = new Set(existingToday.map((a) => a.studentId));
  const generated: MissedScanAlert[] = [];

  roles.forEach((spec, idx) => {
    const stu = activeStudents[idx];
    if (!stu) return;
    if (existingIds.has(stu.id)) return;
    const clsName = classNameMap.get(stu.classId) || stu.classId;
    const clsLabel = formatClassSection(clsName, stu.section);

    generated.push({
      id: `msa-${today}-${stu.id}`,
      studentId: stu.id,
      studentName: stu.fullName,
      classId: stu.classId,
      classLabel: clsLabel,
      section: stu.section,
      guardianName: stu.fatherName,
      guardianPhone: stu.contact,
      date: today,
      cutoffTime: settings.cutoffTime,
      alertSentAt: spec.consent === 'Consent pending' ? 'Not sent' : '09:00 AM',
      reminderSentAt: spec.reminder ? '09:30 AM' : undefined,
      noReplyAfterReminder: spec.noReply,
      consentStatus: spec.consent || 'Consented',
      consentSignature: spec.consent === 'Consented' ? stu.fatherName : undefined,
      consentDate: spec.consent === 'Consented' ? stu.parentConsentDate || today : undefined,
      lastGateScan: idx === 0 ? 'Yesterday, 07:54 AM' : 'Yesterday, 07:58 AM',
      parentReply: spec.reply,
      parentReplyReason: spec.reason,
      parentReplyNote: spec.note,
      parentReplyAt: spec.reply !== 'Pending' ? '09:07 AM' : undefined,
      status: spec.status,
      emergencyStage: spec.emergencyStage,
      emergencyNotes: spec.status === 'Emergency' ? 'Admin alerted; verifying bus route immediately.' : undefined,
      arrivedLaterAt: idx === 10 ? '09:12 AM' : undefined,
      resolvedReason: spec.resolvedReason,
      resolvedBy: spec.status === 'Resolved' ? 'Admin Office' : undefined,
      resolvedAt: spec.status === 'Resolved' ? '09:22 AM' : undefined,
      resolvedOutcome: spec.resolvedOutcome,
      principalNotified: spec.status === 'Emergency',
      teacherNotified: spec.status === 'Emergency' || spec.status === 'Leave informed',
    });
  });

  if (generated.length === 0 && prev.missedScanSettings) return prev;

  return {
    ...prev,
    missedScanSettings: settings,
    missedScanAlerts: [...generated, ...(prev.missedScanAlerts || [])],
  };
}

import { SchoolDatabase } from '../types/school';
import {
  WhatsAppContact,
  WhatsAppDatabase,
  WhatsAppHistoryRecord,
  WhatsAppMessageType,
  WhatsAppQueueItem,
  WhatsAppSafetySettings,
  WhatsAppSavedBatch,
  WhatsAppTemplateSet,
} from '../types/whatsapp';
import { formatClassSection } from '../utils/sections';
import { maskWhatsAppNumber } from '../services/whatsappService';

export const DEFAULT_WHATSAPP_SAFETY: WhatsAppSafetySettings = {
  delayMinSec: 15,
  delayMaxSec: 45,
  dailyLimit: 150,
  batchSize: 20,
  batchPauseSec: 120,
  workingHoursOnly: true,
  workingHourStart: '09:00',
  workingHourEnd: '19:00',
  skipOptedOut: true,
  autoStopOnFailures: true,
  maxConsecutiveFailures: 5,
  teacherAbsentAlertsEnabled: true,
  historyRetentionMonths: 12,
};

export const DEFAULT_WHATSAPP_TEMPLATES: WhatsAppTemplateSet[] = [
  {
    id: 'Fee Reminder',
    label: 'Fee Reminder',
    english:
      'Dear {{fatherName}}, this is a polite reminder from {{schoolName}} that the school fee for {{studentName}} ({{class}}) for {{month}} is {{feeAmount}} PKR. Kindly submit at your earliest convenience. Thank you.',
    urdu:
      'محترم {{fatherName}}، {{schoolName}} کی طرف سے یاد دہانی: {{studentName}} ({{class}}) کی {{month}} کی فیس {{feeAmount}} روپے واجب الادا ہے۔ برائے مہربانی جلد جمع کروا دیں۔ شکریہ۔',
  },
  {
    id: 'Absent Alert',
    label: 'Absent Alert',
    english:
      'Dear {{fatherName}}, {{schoolName}} informs you that {{studentName}} ({{class}}) was marked absent on {{date}}. Please confirm the reason with the class teacher. Reply STOP to opt out.',
    urdu:
      'محترم {{fatherName}}، {{schoolName}} آپ کو مطلع کرتا ہے کہ {{studentName}} ({{class}}) مورخہ {{date}} کو غیر حاضر تھا/تھی۔ برائے مہربانی کلاس ٹیچر سے وجہ کی تصدیق کریں۔',
  },
  {
    id: 'Notice',
    label: 'School Notice',
    english:
      'Dear {{fatherName}}, important notice from {{schoolName}} for {{studentName}} ({{class}}): Please note upcoming school schedule update dated {{date}}. Contact the office for details.',
    urdu:
      'محترم {{fatherName}}، {{schoolName}} کا اہم اعلان برائے {{studentName}} ({{class}}): مورخہ {{date}} کے شیڈول سے آگاہ رہیں۔ مزید تفصیلات کے لیے اسکول دفتر سے رابطہ کریں۔',
  },
  {
    id: 'Custom Message',
    label: 'Custom Message',
    english:
      'Assalam-o-Alaikum {{fatherName}}, message from {{schoolName}} regarding {{studentName}} ({{class}}): Kindly stay in touch with the school office. Thank you.',
    urdu:
      'السلام علیکم {{fatherName}}، {{schoolName}} کی طرف سے {{studentName}} ({{class}}) کے حوالے سے پیغام: برائے مہربانی اسکول انتظامیہ سے رابطے میں رہیں۔ شکریہ۔',
  },
];

const FIRST_NAMES = [
  'Ahmed', 'Aisha', 'Bilal', 'Fatima', 'Hassan', 'Hira', 'Usman', 'Zainab',
  'Hamza', 'Maryam', 'Ali', 'Sana', 'Umer', 'Amna', 'Saad', 'Kiran',
  'Tariq', 'Nadia', 'Fahad', 'Rabia', 'Danish', 'Mahnoor', 'Zeeshan', 'Areeba',
  'Salman', 'Sadia', 'Imran', 'Nimra', 'Rehan', 'Laiba', 'Haris', 'Javeria',
];

const FATHER_NAMES = [
  'Muhammad Akram', 'Abdul Rehman', 'Tariq Mahmood', 'Khalid Pervez', 'Naveed Iqbal',
  'Sajid Hussain', 'Farooq Ahmed', 'Imran Siddiqui', 'Aslam Khan', 'Riaz Qureshi',
  'Nasir Ali', 'Saleem Akhtar', 'Rashid Malik', 'Zafarullah', 'Ashraf Butt', 'Shahid Gill',
];

function todayISO(): string {
  return new Date().toISOString().slice(0, 10);
}

export function createWhatsAppSeed(db: SchoolDatabase): WhatsAppDatabase {
  const today = todayISO();
  const currentMonth = new Date().toLocaleString('en-US', { month: 'long', year: 'numeric' });
  const classesPool = db.classes.filter((c) => !c.archived);

  // Build exactly 64 students: 52 valid +92, 4 without number, 8 without consent
  const contacts: WhatsAppContact[] = [];

  // Pull real active students first
  db.students.filter((s) => s.status === 'Active').forEach((s, i) => {
    if (contacts.length >= 64) return;
    const cls = db.classes.find((c) => c.id === s.classId);
    const feeRec = db.fees.find((f) => f.studentId === s.id && f.status !== 'Paid');
    const absents = db.studentAttendance
      .filter((a) => a.studentId === s.id && a.status === 'Absent')
      .map((a) => a.date);
    contacts.push({
      studentId: s.id,
      studentName: s.fullName,
      rollNo: s.rollNo,
      admissionNo: s.admissionNo,
      classId: s.classId,
      className: cls?.name || 'Class 5',
      section: s.section || 'A',
      fatherName: s.fatherName || FATHER_NAMES[i % FATHER_NAMES.length],
      whatsappNumber: '', // assigned deterministically below
      hasConsent: true,
      feeStatus: feeRec ? (feeRec.status === 'Partial' ? 'Partial' : i % 3 === 0 ? 'Overdue' : 'Pending') : 'Paid',
      feeAmountPKR: feeRec ? Math.max(0, feeRec.totalAmount - feeRec.paidAmount) : 0,
      feeMonth: feeRec?.period || currentMonth,
      absentDates: absents.length > 0 ? absents : i % 4 === 0 ? [today] : [],
    });
  });

  // Pad cleanly to 64 total WhatsApp contacts
  let pad = 0;
  while (contacts.length < 64) {
    const idx = contacts.length;
    const cls = classesPool[pad % Math.max(1, classesPool.length)];
    const sec = pad % 2 === 0 ? 'A' : 'B';
    const feeChoices: WhatsAppContact['feeStatus'][] = ['Pending', 'Overdue', 'Partial', 'Paid'];
    const feeStatus = feeChoices[idx % 4];
    contacts.push({
      studentId: `wa-stu-${String(idx + 1).padStart(3, '0')}`,
      studentName: `${FIRST_NAMES[pad % FIRST_NAMES.length]} ${FATHER_NAMES[(pad + 3) % FATHER_NAMES.length].split(' ')[1] || 'Khan'}`,
      rollNo: String(101 + pad),
      admissionNo: `ADM-26-${String(200 + pad).padStart(3, '0')}`,
      classId: cls?.id || `cls-${(pad % 8) + 1}`,
      className: cls?.name || `Class ${(pad % 8) + 1}`,
      section: sec,
      fatherName: FATHER_NAMES[pad % FATHER_NAMES.length],
      whatsappNumber: '',
      hasConsent: true,
      feeStatus,
      feeAmountPKR: feeStatus === 'Paid' ? 0 : feeStatus === 'Partial' ? 2200 : 4500 + (pad % 4) * 750,
      feeMonth: currentMonth,
      absentDates: idx % 5 === 0 ? [today] : [],
    });
    pad++;
  }

  // Assign exact distribution across 64 contacts:
  // indices 0..3 -> 4 without number
  // indices 4..11 -> 8 without consent (valid +92 numbers)
  // indices 12..63 -> 52 with valid +92 numbers and consent!
  contacts.forEach((c, idx) => {
    const validPhone = `+9230${(idx % 5)}${String(1100000 + idx * 13729).slice(0, 7)}`;
    if (idx < 4) {
      c.whatsappNumber = '';
      c.hasConsent = true;
    } else if (idx < 12) {
      c.whatsappNumber = validPhone;
      c.hasConsent = false;
      c.optedOut = idx >= 9;
    } else {
      c.whatsappNumber = validPhone;
      c.hasConsent = true;
    }
  });

  // 3 Saved draft batches
  const savedBatches: WhatsAppSavedBatch[] = [
    {
      id: 'wa-batch-1',
      name: 'December Fee Reminders - Primary',
      messageType: 'Fee Reminder',
      language: 'English',
      messageBody: DEFAULT_WHATSAPP_TEMPLATES[0].english,
      createdAt: new Date(Date.now() - 86400000 * 3).toISOString(),
      createdBy: 'School Admin',
      students: contacts.slice(12, 20).map((c) => ({
        studentId: c.studentId,
        studentName: c.studentName,
        classLabel: formatClassSection(c.className, c.section),
        guardianName: c.fatherName,
        whatsappNumber: c.whatsappNumber,
        dateLabel: c.feeMonth,
        feeAmountPKR: c.feeAmountPKR || 4500,
      })),
    },
    {
      id: 'wa-batch-2',
      name: 'Morning Absent Follow-up',
      messageType: 'Absent Alert',
      language: 'Urdu',
      messageBody: DEFAULT_WHATSAPP_TEMPLATES[1].urdu,
      createdAt: new Date(Date.now() - 86400000 * 1).toISOString(),
      createdBy: 'Principal',
      students: contacts.slice(20, 26).map((c) => ({
        studentId: c.studentId,
        studentName: c.studentName,
        classLabel: formatClassSection(c.className, c.section),
        guardianName: c.fatherName,
        whatsappNumber: c.whatsappNumber,
        dateLabel: today,
      })),
    },
    {
      id: 'wa-batch-3',
      name: 'Winter Vacation Circular',
      messageType: 'Notice',
      language: 'Bilingual',
      messageBody: DEFAULT_WHATSAPP_TEMPLATES[2].english,
      createdAt: new Date(Date.now() - 86400000 * 6).toISOString(),
      createdBy: 'School Admin',
      students: contacts.slice(26, 36).map((c) => ({
        studentId: c.studentId,
        studentName: c.studentName,
        classLabel: formatClassSection(c.className, c.section),
        guardianName: c.fatherName,
        whatsappNumber: c.whatsappNumber,
        dateLabel: today,
      })),
    },
  ];

  // Live queue of 12 items
  const qStatuses: WhatsAppQueueItem['status'][] = [
    'Waiting', 'Waiting', 'Waiting', 'Waiting',
    'Sending',
    'Sent', 'Sent',
    'Delivered', 'Delivered', 'Delivered',
    'Failed',
    'Paused',
  ];
  const queue: WhatsAppQueueItem[] = qStatuses.map((st, idx) => {
    const c = contacts[12 + idx];
    const sched = new Date(Date.now() + (idx - 3) * 30000);
    return {
      id: `wa-q-${idx + 1}`,
      batchId: 'wa-batch-live',
      batchName: 'Morning Parent Dispatch (demo)',
      studentId: c.studentId,
      studentName: c.studentName,
      classLabel: formatClassSection(c.className, c.section),
      guardianName: c.fatherName,
      whatsappNumber: c.whatsappNumber,
      maskedNumber: maskWhatsAppNumber(c.whatsappNumber),
      messageType: idx % 3 === 0 ? 'Fee Reminder' : idx % 3 === 1 ? 'Absent Alert' : 'Notice',
      language: idx % 2 === 0 ? 'English' : 'Urdu',
      messageBody: `Demo reminder for ${c.studentName} from ${db.settings.schoolName}.`,
      scheduledAt: sched.toISOString(),
      delaySec: 18 + (idx % 20),
      status: st,
      attempts: st === 'Waiting' || st === 'Paused' ? 0 : st === 'Failed' ? 2 : 1,
      errorReason: st === 'Failed' ? 'Simulated timeout — retry queued (demo)' : undefined,
      sentBy: 'School Admin',
    };
  });

  // 120 History entries
  const msgTypes: WhatsAppMessageType[] = ['Fee Reminder', 'Absent Alert', 'Notice', 'Custom Message'];
  const histBatches = [
    'November Fee Reminders',
    'Attendance Alerts Week 1',
    'PTM Schedule Notice',
    'Mid-Term Circular',
  ];
  const senders = ['Kamran Siddiqui', 'Dr. Tariq Mahmood', 'Ayesha Khan'];
  const history: WhatsAppHistoryRecord[] = Array.from({ length: 120 }, (_, idx) => {
    const c = contacts[12 + (idx % 52)];
    const mType = msgTypes[idx % msgTypes.length];
    const st: WhatsAppHistoryRecord['status'] =
      idx % 16 === 0 ? 'Failed' : idx % 4 === 0 ? 'Sent' : 'Delivered';
    const ts = new Date(Date.now() - (idx + 1) * 3 * 3600 * 1000).toISOString();
    return {
      id: `wa-h-${String(idx + 1).padStart(3, '0')}`,
      sentAt: ts,
      studentId: c.studentId,
      studentName: c.studentName,
      classLabel: formatClassSection(c.className, c.section),
      guardianName: c.fatherName,
      maskedNumber: maskWhatsAppNumber(c.whatsappNumber),
      whatsappNumber: c.whatsappNumber,
      messageType: mType,
      templateLabel: mType,
      messageBody: `(${mType}) Demo message sent for ${c.studentName} (${formatClassSection(c.className, c.section)}) from ${db.settings.schoolName}.`,
      status: st,
      errorReason: st === 'Failed' ? 'Simulated delivery failure (demo)' : undefined,
      batchId: `wa-hist-batch-${(idx % 4) + 1}`,
      batchName: histBatches[idx % histBatches.length],
      sentBy: senders[idx % senders.length],
    };
  });

  return {
    connectionStatus: 'Not connected',
    maskedSchoolNumber: '+92300••••812',
    deviceName: 'School Office Web (demo)',
    lastConnectedAt: new Date(Date.now() - 86400000).toISOString(),
    safety: { ...DEFAULT_WHATSAPP_SAFETY },
    checklist: {
      dedicatedSchoolNumber: false,
      parentOptInConsent: false,
      warmUpSchedule: false,
      workingHoursRespected: false,
      noSensitiveData: false,
    },
    templates: DEFAULT_WHATSAPP_TEMPLATES.map((t) => ({ ...t })),
    contacts,
    savedBatches,
    queue,
    history,
    sentTodayCount: 18,
  };
}

export function ensureWhatsAppSeed(prev: SchoolDatabase): SchoolDatabase {
  if (prev.whatsapp && prev.whatsapp.contacts.length >= 1) return prev;
  return { ...prev, whatsapp: createWhatsAppSeed(prev) };
}

export type WhatsAppConnectionStatus = 'Not connected' | 'Connecting' | 'Connected';
export type WhatsAppMessageType = 'Fee Reminder' | 'Absent Alert' | 'Notice' | 'Custom Message';
export type WhatsAppQueueItemStatus = 'Waiting' | 'Sending' | 'Sent' | 'Delivered' | 'Failed' | 'Paused' | 'Cancelled';

export interface WhatsAppSafetySettings {
  delayMinSec: number; // default 15
  delayMaxSec: number; // default 45
  dailyLimit: number; // default 150
  batchSize: number; // default 20
  batchPauseSec: number; // default 120
  workingHoursOnly: boolean; // default true
  workingHourStart: string; // "09:00"
  workingHourEnd: string; // "19:00"
  skipOptedOut: boolean; // default true
  autoStopOnFailures: boolean; // default true
  maxConsecutiveFailures: number; // default 5
  teacherAbsentAlertsEnabled: boolean; // default true
  historyRetentionMonths: number; // default 12
}

export interface WhatsAppTemplateSet {
  id: WhatsAppMessageType;
  label: string;
  english: string;
  urdu: string;
}

export interface WhatsAppContact {
  studentId: string;
  studentName: string;
  rollNo: string;
  admissionNo: string;
  classId: string;
  className: string;
  section: string;
  fatherName: string;
  whatsappNumber: string; // "+923001234567" or ""
  hasConsent: boolean;
  optedOut?: boolean;
  feeStatus: 'Paid' | 'Pending' | 'Overdue' | 'Partial';
  feeAmountPKR: number;
  feeMonth: string;
  absentDates: string[];
}

export interface WhatsAppSavedBatch {
  id: string;
  name: string;
  messageType: WhatsAppMessageType;
  language: 'English' | 'Urdu' | 'Bilingual';
  messageBody: string;
  createdAt: string;
  createdBy: string;
  students: {
    studentId: string;
    studentName: string;
    classLabel: string;
    guardianName: string;
    whatsappNumber: string;
    dateLabel: string;
    feeAmountPKR?: number;
  }[];
}

export interface WhatsAppQueueItem {
  id: string;
  batchId?: string;
  batchName?: string;
  studentId: string;
  studentName: string;
  classLabel: string;
  guardianName: string;
  whatsappNumber: string;
  maskedNumber: string;
  messageType: WhatsAppMessageType;
  language: 'English' | 'Urdu' | 'Bilingual';
  messageBody: string;
  scheduledAt: string; // ISO or readable time
  delaySec: number;
  status: WhatsAppQueueItemStatus;
  attempts: number;
  errorReason?: string;
  sentBy: string;
}

export interface WhatsAppHistoryRecord {
  id: string;
  sentAt: string; // ISO string
  studentId: string;
  studentName: string;
  classLabel: string;
  guardianName: string;
  maskedNumber: string;
  whatsappNumber: string;
  messageType: WhatsAppMessageType;
  templateLabel: string;
  messageBody: string;
  status: 'Sent' | 'Delivered' | 'Failed' | 'Skipped';
  errorReason?: string;
  batchId?: string;
  batchName: string;
  sentBy: string;
}

export interface WhatsAppChecklistState {
  dedicatedSchoolNumber: boolean;
  parentOptInConsent: boolean;
  warmUpSchedule: boolean;
  workingHoursRespected: boolean;
  noSensitiveData: boolean;
  acknowledgedAt?: string;
}

export interface WhatsAppDatabase {
  connectionStatus: WhatsAppConnectionStatus;
  maskedSchoolNumber: string;
  deviceName: string;
  lastConnectedAt: string;
  safety: WhatsAppSafetySettings;
  checklist: WhatsAppChecklistState;
  templates: WhatsAppTemplateSet[];
  contacts: WhatsAppContact[];
  savedBatches: WhatsAppSavedBatch[];
  queue: WhatsAppQueueItem[];
  history: WhatsAppHistoryRecord[];
  sentTodayCount: number;
}
